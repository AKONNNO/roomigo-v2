// NotificationsContext — developed by Prince Korankye Akonno
// Per-user "last seen" timestamps for approved enquiries persist in Postgres
// (public.notification_states). A student keeps seeing a "new" marker on
// approved-but-unpaid enquiries until they visit the dashboard / click a
// notification, which records the current time. RLS keeps each user to their
// own row.
import { useState, useEffect, useMemo, useCallback } from 'react';
import { NotificationsContext } from './notifications-context';
import { useAuth } from './useAuth';
import { useBooking } from './useBooking';
import { supabase } from '../integrations/supabase/client';

export const NotificationsProvider = ({ children }) => {
  const { user } = useAuth();
  const { enquiries } = useBooking();
  const [lastSeenAt, setLastSeenAt] = useState(null);

  // Load the student's last-seen timestamp.
  useEffect(() => {
    if (!user) {
      setLastSeenAt(null);
      return;
    }
    (async () => {
      const { data, error } = await supabase
        .from('notification_states')
        .select('last_seen_at')
        .eq('user_id', user.id)
        .maybeSingle();
      if (!error && data?.last_seen_at) setLastSeenAt(data.last_seen_at);
    })();
  }, [user]);

  // Approved enquiries the student has not marked as seen yet (still unpaid).
  const studentUnreadCount = useMemo(() => {
    if (!user || user?.role !== 'student') return 0;
    return enquiries.filter(e =>
      e.userId === user.id &&
      e.status === 'approved' &&
      e.paymentStatus !== 'paid' &&
      !isSeenAfter(e, lastSeenAt)
    ).length;
  }, [enquiries, user, lastSeenAt]);

  // Mark every current notification as seen for this user.
  const markSeen = useCallback(() => {
    if (!user) return;
    const now = new Date().toISOString();
    setLastSeenAt(now);
    supabase.from('notification_states').upsert({ user_id: user.id, last_seen_at: now });
  }, [user]);

  const value = {
    studentUnreadCount,
    markSeen
  };

  return (
    <NotificationsContext.Provider value={value}>
      {children}
    </NotificationsContext.Provider>
  );
};

// True when an enquiry's approval happened after the user last looked at their
// notifications (i.e. it is genuinely new).
const isSeenAfter = (enquiry, lastSeenAt) => {
  if (!enquiry.approvedAt || !lastSeenAt) return false;
  return new Date(enquiry.approvedAt).getTime() <= new Date(lastSeenAt).getTime();
};
