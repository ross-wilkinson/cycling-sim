import { Globe, Link2, Mail } from 'lucide-react';
import { ABOUT_CONTENT } from '../context/aboutContent';

function iconFor(label: string) {
  if (label === 'Email') return Mail;
  if (label === 'Personal site') return Globe;
  return Link2;
}

function PortfolioLogo() {
  return (
    <svg viewBox="0 0 32 32" className="h-9 w-9 shrink-0 rounded-lg" aria-hidden="true">
      <rect width="32" height="32" rx="8" fill="#1D1D1F" />
      <path
        d="M6 17h4.5l2.5-6 4 11 3-7 2 2H26"
        fill="none"
        stroke="#FFFFFF"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function OpenWearableLogo() {
  return (
    <svg viewBox="0 0 36 36" fill="none" className="h-9 w-9 shrink-0 rounded-lg" aria-hidden="true">
      <defs>
        <linearGradient id="owv-bg" x1="0" y1="0" x2="36" y2="36" gradientUnits="userSpaceOnUse">
          <stop stopColor="#0a101d" />
          <stop offset="1" stopColor="#1e293b" />
        </linearGradient>
        <linearGradient id="owv-cyan" x1="7" y1="11" x2="28" y2="18" gradientUnits="userSpaceOnUse">
          <stop stopColor="#38bdf8" />
          <stop offset="1" stopColor="#2563eb" />
        </linearGradient>
        <linearGradient id="owv-gold" x1="7" y1="25" x2="28" y2="18" gradientUnits="userSpaceOnUse">
          <stop stopColor="#f59e0b" />
          <stop offset="1" stopColor="#fbbf24" />
        </linearGradient>
      </defs>
      <rect width="36" height="36" rx="8" fill="url(#owv-bg)" />
      <rect
        x="0.75"
        y="0.75"
        width="34.5"
        height="34.5"
        rx="7.25"
        stroke="rgba(56, 189, 248, 0.28)"
        strokeWidth="0.75"
      />
      <line
        x1="7"
        y1="9.5"
        x2="29"
        y2="9.5"
        stroke="rgba(245, 158, 11, 0.45)"
        strokeWidth="1.2"
        strokeDasharray="2 2"
      />
      <line
        x1="7"
        y1="26.5"
        x2="29"
        y2="26.5"
        stroke="rgba(56, 189, 248, 0.45)"
        strokeWidth="1.2"
        strokeDasharray="2 2"
      />
      <line
        x1="6"
        y1="18"
        x2="30"
        y2="18"
        stroke="rgba(255, 255, 255, 0.2)"
        strokeWidth="1"
        strokeDasharray="3 3"
      />
      <path
        d="M 9 7.5 L 6.5 7.5 L 6.5 28.5 L 9 28.5"
        stroke="rgba(255, 255, 255, 0.45)"
        strokeWidth="1.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M 27 7.5 L 29.5 7.5 L 29.5 28.5 L 27 28.5"
        stroke="rgba(255, 255, 255, 0.45)"
        strokeWidth="1.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M 7.5 11.5 C 13.5 12.8, 19.5 16.2, 27 17.5"
        stroke="url(#owv-cyan)"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <path
        d="M 7.5 24.5 C 13.5 23.2, 19.5 19.8, 27 18.5"
        stroke="url(#owv-gold)"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <line x1="13" y1="16.5" x2="13" y2="19.5" stroke="rgba(255, 255, 255, 0.3)" strokeWidth="1" />
      <line x1="20" y1="16.5" x2="20" y2="19.5" stroke="rgba(255, 255, 255, 0.3)" strokeWidth="1" />
      <circle cx="27.5" cy="18" r="3" fill="#0a101d" stroke="#eda100" strokeWidth="1.4" />
      <circle cx="27.5" cy="18" r="1.1" fill="#ffffff" />
    </svg>
  );
}

function CadenceLockLogo() {
  return (
    <svg viewBox="0 0 32 32" className="h-9 w-9 shrink-0 rounded-lg" aria-hidden="true">
      <rect width="32" height="32" rx="8" fill="#1D1D1F" />
      <path
        d="M5 18h4.5l2.5-7 3.5 11 3-8 2.5 4H27"
        fill="none"
        stroke="#FF375F"
        strokeWidth="2.3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="23.5" cy="10.5" r="2.5" fill="#FF9F0A" />
    </svg>
  );
}

function HyroxLogo() {
  return (
    <svg viewBox="0 0 32 32" className="h-9 w-9 shrink-0 rounded-lg" aria-hidden="true">
      <rect width="32" height="32" rx="8" fill="#5C800F" />
      <rect x="6" y="15" width="3.5" height="11" rx="1.5" fill="#FFFFFF" />
      <rect x="11.5" y="8" width="3.5" height="18" rx="1.5" fill="#FFFFFF" />
      <rect x="17" y="8" width="3.5" height="18" rx="1.5" fill="#FFFFFF" />
      <rect x="22.5" y="12" width="3.5" height="14" rx="1.5" fill="#FFFFFF" />
    </svg>
  );
}

function FieldPhysiologyLogo() {
  return (
    <svg viewBox="0 0 32 32" className="h-9 w-9 shrink-0 rounded-lg" aria-hidden="true">
      <rect width="32" height="32" rx="8" fill="#661D9D" />
      <path
        d="M5 23L13 11l5 7 3.5-4.5L27 23H5Z"
        fill="none"
        stroke="#FFFFFF"
        strokeWidth="2.1"
        strokeLinejoin="round"
      />
      <circle cx="22.5" cy="9.5" r="2" fill="#E9D5FF" />
    </svg>
  );
}

function CommodityRiskLogo() {
  return (
    <svg viewBox="0 0 32 32" className="h-9 w-9 shrink-0 rounded-lg" aria-hidden="true">
      <rect width="32" height="32" rx="8" fill="#111318" />
      <path
        d="M5 24C11 23 16 17 20 11c2-3 4.5-4 7-4"
        fill="none"
        stroke="#F59E0B"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      <path
        d="M5 24C12 24 17 20 22 15c2-2 3.5-2.5 5-2.5"
        fill="none"
        stroke="#38BDF8"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeDasharray="2.5 2"
      />
    </svg>
  );
}

const OTHER_PROJECTS = [
  {
    name: 'Portfolio',
    desc: 'Interactive apps in physiology, wearables, and modeling',
    url: 'https://ross-wilkinson.github.io/',
    Logo: PortfolioLogo,
  },
  {
    name: 'Open Wearable Validation',
    desc: 'Study sizing for wearable sensor accuracy',
    url: 'https://openwearablevalidation.org',
    Logo: OpenWearableLogo,
  },
  {
    name: 'Cadence-Lock Explorer',
    desc: '40 runs comparing wrist heart rate and step cadence',
    url: 'https://ross-wilkinson.github.io/cadence-lock-investigator/',
    Logo: CadenceLockLogo,
  },
  {
    name: 'HYROX Conditioning Method',
    desc: 'HRR zones, 38-min Norwegian 4×4, and station medal standards',
    url: 'https://ross-wilkinson.github.io/hyrox-method/',
    Logo: HyroxLogo,
  },
  {
    name: 'Field Physiology Labs',
    desc: 'Six study-abroad wearable labs across three budgets',
    url: 'https://ross-wilkinson.github.io/field-physiology-labs/',
    Logo: FieldPhysiologyLogo,
  },
  {
    name: 'Commodity Risk Report',
    desc: 'Empirical tail-risk checks on nine commodity futures',
    url: 'https://ross-wilkinson.github.io/commodity-risk-report/',
    Logo: CommodityRiskLogo,
  },
];

export function AboutPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-10">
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
        <ul className="grid auto-rows-fr grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {OTHER_PROJECTS.map(({ name, desc, url, Logo }) => (
            <li key={name} className="h-full">
              <a
                href={url}
                target="_blank"
                rel="noreferrer"
                className="group flex h-full items-start gap-3 rounded-2xl border border-border bg-surface p-3.5 transition-colors hover:border-accent hover:bg-surface-alt/70"
              >
                <Logo />
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="block text-sm font-semibold text-fg transition-colors group-hover:text-accent-ink">
                    {name}
                  </span>
                  <span className="mt-1 block text-xs leading-relaxed text-fg-muted">{desc}</span>
                </span>
              </a>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
