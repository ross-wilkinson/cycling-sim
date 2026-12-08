import { Activity, BookOpen, Mountain, User } from 'lucide-react';
import { NavLink } from 'react-router-dom';

const linkClassName = ({ isActive }: { isActive: boolean }) =>
  `flex items-center gap-1.5 border-b-2 px-1 py-1 text-sm font-semibold transition-colors ${
    isActive ? 'border-accent text-accent' : 'border-transparent text-fg-muted hover:text-fg'
  }`;

export function NavBar() {
  return (
    <header className="border-b border-border bg-surface">
      <nav className="mx-auto flex max-w-6xl flex-wrap items-center gap-6 px-4 py-3.5">
        <span className="text-base font-bold tracking-tight text-fg">Metabolic Cycling Performance</span>
        <div className="flex gap-5">
          <NavLink to="/" end className={linkClassName}>
            <Mountain size={16} aria-hidden="true" />
            Tour Mode
          </NavLink>
          <NavLink to="/simulator" className={linkClassName}>
            <Activity size={16} aria-hidden="true" />
            Simulator
          </NavLink>
          <NavLink to="/methodology" className={linkClassName}>
            <BookOpen size={16} aria-hidden="true" />
            Under the Hood
          </NavLink>
          <NavLink to="/about" className={linkClassName}>
            <User size={16} aria-hidden="true" />
            About
          </NavLink>
        </div>
      </nav>
    </header>
  );
}
