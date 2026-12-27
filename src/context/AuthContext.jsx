// AuthContext — developed by Prince Korankye Akonno
// Self-contained authentication that persists users and the session in
// localStorage. The app is local-first (see AI_RULES.md): this keeps login,
// sign-up and role-based routing working reliably with no dependency on the
// hosted Supabase Auth service. The session/user shape (name, role, studentId,
// phone, gender, savedSearch) is preserved exactly, so the UI keeps working
// unchanged. Demo accounts are seeded on first run; passwords are hashed
// (SHA-256 salted with the email) so no plaintext passwords are stored.
import { useState, useEffect, useCallback, useRef } from 'react';
import { AuthContext } from './auth-context';

const USERS_KEY = 'roomigo_users';
const SESSION_KEY = 'roomigo_session';

// Demo accounts seeded on first use of the app.
export const DEMO_USERS = [
  { email: 'student@roomigo.gh', password: 'student123', name: 'Demo Student', role: 'student', studentId: '22512172' },
  { email: 'admin@roomigo.gh', password: 'admin123', name: 'Site Admin', role: 'admin', studentId: '' },
  { email: 'manager@roomigo.gh', password: 'manager123', name: 'Demo Manager', role: 'manager', studentId: '' }
];

const newId = () =>
  (typeof crypto !== 'undefined' && crypto.randomUUID)
    ? crypto.randomUUID()
    : 'u-' + Date.now() + '-' + Math.random().toString(36).slice(2, 10);

// SHA-256 hash of the password salted with the (lowercased) email. Falls back
// to a deterministic FNV-1a hash in non-secure contexts (no crypto.subtle).
const hashPassword = async (password, email) => {
  const input = `${email.trim().toLowerCase()}:${password}`;
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const data = new TextEncoder().encode(input);
    const digest = await crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(digest)).map(b => b.toString(16).padStart(2, '0')).join('');
  }
  let h = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return 'fnv1a:' + h.toString(16);
};

const readUsers = () => {
  try {
    const raw = localStorage.getItem(USERS_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

const saveUsers = (list) => {
  try {
    localStorage.setItem(USERS_KEY, JSON.stringify(list));
  } catch (err) {
    // localStorage can be unavailable/quota-limited; keep in-memory working.
    console.warn('Could not persist users to localStorage:', err.message);
  }
};

const readSession = () => {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
};

const saveSession = (id) => {
  try {
    localStorage.setItem(SESSION_KEY, JSON.stringify({ id }));
  } catch (err) {
    console.warn('Could not persist session to localStorage:', err.message);
  }
};

const clearSession = () => {
  try {
    localStorage.removeItem(SESSION_KEY);
  } catch { /* noop */ }
};

// Build the session user object used across the app from a stored record.
const toSessionUser = (record) => ({
  id: record.id,
  email: record.email,
  name: record.name,
  role: record.role || 'student',
  studentId: record.studentId || '',
  phone: record.phone || '',
  gender: record.gender || '',
  savedSearch: record.savedSearch || null
});

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const seededRef = useRef(false);

  // Seed the demo accounts once (idempotent). Also the source of truth for
  // the Admin "Users" tab.
  const ensureSeeded = useCallback(async () => {
    if (seededRef.current) return;
    seededRef.current = true;
    const existing = readUsers();
    if (existing.length > 0) {
      setUsers(existing);
      return;
    }
    const seeded = await Promise.all(DEMO_USERS.map(async d => ({
      id: newId(),
      email: d.email.trim().toLowerCase(),
      name: d.name,
      role: d.role,
      studentId: d.studentId || '',
      phone: '',
      gender: '',
      savedSearch: null,
      passwordHash: await hashPassword(d.password, d.email),
      createdAt: new Date().toISOString()
    })));
    saveUsers(seeded);
    setUsers(seeded);
  }, []);

  // Restore the persisted session and finish booting.
  useEffect(() => {
    let active = true;
    (async () => {
      await ensureSeeded();
      if (!active) return;
      const session = readSession();
      const all = readUsers();
      const current = session ? all.find(u => u.id === session.id) : null;
      setUser(current ? toSessionUser(current) : null);
      setLoading(false);
    })();
    return () => { active = false; };
  }, [ensureSeeded]);

  const login = async (email, password) => {
    await ensureSeeded();
    const em = (email || '').trim().toLowerCase();
    if (!em || !password) {
      return { success: false, message: 'Please fill in all fields.' };
    }
    const found = users.find(u => u.email === em);
    const hash = found ? await hashPassword(password, em) : null;
    if (!found || hash !== found.passwordHash) {
      return {
        success: false,
        message: 'Invalid email or password. Please check your details, or sign up if you have no account yet.'
      };
    }
    const sessionUser = toSessionUser(found);
    setUser(sessionUser);
    saveSession(found.id);
    return { success: true, user: sessionUser };
  };

  const register = async (userData) => {
    await ensureSeeded();
    const email = (userData.email || '').trim().toLowerCase();
    if (!email || !userData.password || !userData.name) {
      return { success: false, message: 'Please fill in your name, email and password.' };
    }
    if (users.some(u => u.email === email)) {
      return { success: false, message: `An account with ${email} already exists. Please sign in instead.` };
    }
    const isManager = userData.role === 'manager';
    const record = {
      id: newId(),
      email,
      name: String(userData.name).trim(),
      role: isManager ? 'manager' : 'student',
      studentId: isManager ? '' : (userData.studentId || ''),
      phone: userData.phone || '',
      gender: isManager ? (userData.hostelGender || '') : (userData.gender || ''),
      savedSearch: null,
      passwordHash: await hashPassword(userData.password, email),
      createdAt: new Date().toISOString()
    };
    const next = [...users, record];
    saveUsers(next);
    setUsers(next);
    const sessionUser = toSessionUser(record);
    setUser(sessionUser);
    saveSession(record.id);
    return { success: true, user: sessionUser };
  };

  // Change a registered account's role (used by the Admin "Users" tab).
  // Admin accounts themselves are never changed.
  const updateUserRole = async (id, role) => {
    const next = users.map(u => (u.id === id && u.role !== 'admin') ? { ...u, role } : u);
    saveUsers(next);
    setUsers(next);
    if (user && user.id === id && user.role !== 'admin') {
      setUser(prev => prev ? { ...prev, role } : prev);
    }
    return { success: true };
  };

  const logout = () => {
    clearSession();
    setUser(null);
  };

  const updateProfile = async (updates) => {
    if (!user) return;
    if (updates.name === undefined && updates.phone === undefined && updates.studentId === undefined &&
        updates.gender === undefined && updates.savedSearch === undefined) return;
    const next = users.map(u => u.id === user.id ? {
      ...u,
      name: updates.name ?? u.name,
      phone: updates.phone ?? u.phone,
      studentId: updates.studentId ?? u.studentId,
      gender: updates.gender ?? u.gender,
      savedSearch: updates.savedSearch !== undefined ? updates.savedSearch : u.savedSearch
    } : u);
    saveUsers(next);
    setUsers(next);
    setUser(prev => prev ? { ...prev, ...updates } : prev);
  };

  const saveSearch = (search) => {
    updateProfile({ savedSearch: {
      location: search?.location || 'All Locations',
      maxBudget: Math.max(0, Number(search?.maxBudget) || 0),
      savedAt: new Date().toISOString()
    } });
  };

  const clearSavedSearch = () => {
    updateProfile({ savedSearch: null });
  };

  const roleLabel = user?.role === 'admin' ? 'Admin'
    : user?.role === 'manager' ? 'Hostel Manager'
    : user?.role === 'student' ? 'Student'
    : '';

  const value = {
    user,
    users,
    loading,
    login,
    register,
    logout,
    updateProfile,
    updateUserRole,
    saveSearch,
    clearSavedSearch,
    demoUsers: DEMO_USERS,
    roleLabel,
    isAuthenticated: !!user,
    isAdmin: user?.role === 'admin',
    isManager: user?.role === 'manager',
    isStudent: user?.role === 'student'
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
};
