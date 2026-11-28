import { useEffect, useRef, useState } from 'react';

/**
 * Hook to request and maintain Screen Wake Lock so scorer's phone stays on during outdoor play
 */
export function useWakeLock(enabled: boolean = true) {
  const [isLocked, setIsLocked] = useState(false);
  const wakeLockRef = useRef<any>(null);

  useEffect(() => {
    if (!enabled || typeof navigator === 'undefined' || !('wakeLock' in navigator)) {
      return;
    }

    let isMounted = true;

    async function requestLock() {
      try {
        if ('wakeLock' in navigator) {
          wakeLockRef.current = await (navigator as any).wakeLock.request('screen');
          if (isMounted) setIsLocked(true);

          wakeLockRef.current.addEventListener('release', () => {
            if (isMounted) setIsLocked(false);
          });
        }
      } catch (err) {
        console.warn('Wake Lock request failed:', err);
      }
    }

    requestLock();

    // Re-acquire lock if tab was minimized/backgrounded and brought back
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible' && enabled) {
        requestLock();
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      isMounted = false;
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      if (wakeLockRef.current) {
        wakeLockRef.current.release().catch(() => {});
        wakeLockRef.current = null;
      }
    };
  }, [enabled]);

  return { isLocked };
}
