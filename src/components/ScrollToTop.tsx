import { useEffect, useLayoutEffect } from 'react';
import { useLocation, useNavigationType } from 'react-router-dom';

const STORAGE_KEY = 'scroll_positions_v1';

type ScrollMap = Record<string, number>;

function readPositions(): ScrollMap {
  try {
    return JSON.parse(sessionStorage.getItem(STORAGE_KEY) || '{}') as ScrollMap;
  } catch {
    return {};
  }
}

function writePosition(key: string, value: number) {
  try {
    const map = readPositions();
    map[key] = value;
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(map));
  } catch {
    // ignore session storage errors
  }
}

function restoreScroll(value: number) {
  window.scrollTo({ top: value, left: 0, behavior: 'auto' });
  document.documentElement.scrollTop = value;
  document.body.scrollTop = value;
}

export default function ScrollToTop() {
  const location = useLocation();
  const navigationType = useNavigationType();
  const currentKey = `${location.pathname}${location.search}`;

  useEffect(() => {
    if (!('scrollRestoration' in window.history)) return;

    const previous = window.history.scrollRestoration;
    window.history.scrollRestoration = 'manual';

    return () => {
      window.history.scrollRestoration = previous;
    };
  }, []);

  useEffect(() => {
    const save = () => writePosition(currentKey, window.scrollY || window.pageYOffset || 0);
    save();
    window.addEventListener('scroll', save, { passive: true });
    window.addEventListener('pagehide', save);

    return () => {
      save();
      window.removeEventListener('scroll', save);
      window.removeEventListener('pagehide', save);
    };
  }, [currentKey]);

  useLayoutEffect(() => {
    if (navigationType === 'POP') {
      const positions = readPositions();
      restoreScroll(positions[currentKey] ?? 0);
      return;
    }

    restoreScroll(0);
  }, [currentKey, navigationType]);

  return null;
}
