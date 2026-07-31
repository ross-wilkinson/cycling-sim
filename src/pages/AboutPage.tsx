import { Globe, Link2, Mail } from 'lucide-react';
import { ABOUT_CONTENT } from '../context/aboutContent';

function iconFor(label: string) {
  if (label === 'Email') return Mail;
  if (label === 'Personal site') return Globe;
  return Link2;
}

export function AboutPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-6">
      <h1 className="mb-1 font-sans text-2xl font-bold text-fg">{ABOUT_CONTENT.name}</h1>
      <p className="mb-6 text-sm text-fg-muted">Why this app exists, and a little about me.</p>

      <section className="mb-8 flex flex-col gap-3 text-sm text-fg">
        {ABOUT_CONTENT.bioParagraphs.map((paragraph, i) => (
          <p key={i}>{paragraph}</p>
        ))}
      </section>

      <section className="mb-8">
        <h2 className="mb-3 font-sans text-lg font-semibold text-fg">The origin story</h2>
        <div className="flex flex-col gap-3 text-sm text-fg">
          {ABOUT_CONTENT.originStory.map((paragraph, i) => (
            <p key={i}>{paragraph}</p>
          ))}
        </div>
      </section>

      <section>
        <h2 className="mb-3 font-sans text-lg font-semibold text-fg">Get in touch</h2>
        <ul className="flex flex-col gap-2 text-sm">
          {ABOUT_CONTENT.contactLinks.map((link) => {
            const Icon = iconFor(link.label);
            const isExternal = !link.url.startsWith('mailto:');
            return (
              <li key={link.label} className="flex items-center gap-2">
                <Icon size={16} className="text-fg-muted" aria-hidden="true" />
                <a
                  href={link.url}
                  {...(isExternal ? { target: '_blank', rel: 'noreferrer' } : {})}
                  className="text-rider1 underline"
                >
                  {link.label}
                </a>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
