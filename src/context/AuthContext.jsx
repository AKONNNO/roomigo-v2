// AuthContext — developed by Prince Korankye Akonno
// Supabase Auth replaces the old localStorage session registry. Roles are
// enforced server-side through the public.profiles table + RLS policies. The
// session/profile shape (name, role, studentId, phone, gender, savedSearch) is
// preserved exactly, so callers in the UI keep working unchanged.
import { useState, useEffect, useCallback } from 'react';
import { AuthContext } from './auth-context';
import { supabase } from '../integrations/supabase/client';

// Demo accounts mapped to real seeded Supabase users (see schema setup). No
// plaintext passwords are ever stored client-side.
export const DEMO_USERS = [
  { id: 'demo-student', password: 'student123', email: 'student@roomigo.gh', name: 'Demo Student', role: 'student', studentId: '22512172' },
  { id: 'demo-admin', password: 'admin123', email: 'admin@roomigo.gh', name: 'Site Admin', role: 'admin', studentId: '' },
  { id: 'demo-manager', password: 'manager123', email: 'manager@roomigo.gh', name: 'Demo Manager', role: 'manager', studentId: '' }
];

// Build the session user object used across the app from an auth user + profile.
const toSessionUser = (authUser, profile) => ({
  id: authUser.id,
  email: authUser.email || (profile?.email || ''),
  name: profile?.name || authUser.user_metadata?.name || (authUser.email || '').split('@')[0],
  role: profile?.role || authUser.user_metadata?.role || 'student',
  studentId: profile?.student_id || authUser.user_metadata?.student_id || '',
  phone: profile?.phone || authUser.user_metadata?.phone || '',
  gender: profile?.gender || authUser.user_metadata?.gender || '',
  savedSearch: profile?.saved_search || null
});

const fetchProfile = async (userId) => {
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .maybeSingle();
  return (error || !data) ? null : data;
};

// Map Supabase auth errors to friendly messages. 429 is the Auth endpoint
// rate limit (e.g. sign-up / login attempts from the same IP within an hour).
const authErrorMessage = (error) => {
  if (!error) return 'Something went wrong. Please try again.';
  if (error.status === 429) {
    return 'Too many attempts from this network. Please wait a few minutes and try again.';
  }
  return error.message || 'Something went wrong. Please try again.';
};

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  // Registered users (profiles) for the Admin "Users" tab.
  const [users, setUsers] = useState([]);

  const refreshUsers = useCallback(async () => {
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .order('created_at', { ascending: true });
    if (error) return;
    setUsers((data || []).map(p => ({
      id: p.id,
      email: p.email || '',
      name: p.name || '',
      role: p.role || 'student',
      studentId: p.student_id || '',
      phone: p.phone || '',
      gender: p.gender || ''
    })));
  }, []);

  const loadProfileAndSetUser = useCallback(async (authUser) => {
    if (!authUser) {
      setUser(null);
      return;
    }
    const profile = await fetchProfile(authUser.id);
    setUser(toSessionUser(authUser, profile));
  }, []);

  // Watch Supabase auth state and keep the derived session user in sync.
  useEffect(() => {
    let active = true;
    (async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (active) {
        await loadProfileAndSetUser(session?.user || null);
        if (session?.user) refreshUsers();
        setLoading(false);
      }
    })();

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!active) return;
      if (_event === 'SIGNED_OUT') {
        setUser(null);
        setUsers([]);
      } else if (session?.user) {
        loadProfileAndSetUser(session.user);
        refreshUsers();
      }
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [loadProfileAndSetUser, refreshUsers]);

  const login = async (email, password) => {
    const { data, error } = await supabase.auth.signInWithPassword({
      email: (email || '').trim().toLowerCase(),
      password
    });
    if (error) {
      return { success: false, message: authErrorMessage(error) };
    }
    if (!data.user) {
      return {
        success: false,
        message: 'Invalid email or password. Please check your details, or sign up if you have no account yet.'
      };
    }
    const profile = await fetchProfile(data.user.id);
    const sessionUser = toSessionUser(data.user, profile);
    setUser(sessionUser);
    refreshUsers();
    return { success: true, user: sessionUser };
  };

  const register = async (userData) => {
    const email = (userData.email || '').trim().toLowerCase();
    const isManager = userData.role === 'manager';
    const { data, error } = await supabase.auth.signUp({
      email,
      password: userData.password,
      options: {
        data: {
          name: userData.name,
          role: isManager ? 'manager' : 'student',
          student_id: isManager ? '' : (userData.studentId || ''),
          phone: userData.phone || '',
          gender: isManager ? (userData.hostelGender || '') : (userData.gender || ''),
          hostel: isManager ? { name: userData.hostelName || '', address: userData.hostelAddress || '' } : undefined
        }
      }
    });
    if (error) {
      return { success: false, message: authErrorMessage(error) };
    }
    // No session returned => email confirmation is required. Tell the user to
    // confirm their email and sign in.
    if (!data.session) {
      return {
        success: false,
        needsConfirmation: true,
        message: `We've sent a confirmation link to ${email}. Please confirm your email to activate your account, then sign in.`
      };
    }
    // Auto-signed-in (email confirmation disabled): load the profile.
    const profile = await fetchProfile(data.user.id);
    const sessionUser = toSessionUser(data.user, profile);
    setUser(sessionUser);
    refreshUsers();
    return { success: true, user: sessionUser };
  };

  // Change a registered account's role (used by the Admin "Users" tab).
  // Admin accounts themselves are never changed.
  const updateUserRole = async (id, role) => {
    const { error } = await supabase
      .from('profiles')
      .update({ role })
      .eq('id', id);
    if (error) return { success: false, message: error.message };
    setUsers(prev => prev.map(u => u.id === id && u.role !== 'admin' ? { ...u, role } : u));
    if (user && user.id === id && user.role !== 'admin') {
      setUser(prev => prev ? { ...prev, role } : prev);
    }
    return { success: true };
  };

  const logout = async () => {
    await supabase.auth.signOut();
    setUser(null);
    setUsers([]);
  };

  const updateProfile = async (updates) => {
    if (!user) return;
    const columnUpdates = {
      name: updates.name ?? user.name,
      phone: updates.phone ?? user.phone,
      student_id: updates.studentId ?? user.studentId,
      gender: updates.gender ?? user.gender,
      saved_search: updates.savedSearch !== undefined ? updates.savedSearch : user.savedSearch
    };
    if (updates.name === undefined && updates.phone === undefined && updates.studentId === undefined &&
        updates.gender === undefined && updates.savedSearch === undefined) return;
    await supabase.from('profiles').update(columnUpdates).eq('id', user.id);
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
