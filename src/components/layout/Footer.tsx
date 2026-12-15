import { Link } from 'react-router-dom';
import { ABOUT_CONTENT } from '../../context/aboutContent';

// Email stays on the About page; the footer carries the public profile links.
const FOOTER_LINKS = ABOUT_CONTENT.contactLinks.filter((link) => !link.url.startsWith('mailto:'));

export function Footer() {
  return (
    <footer className="mt-8 border-t border-border/80">
      <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-6 text-[13px] text-fg-muted sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <p>
          Built by{' '}
          <Link to="/about" className="font-semibold text-fg transition-colors hover:text-accent-ink">
            {ABOUT_CONTENT.name}
          </Link>
        </p>
        <ul className="flex flex-wrap items-center gap-x-5 gap-y-2 font-medium">
          {FOOTER_LINKS.map((link) => (
            <li key={link.label}>
              <a
                href={link.url}
                target="_blank"
                rel="noreferrer"
                className="transition-colors hover:text-fg"
              >
                {link.label}
                <span className="sr-only"> (opens in a new tab)</span>
              </a>
            </li>
          ))}
        </ul>
      </div>
    </footer>
  );
}
