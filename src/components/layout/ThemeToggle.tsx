import { Monitor, Moon, Sun } from 'lucide-react';
import { useTheme } from '../../theme/useTheme';

const NEXT_LABELS = {
  light: 'Switch to light theme',
  dark: 'Switch to dark theme',
  system: 'Switch to system theme',
} as const;

export function ThemeToggle() {
  const { nextChoice, cycle } = useTheme();
  const Icon = nextChoice === 'light' ? Sun : nextChoice === 'dark' ? Moon : Monitor;

  return (
    <button
      type="button"
      onClick={cycle}
      title={NEXT_LABELS[nextChoice]}
      aria-label={NEXT_LABELS[nextChoice]}
      className="rounded-full p-2 text-fg-muted transition-colors hover:bg-surface-alt hover:text-fg"
    >
      <Icon size={17} aria-hidden="true" />
    </button>
  );
}
