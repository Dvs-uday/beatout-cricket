import { useEffect, useState } from 'react';
import { formatSurvivalTime } from '../lib/formatters';

interface UseTimerProps {
  startedAt?: string | null;
  pausedAt?: string | null;
  pausedTotalSeconds?: number;
  endedAt?: string | null;
  durationSeconds?: number | null;
  isRunning?: boolean;
}

export function useTimer({
  startedAt,
  pausedAt,
  pausedTotalSeconds = 0,
  endedAt,
  durationSeconds,
  isRunning = true,
}: UseTimerProps) {
  const calculateSeconds = (): number => {
    // If innings is officially ended with recorded duration
    if (durationSeconds !== null && durationSeconds !== undefined) {
      return durationSeconds;
    }

    if (!startedAt) {
      return 0;
    }

    const startMs = new Date(startedAt).getTime();
    if (isNaN(startMs)) return 0;

    // If currently paused, time is frozen at the moment it was paused
    if (pausedAt) {
      const pauseMs = new Date(pausedAt).getTime();
      const grossSeconds = Math.max(0, Math.floor((pauseMs - startMs) / 1000));
      return Math.max(0, grossSeconds - pausedTotalSeconds);
    }

    // If ended without durationSeconds set
    if (endedAt) {
      const endMs = new Date(endedAt).getTime();
      const grossSeconds = Math.max(0, Math.floor((endMs - startMs) / 1000));
      return Math.max(0, grossSeconds - pausedTotalSeconds);
    }

    // Active running timer
    const nowMs = Date.now();
    const grossSeconds = Math.max(0, Math.floor((nowMs - startMs) / 1000));
    return Math.max(0, grossSeconds - pausedTotalSeconds);
  };

  const [seconds, setSeconds] = useState<number>(calculateSeconds);

  useEffect(() => {
    // Immediate calculation
    setSeconds(calculateSeconds());

    // Only set interval if actively running and not paused and not ended
    if (!isRunning || !startedAt || pausedAt || endedAt || durationSeconds !== undefined && durationSeconds !== null) {
      return;
    }

    const interval = setInterval(() => {
      setSeconds(calculateSeconds());
    }, 1000);

    return () => clearInterval(interval);
  }, [startedAt, pausedAt, pausedTotalSeconds, endedAt, durationSeconds, isRunning]);

  return {
    seconds,
    formatted: formatSurvivalTime(seconds),
    isPaused: Boolean(pausedAt),
    isEnded: Boolean(endedAt || durationSeconds !== null && durationSeconds !== undefined),
  };
}
