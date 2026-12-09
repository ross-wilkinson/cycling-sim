import { render, screen } from '@testing-library/react';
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

  it('renders Other projects from my portfolio with squircle SVG logos', () => {
    render(<AboutPage />);
    expect(screen.getByText(/more interactive apps from my/i)).toBeInTheDocument();
    expect(screen.queryByText(/from the portfolio/i)).not.toBeInTheDocument();
    const section = screen.getByRole('heading', { name: /other projects/i }).closest('section')!;
    const cards = section.querySelectorAll('ul a');
    expect(cards).toHaveLength(5);
    for (const card of cards) {
      expect(card.querySelector('svg')).not.toBeNull();
    }
  });
});
