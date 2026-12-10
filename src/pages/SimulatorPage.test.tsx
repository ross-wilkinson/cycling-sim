import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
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

  it('pins the Live Verdict Strip in sync with RouteKpiCards and fVO2max and scrolls to #sim-results on Details click', async () => {
    const user = userEvent.setup();
    renderSimulator();

    const strip = screen.getByLabelText('Live simulation verdict');
    // Default riders are identical -> Tie, 6.38 W/kg, 95.9 VO2max
    expect(within(strip).getByText('Tie')).toBeInTheDocument();
    expect(within(strip).getAllByText(/6\.38 W\/kg/)).toHaveLength(2);
    expect(within(strip).getAllByText(/95\.9/)).toHaveLength(2);

    // Modify Rider 1 mass so Rider 1 pulls ahead, verifying exact match with RouteKpiCards.
    const r1Panel = screen.getByLabelText('Rider 1 configuration');
    const r1Mass = within(r1Panel).getByLabelText(/rider mass \(kg\)/i);
    await user.clear(r1Mass);
    await user.type(r1Mass, '55');
    await user.tab();

    const kpiWinnerLabel = screen.getByText('Rider 1 Wins By').parentElement!.parentElement!;
    const kpiMargin = kpiWinnerLabel.querySelector('p.text-2xl')!.textContent!;
    expect(within(strip).getByText(`Rider 1 by ${kpiMargin}`)).toBeInTheDocument();

    // Adjusting Sustained fVO2max updates both the Live Verdict Strip and RouteKpiCards together.
    const fvo2Slider = screen.getByLabelText(/sustained fvo2max/i);
    fireEvent.change(fvo2Slider, { target: { value: '75' } });
    const r1Vo2Card = screen.getByText('Rider 1 VO2max').closest('div')!.parentElement!;
    const r1Vo2Val = r1Vo2Card.querySelector('p.text-2xl')!.textContent!;
    const numericVo2 = r1Vo2Val.replace(' mL/kg/min', '');
    expect(within(strip).getByText(new RegExp(numericVo2))).toBeInTheDocument();

    // Clicking Details smooth-scrolls to #sim-results.
    const resultsEl = document.getElementById('sim-results')!;
    const scrollSpy = vi.fn();
    resultsEl.scrollIntoView = scrollSpy;
    await user.click(within(strip).getByRole('button', { name: /details/i }));
    expect(scrollSpy).toHaveBeenCalledWith({ behavior: 'smooth', block: 'start' });

    // Responsive sticky guard: non-sticky below sm (<640px), synced to --navbar-height on sm+.
    expect(strip.className).toContain('sm:sticky');
    expect(strip.className).toContain('sm:top-[var(--navbar-height,58px)]');
    expect(strip.className).not.toMatch(/(^|\s)sticky(\s|$)/);
  });

  it('keeps Verdict Strip in sync under Mechanical W entry and guards against zero rider mass', async () => {
    const user = userEvent.setup();
    renderSimulator();

    const strip = screen.getByLabelText('Live simulation verdict');
    const r1Panel = screen.getByLabelText('Rider 1 configuration');

    // Switch Rider 1 to Mechanical W and edit power -> Verdict Strip & ComparisonTable stay identical.
    await user.click(within(r1Panel).getByRole('button', { name: 'Mechanical W' }));
    const mechInput = within(r1Panel).getByLabelText(/mechanical power \(w\)/i);
    await user.clear(mechInput);
    await user.type(mechInput, '400');
    await user.tab();

    expect(within(strip).getByText(/7\.02 W\/kg/)).toBeInTheDocument();
    expect(screen.getByText('Mechanical Power-to-Weight (W/kg)').closest('tr')).toHaveTextContent('7.02 W/kg');

    // Clearing rider mass to 0 never surfaces Infinity/NaN in the Verdict Strip.
    const r1Mass = within(r1Panel).getByLabelText(/rider mass \(kg\)/i);
    await user.clear(r1Mass);
    await user.tab();

    expect(strip.textContent).not.toMatch(/Infinity|NaN/);
    expect(within(strip).getByText('— W/kg')).toBeInTheDocument();
  });
});
