import { useEffect, useState } from 'react';

const KEY = 'dukaan360_theme';
export const getTheme = () => document.documentElement.dataset.theme || 'light';

export function applyStoredTheme() {
  let theme = localStorage.getItem(KEY);
  if (!theme) theme = window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  document.documentElement.dataset.theme = theme;
}

export function setTheme(theme) {
  document.documentElement.dataset.theme = theme;
  localStorage.setItem(KEY, theme);
  window.dispatchEvent(new Event('themechange'));
}

export function useTheme() {
  const [theme, set] = useState(getTheme);
  useEffect(() => {
    const sync = () => set(getTheme());
    window.addEventListener('themechange', sync);
    return () => window.removeEventListener('themechange', sync);
  }, []);
  return [theme, (next) => setTheme(next ?? (theme === 'dark' ? 'light' : 'dark'))];
}
