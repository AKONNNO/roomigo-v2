// NotificationsContext — developed by Prince Korankye Akonno
import { useState, useEffect, useMemo } from 'react';
import { NotificationsContext } from './notifications-context';
import { useAuth } from './useAuth';
import { useBooking } from './useBooking';

// Per-user "last seen" timestamps for approved enquiries. A student keeps
// seeing a "new" marker on approved-but-unpaid enquiries until they visit the
// dashboard / click a notification, which records the current time.
const SEEN_KEY = 'roomigo_notifications_seen';

const readSeen = () => {
  try {
    const stored = localStorage.getItem(SEEN_KEY);
    if (!stored) return {};
    const parsed = JSON.parse(stored);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
};

export const NotificationsProvider = ({ children }) => {
  const { user } = useAuth();
  const { enquiries } = useBooking();
  const [seen, setSeen] = useState(readSeen);

  useEffect(() => {
    try {
      localStorage.setItem(SEEN_KEY, JSON.stringify(seen));
    } catch (err) {
      console.warn('Could not persist notification seen-state:', err.message);
    }
  }, [seen]);

  const userId = user?.id || null;
  const lastSeenAt = userId ? (seen[userId] || null) : null;

  // Approved enquiries the student has not marked as seen yet (still unpaid).
  const studentUnreadCount = useMemo(() => {
    if (!userId || user?.role !== 'student') return 0;
    return enquiries.filter(e =>
      e.userId === userId &&
      e.status === 'approved' &&
      e.paymentStatus !== 'paid' &&
      !isSeenAfter(e, lastSeenAt)
    ).length;
  }, [enquiries, userId, lastSeenAt, user?.role]);

  // Mark every current notification as seen for this user.
  const markSeen = () => {
    if (!userId) return;
    setSeen(prev => ({ ...prev, [userId]: new Date().toISOString() }));
  };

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
