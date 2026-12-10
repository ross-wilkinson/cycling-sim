import { useEffect, useRef } from 'react';
import { Activity, BookOpen, Mountain, User } from 'lucide-react';
import { Link, NavLink } from 'react-router-dom';
import { ThemeToggle } from './ThemeToggle';

const linkClassName = ({ isActive }: { isActive: boolean }) =>
  `inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[13px] font-semibold transition-colors ${
    isActive
      ? 'bg-accent text-on-accent'
      : 'text-fg-muted hover:bg-surface-alt hover:text-fg'
  }`;

export function NavBar() {
  const headerRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const el = headerRef.current;
    if (!el) return;

    const syncHeight = () => {
      const height = el.getBoundingClientRect().height;
      if (height > 0) {
        document.documentElement.style.setProperty('--navbar-height', `${height}px`);
      }
    };

    syncHeight();

    if (typeof ResizeObserver === 'undefined') {
      return () => {
        document.documentElement.style.removeProperty('--navbar-height');
      };
    }

    const observer = new ResizeObserver(syncHeight);
    observer.observe(el);
    return () => {
      observer.disconnect();
      document.documentElement.style.removeProperty('--navbar-height');
    };
  }, []);

  return (
    <header
      ref={headerRef}
      className="sticky top-0 z-40 border-b border-border/80 bg-bg/85 backdrop-blur-xl"
    >
      <nav className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-3 sm:px-6">
        <Link
          to="/"
          className="inline-flex items-center gap-2 rounded-lg px-1 py-0.5 text-[16px] font-bold tracking-[-0.02em] text-fg transition-colors hover:text-accent-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          <span className="inline-block h-2.5 w-2.5 rounded-full bg-accent" aria-hidden="true" />
          Metabolic Cycling Performance
        </Link>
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
