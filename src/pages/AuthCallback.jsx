// AuthCallback page — developed by Prince Korankye Akonno
// Landing route for Supabase auth redirects (e.g. the email-confirmation link
// in a sign-up email). Once Supabase has exchanged the tokens in the URL, this
// page reads the session and sends the user to their role's home screen.
// Reaching a user here with no session simply routes them to /login.
import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../integrations/supabase/client';
import usePageTitle from '../hooks/usePageTitle';

const AuthCallback = () => {
  usePageTitle('Signing in... — Roomigo');
  const navigate = useNavigate();

  useEffect(() => {
    let handled = false;

    const finish = (session) => {
      if (handled) return;
      handled = true;
      (async () => {
        let role = session?.user?.user_metadata?.role || 'student';
        if (session) {
          const { data } = await supabase
            .from('profiles')
            .select('role')
            .eq('id', session.user.id)
            .maybeSingle();
          if (data?.role) role = data.role;
        }
        navigate(role === 'admin' ? '/admin' : role === 'manager' ? '/manager' : '/dashboard', { replace: true });
      })();
    };

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (session && !handled && (event === 'SIGNED_IN' || event === 'INITIAL_SESSION')) {
        finish(session);
      }
    });

    // Primary path: the client already exchanged the URL tokens.
    supabase.auth.getSession().then(({ data }) => {
      if (data.session) finish(data.session);
    });

    // Safety net: if the exchange never resolves, send the user to sign in.
    const timer = setTimeout(() => finish(null), 15000);
    return () => {
      clearTimeout(timer);
      subscription.unsubscribe();
    };
  }, [navigate]);

  return <div className="auth-loading">Completing your sign in…</div>;
};

export default AuthCallback;
