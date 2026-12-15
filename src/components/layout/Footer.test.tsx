import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { Footer } from './Footer';

describe('Footer', () => {
  it('names the author and links to the About page', () => {
    render(
      <MemoryRouter>
        <Footer />
      </MemoryRouter>,
    );
    expect(screen.getByText(/built by/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /ross wilkinson/i })).toHaveAttribute('href', '/about');
  });

  it('links to GitHub, LinkedIn, and the personal site, but not email', () => {
    render(
      <MemoryRouter>
        <Footer />
      </MemoryRouter>,
    );
    expect(screen.getByRole('link', { name: /github/i })).toHaveAttribute('href', 'https://github.com/ross-wilkinson');
    expect(screen.getByRole('link', { name: /linkedin/i })).toHaveAttribute(
      'href',
      'https://www.linkedin.com/in/rossdwilkinson/',
    );
    expect(screen.getByRole('link', { name: /personal site/i })).toHaveAttribute(
      'href',
      'https://ross-wilkinson.github.io/',
    );
    expect(screen.queryByRole('link', { name: /email/i })).not.toBeInTheDocument();
  });
});
