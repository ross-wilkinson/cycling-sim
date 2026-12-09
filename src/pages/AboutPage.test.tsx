import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { AboutPage } from './AboutPage';
import { ABOUT_CONTENT } from '../context/aboutContent';

describe('AboutPage', () => {
  it('renders the bio, origin story, and confirmed contact links', () => {
    render(<AboutPage />);

    expect(screen.getByRole('heading', { name: ABOUT_CONTENT.name })).toBeInTheDocument();
    expect(screen.getByText(/most recently, i was a research scientist at google/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /personal site/i })).toHaveAttribute(
      'href',
      'https://ross-wilkinson.github.io/',
    );
    expect(screen.getByRole('link', { name: /github/i })).toHaveAttribute('href', 'https://github.com/ross-wilkinson');
    expect(screen.getByRole('link', { name: /email/i })).toHaveAttribute('href', 'mailto:rossduncanwilkinson@gmail.com');
  });

  it('does not claim current employment at Google (role ended Dec 2025)', () => {
    render(<AboutPage />);
    expect(screen.queryByText(/i am currently a research scientist at google/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/i'm currently a research scientist at google/i)).not.toBeInTheDocument();
  });

  it('renders uniform Other projects cards from my portfolio with canonical squircle SVG logos', () => {
    render(<AboutPage />);
    expect(screen.getByText(/more interactive apps from my/i)).toBeInTheDocument();
    expect(screen.queryByText(/from the portfolio/i)).not.toBeInTheDocument();
    const section = screen.getByRole('heading', { name: /other projects/i }).closest('section')!;
    const grid = section.querySelector('ul')!;
    expect(grid.className).toContain('auto-rows-fr');
    expect(grid.className).toContain('lg:grid-cols-3');

    const cards = grid.querySelectorAll('a');
    expect(cards).toHaveLength(6);
    for (const card of cards) {
      expect(card.className).toContain('h-full');
      expect(card.querySelector('svg')).not.toBeNull();
    }
    const portfolioLink = within(grid).getByRole('link', { name: /portfolio/i });
    expect(portfolioLink.querySelector('path')?.getAttribute('d')).toBe(
      'M6 17h4.5l2.5-6 4 11 3-7 2 2H26',
    );
  });
});
