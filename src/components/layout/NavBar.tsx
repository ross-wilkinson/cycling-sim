import { Activity, BookOpen, Mountain, User } from 'lucide-react';
import { NavLink } from 'react-router-dom';
import { ThemeToggle } from './ThemeToggle';

const linkClassName = ({ isActive }: { isActive: boolean }) =>
  `inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[13px] font-semibold transition-colors ${
    isActive
      ? 'bg-accent text-on-accent'
      : 'text-fg-muted hover:bg-surface-alt hover:text-fg'
  }`;

export function NavBar() {
  return (
    <header className="sticky top-0 z-40 border-b border-border/80 bg-bg/85 backdrop-blur-xl">
      <nav className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-3 sm:px-6">
        <span className="inline-flex items-center gap-2 text-[16px] font-bold tracking-[-0.02em] text-fg">
          <span className="inline-block h-2.5 w-2.5 rounded-full bg-accent" aria-hidden="true" />
          Metabolic Cycling Performance
        </span>
        <div className="flex flex-wrap items-center gap-1.5">
          <NavLink to="/" end className={linkClassName}>
            <Mountain size={15} aria-hidden="true" />
            Tour Mode
          </NavLink>
          <NavLink to="/simulator" className={linkClassName}>
            <Activity size={15} aria-hidden="true" />
            Simulator
          </NavLink>
          <NavLink to="/methodology" className={linkClassName}>
            <BookOpen size={15} aria-hidden="true" />
            Under the Hood
          </NavLink>
          <NavLink to="/about" className={linkClassName}>
            <User size={15} aria-hidden="true" />
            About
          </NavLink>
          <ThemeToggle />
        </div>
      </nav>
    </header>
  );
}
