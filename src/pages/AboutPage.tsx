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

      <section className="mb-10">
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

      <section aria-labelledby="other-projects-heading" className="border-t border-border pt-8">
        <h2 id="other-projects-heading" className="mb-2 text-xl font-semibold text-fg">
          Other projects
        </h2>
        <p className="mb-4 text-sm text-fg-muted">
          More interactive apps from my{' '}
          <a href="https://ross-wilkinson.github.io/" target="_blank" rel="noreferrer" className="link-accent">
            portfolio
          </a>
          :
        </p>
        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {[
            { name: 'Open Wearable Validation', desc: 'Study sizing for wearable sensor accuracy', url: 'https://openwearablevalidation.org' },
            { name: 'Cadence-Lock Explorer', desc: '40 runs comparing wrist heart rate and step cadence', url: 'https://ross-wilkinson.github.io/cadence-lock-investigator/' },
            { name: 'HYROX Conditioning Method', desc: 'HRR zones, 38-min Norwegian 4×4, and station medal standards', url: 'https://ross-wilkinson.github.io/hyrox-method/' },
            { name: 'Field Physiology Labs', desc: 'Six study-abroad wearable labs across three budgets', url: 'https://ross-wilkinson.github.io/field-physiology-labs/' },
            { name: 'Commodity Risk Report', desc: 'Empirical tail-risk checks on nine commodity futures', url: 'https://ross-wilkinson.github.io/commodity-risk-report/' },
          ].map((proj) => (
            <li key={proj.name}>
              <a
                href={proj.url}
                target="_blank"
                rel="noreferrer"
                className="block rounded-xl border border-border p-3.5 transition-colors hover:border-accent"
              >
                <span className="block text-sm font-semibold text-fg">{proj.name}</span>
                <span className="mt-0.5 block text-xs text-fg-muted">{proj.desc}</span>
              </a>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
