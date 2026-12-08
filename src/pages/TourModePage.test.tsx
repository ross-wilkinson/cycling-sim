import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { CourseProvider } from '../context/courseContext';
import { TourModePage } from './TourModePage';

function renderPage() {
  return render(
    <CourseProvider>
      <TourModePage />
    </CourseProvider>,
  );
}

async function stageTable() {
  const heading = await screen.findByRole(
    'heading',
    { name: /tour, stage by stage/i },
    { timeout: 15000 },
  );
  return heading.closest('section')!.querySelector('table')!;
}

describe('TourModePage', () => {
  it('scores every stage of the 2025 Tour with a fastest type', async () => {
    renderPage();
    expect(
      screen.getByRole('heading', { name: /which riders suit which stage/i }),
    ).toBeInTheDocument();
    const table = await stageTable();
    const rows = within(table).getAllByRole('row').slice(1);
    expect(rows).toHaveLength(21);
    for (const row of rows) {
      const typeCells = within(row).getAllByRole('cell').slice(1, 4);
      // Types within half a second of each other both read "Fastest".
      const fastest = typeCells.filter((c) => c.textContent === 'Fastest').length;
      expect(fastest).toBeGreaterThanOrEqual(1);
    }
    expect(screen.getByRole('heading', { name: /^stage 1: lille/i })).toBeInTheDocument();
  }, 30000);

  it('makes every rider equal when power, drag and mass are all locked', async () => {
    renderPage();
    await stageTable();
    for (const label of [/same watts for all/i, /same cda for all/i, /same mass for all/i]) {
      fireEvent.click(screen.getByLabelText(label));
    }
    // With power, CdA and mass all locked, every rider is identical, so no stage splits them.
    const table = await stageTable();
    await expect
      .poll(() => within(table).queryAllByText(/^bunch finish/i).length, { timeout: 15000 })
      .toBe(21);
  }, 30000);

  it('opens gaps on flat stages only when riders ride alone', async () => {
    renderPage();
    const table = await stageTable();
    const flatRow = () => within(table).getAllByRole('row')[3]!; // 2025 stage 3, Valenciennes - Dunkirk
    const spread = () =>
      within(flatRow())
        .getAllByRole('cell')
        .slice(1, 4)
        .map((c) => c.textContent);
    const inBunch = spread();
    fireEvent.click(screen.getByLabelText(/ride in the bunch/i));
    await expect.poll(() => spread().join() !== inBunch.join(), { timeout: 15000 }).toBe(true);
  }, 30000);

  it('shows where a break pays only while riders ride in the bunch', async () => {
    renderPage();
    const table = await stageTable();
    expect(within(table).queryByRole('columnheader', { name: /suits best/i })).toBeNull();
    expect(within(table).getByRole('columnheader', { name: /breakaway/i })).toBeInTheDocument();
    // 2025 stage 3 is flat: rouleurs ride faster alone than the bunch from the start.
    const flatRow = within(table).getAllByRole('row')[3]!;
    expect(within(flatRow).getByText('Rouleurs')).toBeInTheDocument();
    expect(within(flatRow).getByText(/from km \d+/)).toBeInTheDocument();
    // Time trials are always ridden alone, so there is no break.
    const ittRow = within(table).getAllByRole('row')[5]!; // 2025 stage 5
    expect(within(ittRow).getByLabelText(/no break pays/i)).toBeInTheDocument();
    fireEvent.click(screen.getByLabelText(/ride in the bunch/i));
    await expect
      .poll(() => within(table).queryByRole('columnheader', { name: /breakaway/i }), {
        timeout: 15000,
      })
      .toBeNull();
  }, 30000);

  it('marks categorized climbs on the stage profile and reports BMI by type', async () => {
    renderPage();
    await stageTable();
    fireEvent.click(screen.getByRole('button', { name: 'Stage 14' }));
    expect(
      await screen.findByText(/circles mark climbs/i, {}, { timeout: 15000 }),
    ).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'Average BMI' })).toBeInTheDocument();
  }, 30000);

  it('uses the 2026 start list for 2027', async () => {
    renderPage();
    await stageTable();
    fireEvent.click(screen.getByRole('button', { name: '2027' }));
    expect(
      await screen.findByText(/standing in for 2027/i, {}, { timeout: 15000 }),
    ).toBeInTheDocument();
  }, 30000);
});
