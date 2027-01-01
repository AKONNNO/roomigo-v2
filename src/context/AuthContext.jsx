// AuthContext — developed by Prince Korankye Akonno
// Durable authentication backed by Supabase Auth (email/password) with the user
// profile stored in Postgres (public.profiles). Sessions are persisted and
// auto-refreshed by Supabase, so a sign-in survives page reloads, cache clears
// and different browsers/devices.
// The session/user shape (name, role, studentId, phone, gender, savedSearch)
// is preserved exactly, so the UI keeps working unchanged.
import { useState, useEffect, useCallback } from 'react';
import { AuthContext } from './auth-context';
import { supabase } from '../integrations/supabase/client';

// Map a profiles row (snake_case columns) to the camelCase user object the rest
// of the app expects.
const toSessionUser = (p) => ({
  id: p.id,
  email: p.email || '',
  name: p.name || '',
  role: p.role || 'student',
  studentId: p.student_id || '',
  phone: p.phone || '',
  gender: p.gender || '',
  savedSearch: p.saved_search || null
});

// Fallback built straight from the Supabase auth user + sign-up metadata, used
// if the profile row has not flushed yet (the handle_new_user trigger writes it).
const toSessionUserFromAuth = (authUser) => {
  const m = authUser.user_metadata || {};
  return {
    id: authUser.id,
    email: authUser.email || '',
    name: m.name || '',
    role: m.role || 'student',
    studentId: m.student_id || '',
    phone: m.phone || '',
    gender: m.gender || '',
    savedSearch: null
  };
};

// Fetch the profile row for a signed-in user (falls back to auth metadata).
const fetchProfile = async (authUser) => {
  const { data } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', authUser.id)
    .maybeSingle();
  return data ? toSessionUser(data) : toSessionUserFromAuth(authUser);
};

// Load every profile the current user may see (admin sees all via RLS).
const fetchUsers = async () => {
  const { data } = await supabase.from('profiles').select('*').order('created_at');
  return data ? data.map(toSessionUser) : [];
};

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);

  const applyUser = useCallback(async (authUser) => {
    if (!authUser) {
      setUser(null);
      setUsers([]);
      return null;
    }
    try {
      const sessionUser = await fetchProfile(authUser);
      setUser(sessionUser);
      setUsers(await fetchUsers());
      return sessionUser;
    } catch {
      // Offline / unreachable DB (e.g. a transient PostgREST schema error):
      // fall back to the auth user's own metadata so the session still works
      // without the profiles table.
      const fallback = toSessionUserFromAuth(authUser);
      setUser(fallback);
      setUsers([]);
      return fallback;
    }
  }, []);

  // Restore the persisted session and keep listening for auth changes.
  useEffect(() => {
    let active = true;
    (async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (!active) return;
      await applyUser(session?.user || null);
      if (!active) return;
      setLoading(false);
    })();
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      // Defer so we never call the Supabase client synchronously from inside the
      // auth state callback (avoids recursive token-refresh cycles).
      setTimeout(() => {
        if (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED' || event === 'USER_UPDATED') {
          applyUser(session?.user || null);
        } else if (event === 'SIGNED_OUT') {
          setUser(null);
          setUsers([]);
        }
      }, 0);
    });
    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [applyUser]);

  // Transient server-side database errors (e.g. a stale schema cache in the
  // Supabase Auth/PostgREST services) can fail a sign-in attempt that would
  // succeed a moment later. Treating them as fatal leaves users stuck, so the
  // login flow retries once and surfaces a clearer message if they persist.
  const isTransientDbError = (error) => {
    const message = String(error?.message || '');
    return /database error/i.test(message) || /querying schema/i.test(message);
  };

  // Sign in with a single retry. The Supabase auth gateway sometimes returns a
  // transient 5xx on the token endpoint (e.g. a stale PostgREST schema cache)
  // that succeeds on the next attempt; only transient failures are retried, so
  // credential errors (400/401), rate limits (429) and network failures pass
  // straight through.
  const signInWithRetry = async (email, password) => {
    let res = await supabase.auth.signInWithPassword({ email, password });
    if (res.error && (res.error.status >= 500 || isTransientDbError(res.error))) {
      await new Promise((r) => setTimeout(r, 800));
      res = await supabase.auth.signInWithPassword({ email, password });
    }
    return res;
  };

  const login = async (email, password) => {
    if (!email || !password) {
      return { success: false, message: 'Please fill in all fields.' };
    }
    const { data, error } = await signInWithRetry(
      String(email).trim(),
      String(password)
    );
    if (error) {
      let message = error.message;
      if (/invalid login credentials/i.test(message)) {
        message = 'Invalid email or password. Please check your details, or sign up if you have no account yet.';
      } else if (error.status === 429 || /rate limit/i.test(message)) {
        message = 'Too many sign-in attempts. Please wait a moment and try again.';
      } else if (isTransientDbError(error)) {
        message = 'The server had a temporary database issue. Please wait a few seconds and try signing in again.';
      }
      return { success: false, message };
    }
    // Apply the session with a graceful fallback so a transient DB schema error
    // right after a successful sign-in never gets thrown back to the caller.
    const sessionUser = await applyUser(data.user);
    return { success: true, user: sessionUser };
  };

  const register = async (userData) => {
    const email = String(userData.email || '').trim().toLowerCase();
    if (!email || !userData.password || !userData.name) {
      return { success: false, message: 'Please fill in your name, email and password.' };
    }
    const isManager = userData.role === 'manager';
    const metadata = {
      name: String(userData.name).trim(),
      role: isManager ? 'manager' : 'student',
      student_id: isManager ? '' : (userData.studentId || ''),
      phone: userData.phone || '',
      gender: isManager ? (userData.hostelGender || '') : (userData.gender || '')
    };

    // Create the account server-side with the email pre-confirmed, so no
    // confirmation email/link is needed and the user can be signed straight in.
    const { data: fnData, error: fnError } = await supabase.functions.invoke('signup', {
      body: { email, password: String(userData.password), metadata }
    });
    if (fnError || fnData?.error) {
      let message = fnData?.error || String(fnError?.message || '');
      if (/rate limit/i.test(message)) {
        message = 'Too many account-creation attempts for this email recently. Please wait about an hour and try again, or sign in if your account was already created.';
      }
      return { success: false, message: message || 'Could not create your account. Please try again.' };
    }

    // Auto sign-in with the new credentials — the account is already confirmed.
    const { data, error } = await signInWithRetry(
      email,
      String(userData.password)
    );
    if (error) {
      let message = error.message;
      if (error.status === 429 || /rate limit/i.test(message)) {
        message = 'Too many sign-in attempts. Please wait a moment and try again.';
      }
      return { success: false, message };
    }

    const sessionUser = await applyUser(data.user);
    return { success: true, user: sessionUser };
  };

  // Change a registered account's role (used by the Admin "Users" tab).
  // Admin accounts themselves are never changed.
  const updateUserRole = async (id, role) => {
    const target = users.find(u => u.id === id);
    if (!target || target.role === 'admin') {
      return { success: false, message: 'Admin accounts cannot be changed.' };
    }
    const { error } = await supabase.from('profiles').update({ role }).eq('id', id);
    if (error) return { success: false, message: error.message };
    setUsers(await fetchUsers());
    if (user && user.id === id) setUser(prev => (prev ? { ...prev, role } : prev));
    return { success: true };
  };

  const logout = async () => {
    await supabase.auth.signOut();
    setUser(null);
    setUsers([]);
  };

  const updateProfile = async (updates) => {
    if (!user) return { success: false };
    const patch = {
      name: updates.name,
      phone: updates.phone,
      student_id: updates.studentId,
      gender: updates.gender,
      saved_search: updates.savedSearch !== undefined ? updates.savedSearch : undefined
    };
    Object.keys(patch).forEach(k => patch[k] === undefined && delete patch[k]);
    if (Object.keys(patch).length === 0) return { success: false };
    const { error } = await supabase.from('profiles').update(patch).eq('id', user.id);
    if (error) return { success: false, message: error.message };
    setUser(prev => (prev ? { ...prev, ...updates } : prev));
    setUsers(await fetchUsers());
    return { success: true };
  };

  const saveSearch = (search) => {
    updateProfile({
      savedSearch: {
        location: search?.location || 'All Locations',
        maxBudget: Math.max(0, Number(search?.maxBudget) || 0),
        savedAt: new Date().toISOString()
      }
    });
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
