import { Globe, Link2, Mail } from 'lucide-react';
import { ABOUT_CONTENT } from '../context/aboutContent';

function iconFor(label: string) {
  if (label === 'Email') return Mail;
  if (label === 'Personal site') return Globe;
  return Link2;
}

export function AboutPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <h1 className="mb-1.5 text-3xl font-bold tracking-tight text-fg">{ABOUT_CONTENT.name}</h1>
      <p className="mb-8 text-sm text-fg">Why this app exists, and a little about me.</p>

      <section className="prose mb-10 flex flex-col gap-4 text-base text-fg-muted">
        {ABOUT_CONTENT.bioParagraphs.map((paragraph, i) => (
          <p key={i}>{paragraph}</p>
        ))}
      </section>

      <section className="mb-10">
        <h2 className="mb-4 text-xl font-semibold text-fg">The origin story</h2>
        <div className="prose flex flex-col gap-4 text-base text-fg-muted">
          {ABOUT_CONTENT.originStory.map((paragraph, i) => (
            <p key={i}>{paragraph}</p>
          ))}
        </div>
      </section>

      <section>
        <h2 className="mb-4 text-xl font-semibold text-fg">Get in touch</h2>
        <ul className="flex flex-col gap-2.5 text-sm">
          {ABOUT_CONTENT.contactLinks.map((link) => {
            const Icon = iconFor(link.label);
            const isExternal = !link.url.startsWith('mailto:');
            return (
              <li key={link.label} className="flex items-center gap-2">
                <Icon size={16} className="text-fg-subtle" aria-hidden="true" />
                <a
                  href={link.url}
                  {...(isExternal ? { target: '_blank', rel: 'noreferrer' } : {})}
                  className="link-accent"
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
