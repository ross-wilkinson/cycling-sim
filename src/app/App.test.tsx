import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { App } from './App';

describe('App', () => {
  it('renders the Simulator page by default, with both rider panels and results visible immediately', () => {
    render(<App />);

    expect(screen.getAllByText('Rider 1')[0]).toBeInTheDocument();
    expect(screen.getAllByText('Rider 2')[0]).toBeInTheDocument();
    // No upload needed — the default manual course produces a result right away.
    expect(screen.getByText('Rider 1 Finish')).toBeInTheDocument();
    expect(screen.getByText(/velocity vs\. mechanical power output/i)).toBeInTheDocument();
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

  it('editing the shared course updates it live, with no tab to switch to first', async () => {
    const user = userEvent.setup();
    render(<App />);

    const distanceField = screen.getByLabelText(/distance/i) as HTMLInputElement;
    await user.clear(distanceField);
    await user.type(distanceField, '20');
    await user.tab();

    expect(distanceField).toHaveValue(20);
    // Results are still visible, recomputed from the same always-mounted view.
    expect(screen.getByText('Rider 1 Finish')).toBeInTheDocument();
  });
});
