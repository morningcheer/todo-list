import { useCallback, useEffect, useState } from 'react';
import type { Clock } from '../game/clock';

export function useLocalDate(clock: Clock) {
  const [today, setToday] = useState(() => clock.today(clock.now()));
  const refreshDate = useCallback(() => {
    const date = clock.today(clock.now());
    setToday(date);
    return date;
  }, [clock]);

  useEffect(() => {
    const refreshWhenVisible = () => {
      if (!document.hidden) refreshDate();
    };
    window.addEventListener('focus', refreshDate);
    document.addEventListener('visibilitychange', refreshWhenVisible);
    return () => {
      window.removeEventListener('focus', refreshDate);
      document.removeEventListener('visibilitychange', refreshWhenVisible);
    };
  }, [refreshDate]);

  return { today, refreshDate };
}
