// useCountdown hook — developed by Prince Korankye Akonno
import { useEffect, useState } from 'react';

// Live countdown to a deadline (Date or date string). Returns the ms
// remaining, re-computed every second, or null when there is no deadline.
// The interval is cleaned up on unmount.
const useCountdown = (deadline) => {
  const targetTime = deadline ? new Date(deadline).getTime() : null;

  const [remaining, setRemaining] = useState(() =>
    targetTime ? Math.max(0, targetTime - Date.now()) : null
  );

  useEffect(() => {
    if (targetTime == null) {
      setRemaining(null);
      return undefined;
    }
    const tick = () => setRemaining(Math.max(0, targetTime - Date.now()));
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [targetTime]);

  return remaining;
};

export default useCountdown;
