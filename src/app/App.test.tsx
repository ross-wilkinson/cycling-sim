import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { App } from './App';

describe('App', () => {
  it('renders the Simulator page by default, with both rider panels', () => {
    render(<App />);

    expect(screen.getAllByText('Rider 1')[0]).toBeInTheDocument();
    expect(screen.getAllByText('Rider 2')[0]).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /route head-to-head/i })).toHaveAttribute('aria-selected', 'true');
  });

  it('navigates to the Methodology page via the nav bar', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole('link', { name: /under the hood/i }));

    expect(screen.getByRole('heading', { name: /under the hood/i })).toBeInTheDocument();
  });

  it('navigates to the About page via the nav bar', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole('link', { name: /^about$/i }));

    expect(screen.getByRole('heading', { name: /ross wilkinson/i })).toBeInTheDocument();
  });

  it('switches simulator tabs on click', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole('tab', { name: /static analysis/i }));

    expect(screen.getByRole('tab', { name: /static analysis/i })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByText(/velocity vs\. mechanical power output/i)).toBeInTheDocument();
  });
});
