import { Moon, Sun } from 'lucide-react';
import { useTheme } from '../theme.js';

export default function ThemeToggle() {
  const [theme, toggle] = useTheme();
  const dark = theme === 'dark';
  return <button type="button" className={`theme-toggle ${dark ? 'is-dark' : ''}`} onClick={() => toggle()} aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'} aria-pressed={dark} title={dark ? 'Light mode' : 'Dark mode'}>
    <span className="theme-track"><Sun size={13} /><Moon size={13} /><i /></span>
  </button>;
}
