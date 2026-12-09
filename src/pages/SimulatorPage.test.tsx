import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { CourseProvider } from '../context/courseContext';
import { RiderOneProvider } from '../context/riderOneContext';
import { RiderTwoProvider } from '../context/riderTwoContext';
import { SimulatorPage } from './SimulatorPage';

function renderSimulator() {
  return render(
    <RiderOneProvider>
      <RiderTwoProvider>
        <CourseProvider>
          <SimulatorPage />
        </CourseProvider>
      </RiderTwoProvider>
    </RiderOneProvider>,
  );
}

describe('SimulatorPage', () => {
  it('loads a Tour rider into Rider 1, displays estimated chip for estimated mass, and clones with Match Rider 1', async () => {
    const user = userEvent.setup();
    renderSimulator();

    const r1Panel = screen.getByLabelText('Rider 1 configuration');
    const r2Panel = screen.getByLabelText('Rider 2 configuration');

    // Wait for Tour riders list to finish loading.
    const selectR1 = within(r1Panel).getByLabelText('Select Rider 1 Tour rider');
    await waitFor(() => expect(selectR1).not.toBeDisabled(), { timeout: 10000 });

    // Search and select an athlete with estimated mass (Max Walker).
    const searchR1 = within(r1Panel).getByLabelText('Search Rider 1 Tour rider');
    await user.type(searchR1, 'Walker');
    await user.selectOptions(selectR1, 'Max Walker');

    expect(within(r1Panel).getByText('Max Walker')).toBeInTheDocument();
    expect(within(r1Panel).getByText('estimated')).toBeInTheDocument();

    // Clone Rider 1 onto Rider 2 with Match Rider 1.
    await user.click(screen.getByRole('button', { name: /match rider 1/i }));
    expect(within(r2Panel).getByText('Max Walker')).toBeInTheDocument();
    expect(screen.getByText(/dead heat/i)).toBeInTheDocument();
  }, 20000);

  it('toggles between Metabolic W and Mechanical W and swaps riders', async () => {
    const user = userEvent.setup();
    renderSimulator();

    const r1Panel = screen.getByLabelText('Rider 1 configuration');
    const r2Panel = screen.getByLabelText('Rider 2 configuration');

    // Toggle Rider 1 power entry to Mechanical W.
    await user.click(within(r1Panel).getByRole('button', { name: 'Mechanical W' }));
    const mechInput = within(r1Panel).getByLabelText(/mechanical power \(w\)/i) as HTMLInputElement;
    expect(mechInput.value).toBe('363.7');

    // Modify Rider 1 mass so Rider 1 != Rider 2, then Swap Riders.
    const r1Mass = within(r1Panel).getByLabelText(/rider mass \(kg\)/i);
    await user.clear(r1Mass);
    await user.type(r1Mass, '62');
    await user.tab();

    await user.click(screen.getByRole('button', { name: /swap riders/i }));
    expect((within(r2Panel).getByLabelText(/rider mass \(kg\)/i) as HTMLInputElement).value).toBe('62');
    expect((within(r1Panel).getByLabelText(/rider mass \(kg\)/i) as HTMLInputElement).value).toBe('57');
  });

  it('launches an Iconic Duel preset updating both riders and the active course', async () => {
    const user = userEvent.setup();
    renderSimulator();

    const duelBtn = screen.getByRole('button', { name: /2026 galibier hc/i });
    await user.click(duelBtn);

    await waitFor(
      () => {
        expect(screen.getByLabelText('Rider 1 configuration')).toHaveTextContent('Jonas Vingegaard');
        expect(screen.getByLabelText('Rider 2 configuration')).toHaveTextContent('Filippo Ganna');
      },
      { timeout: 15000 },
    );
    expect(screen.getByText(/elevation & time gap/i)).toBeInTheDocument();
  }, 20000);
});
