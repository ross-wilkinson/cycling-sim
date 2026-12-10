import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { CourseProvider } from '../context/courseContext';
import {
  TourModePage,
  elevationAxisBounds,
  formatRiderMetrics,
} from './TourModePage';

function renderPage() {
  return render(
    <CourseProvider>
      <TourModePage />
    </CourseProvider>,
  );
}

async function stageSection(yearLabel = '2027') {
  const heading = await screen.findByRole(
    'heading',
    { name: new RegExp(`the ${yearLabel} tour, stage by stage`, 'i') },
    { timeout: 15000 },
  );
  return heading.closest('section')!;
}

async function stageTable(yearLabel = '2027') {
  const section = await stageSection(yearLabel);
  const expandBtn = within(section).queryByRole('button', { name: /expand stage table/i });
  if (expandBtn) fireEvent.click(expandBtn);
  return section.querySelector('table')!;
}

async function selectYear2025() {
  await stageTable('2027');
  fireEvent.click(screen.getByRole('button', { name: '2025' }));
  return stageTable('2025');
}

describe('TourModePage', () => {
  it('defaults to the 2027 Tour using the 2026 start list and shows Fick VO2max estimates', async () => {
    renderPage();
    expect(
      screen.getByRole('heading', {
        name: /which rider type suits each stage.*when do breakaways survive/i,
      }),
    ).toBeInTheDocument();
    const table = await stageTable('2027');
    expect(within(table).getAllByRole('row').slice(1)).toHaveLength(21);
    expect(await screen.findByText(/standing in for 2027/i, {}, { timeout: 15000 })).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: /implied vo2max and peak cardiac output/i }),
    ).toBeInTheDocument();
    const fvo2Slider = screen.getByLabelText(/sustained fraction of vo2max/i);
    expect(fvo2Slider).toHaveAttribute('min', '60');
    expect(fvo2Slider).toHaveAttribute('max', '95');
    expect(screen.getByText(/~60–70% full 4–5 h stage/i)).toBeInTheDocument();
  }, 30000);

  it('scores every stage of the 2025 Tour with a fastest type', async () => {
    renderPage();
    const table = await selectYear2025();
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
    await selectYear2025();
    for (const label of [/same watts for all/i, /same cda for all/i, /same mass for all/i]) {
      fireEvent.click(screen.getByLabelText(label));
    }
    // With power, CdA and mass all locked, every rider is identical, so no stage splits them.
    const table = await stageTable('2025');
    await expect
      .poll(() => within(table).queryAllByText(/^bunch finish/i).length, { timeout: 15000 })
      .toBe(21);
  }, 30000);

  it('opens gaps on flat stages only when riders ride alone', async () => {
    renderPage();
    const table = await selectYear2025();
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

  it('shows where a break survives only while riders ride in the bunch', async () => {
    renderPage();
    const table = await selectYear2025();
    expect(within(table).queryByRole('columnheader', { name: /suits best/i })).toBeNull();
    expect(within(table).getByRole('columnheader', { name: /breakaway/i })).toBeInTheDocument();
    // 2025 stage 3 is flat: rouleurs ride faster alone than the bunch from the start.
    const flatRow = within(table).getAllByRole('row')[3]!;
    expect(within(flatRow).getByText('Rouleurs')).toBeInTheDocument();
    expect(within(flatRow).getByText(/from km \d+/)).toBeInTheDocument();
    // Time trials are always ridden alone, so there is no break.
    const ittRow = within(table).getAllByRole('row')[5]!; // 2025 stage 5
    expect(within(ittRow).getByLabelText(/no break survives/i)).toBeInTheDocument();
    fireEvent.click(screen.getByLabelText(/ride in the bunch/i));
    await expect
      .poll(() => within(table).queryByRole('columnheader', { name: /breakaway/i }), {
        timeout: 15000,
      })
      .toBeNull();
  }, 30000);

  it('marks categorized climbs on the stage profile and reports BMI by type', async () => {
    renderPage();
    await selectYear2025();
    fireEvent.click(screen.getByRole('button', { name: 'Stage 14' }));
    expect(
      await screen.findByText(/circles mark climbs/i, {}, { timeout: 15000 }),
    ).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'Average BMI' })).toBeInTheDocument();
  }, 30000);

  it('updates the Fick clamp status note when sidebar power or mass locks change', async () => {
    renderPage();
    await stageTable('2027');
    const note = () => screen.getByTestId('fick-clamp-note').textContent ?? '';
    expect(note()).toMatch(/b = 0\.75/i);
    expect(note()).toMatch(/neither w nor w\/kg is held equal/i);

    fireEvent.click(screen.getByLabelText(/same watts for all/i));
    await expect.poll(() => note()).toMatch(/watts are clamped.*absolute vo2max/i);

    fireEvent.click(screen.getByLabelText(/same watts for all/i));
    fireEvent.change(screen.getByLabelText(/power-to-mass exponent/i), { target: { value: '1' } });
    await expect.poll(() => note()).toMatch(/b = 1\.00.*w\/kg is clamped.*relative vo2max/i);

    fireEvent.click(screen.getByLabelText(/same mass for all/i));
    await expect.poll(() => note()).toMatch(/same mass for all.*clamped equal/i);
  }, 30000);

  it('features the selected stage with Prev/Next/picker controls and collapses the 21-stage table by default', async () => {
    renderPage();
    const section = await stageSection('2027');
    const toggleBtn = within(section).getByRole('button', { name: /expand stage table/i });
    expect(toggleBtn).toHaveAttribute('aria-expanded', 'false');
    expect(within(section).getByText(/all 21 stages · climbers/i)).toBeInTheDocument();
    expect(section.querySelector('table')).toBeNull();

    // Switch to 2025 and step through stages using the feature card header controls.
    fireEvent.click(screen.getByRole('button', { name: '2025' }));
    await stageSection('2025');
    expect(screen.getByRole('heading', { name: /^stage 1: lille/i })).toBeInTheDocument();
    // Stage 1 has a breakaway, so the inline legend strip is rendered in the Stage Profile header.
    const legend = screen.getByLabelText(/stage profile legend/i);
    expect(within(legend).getByText(/valid attack window/i)).toBeInTheDocument();
    expect(within(legend).getByText(/best attack km/i)).toBeInTheDocument();
    expect(within(legend).getByText(/categorized climbs/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /next stage/i }));
    expect(screen.getByRole('heading', { name: /^stage 2:/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /previous stage/i }));
    expect(screen.getByRole('heading', { name: /^stage 1: lille/i })).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/select stage/i), { target: { value: '13' } });
    expect(screen.getByRole('heading', { name: /^stage 14:/i })).toBeInTheDocument();

    // Expand stage table and click anywhere on Stage 3's row (not just the Stage button).
    const s2025 = await stageSection('2025');
    fireEvent.click(within(s2025).getByRole('button', { name: /expand stage table/i }));
    const table = s2025.querySelector('table')!;
    const stage3Row = within(table).getAllByRole('row')[3]!;
    fireEvent.click(within(stage3Row).getByText(/valenciennes/i));
    expect(screen.getByRole('heading', { name: /^stage 3: valenciennes/i })).toBeInTheDocument();

    fireEvent.click(within(s2025).getByRole('button', { name: /hide stage table/i }));
    expect(s2025.querySelector('table')).toBeNull();
  }, 30000);

  it('never inverts Climber < All-Rounder < Rouleur mass across powerMassExponent values', async () => {
    renderPage();
    await stageSection('2027');
    const slider = screen.getByLabelText(/power-to-mass exponent/i);

    const parseMass = (text: string) => {
      const m = text.match(/(\d+(?:\.\d+)?)\s*kg/);
      return m ? Number(m[1]) : NaN;
    };

    const startListTable = screen
      .getByRole('columnheader', { name: 'Average mass' })
      .closest('table')!;
    const fickTable = screen
      .getByRole('columnheader', { name: 'Rider / Type' })
      .closest('table')!;

    for (const exp of ['0', '0.5', '0.75', '1']) {
      fireEvent.change(slider, { target: { value: exp } });
      await expect
        .poll(() => screen.getByTestId('fick-clamp-note').textContent ?? '', { timeout: 15000 })
        .toMatch(new RegExp(`b = ${Number(exp).toFixed(2)}`));

      const getStartListMass = (role: string) => {
        const row = within(startListTable).getByRole('rowheader', { name: role }).closest('tr')!;
        return parseMass(within(row).getAllByRole('cell')[2]!.textContent ?? '');
      };
      expect(getStartListMass('Climber')).toBeLessThan(getStartListMass('All-Rounder'));
      expect(getStartListMass('All-Rounder')).toBeLessThan(getStartListMass('Rouleur'));

      const getFickMass = (role: string) => {
        const header = within(fickTable).getByRole('rowheader', {
          name: new RegExp(`^${role}`),
        });
        return parseMass(header.textContent ?? '');
      };
      expect(getFickMass('Climber')).toBeLessThan(getFickMass('All-Rounder'));
      expect(getFickMass('All-Rounder')).toBeLessThan(getFickMass('Rouleur'));
    }
  }, 45000);

  it('renders the 2-card stage verdict strip above the chart across road, TT, and preset changes', async () => {
    renderPage();
    await stageSection('2027');

    // Switch to 2025 Stage 3 (flat stage where a breakaway survives by default).
    fireEvent.click(screen.getByRole('button', { name: '2025' }));
    await stageSection('2025');
    fireEvent.change(screen.getByLabelText(/select stage/i), { target: { value: '2' } });
    expect(screen.getByRole('heading', { name: /^stage 3: valenciennes/i })).toBeInTheDocument();

    const strictnessGroup = screen.getByRole('group', { name: /breakaway strictness/i });
    const strictBtn = within(strictnessGroup).getByRole('button', { name: 'Strict' });
    const standardBtn = within(strictnessGroup).getByRole('button', { name: 'Standard' });
    const permissiveBtn = within(strictnessGroup).getByRole('button', { name: 'Permissive' });
    expect(standardBtn).toHaveAttribute('aria-pressed', 'true');
    expect(strictBtn).toHaveAttribute('aria-pressed', 'false');
    expect(permissiveBtn).toHaveAttribute('aria-pressed', 'false');

    // Fine-tune rules <details> disclosure starts closed.
    const details = screen.getByText(/fine-tune rules/i).closest('details')!;
    expect(details).not.toHaveAttribute('open');

    // Stage verdict strip sits above the Stage profile & breakaway attack windows heading.
    const verdict = screen.getByLabelText(/stage verdict summary/i);
    const chartHeading = screen.getByRole('heading', {
      name: /stage profile & breakaway attack windows/i,
    });
    expect(
      verdict.compareDocumentPosition(chartHeading) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();

    // Card 1 and Card 2 show rider suitability and breakaway survival on Stage 3 under Standard.
    expect(within(verdict).getByText(/1 · rider type suited/i)).toBeInTheDocument();
    expect(within(verdict).getByText(/2 · breakaway verdict/i)).toBeInTheDocument();
    expect(within(verdict).getByText('Survives')).toBeInTheDocument();
    expect(within(verdict).getByText(/rouleurs break survives · from km/i)).toBeInTheDocument();
    expect(within(verdict).getByText(/holds climbs \(≥75%\)/i)).toBeInTheDocument();
    expect(within(verdict).getByText(/earns per km \(≥0\.25 s\/km\)/i)).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: /breakaway lead over the closest chasing group/i }),
    ).toBeInTheDocument();

    // Switching to Strict updates the rule thresholds in the verdict strip.
    fireEvent.click(strictBtn);
    expect(strictBtn).toHaveAttribute('aria-pressed', 'true');
    expect(standardBtn).toHaveAttribute('aria-pressed', 'false');
    await expect
      .poll(() => within(verdict).getByText(/holds climbs \(≥85%\)/i))
      .toBeInTheDocument();
    expect(within(verdict).getByText(/earns per km \(≥0\.40 s\/km\)/i)).toBeInTheDocument();

    // Switching to Permissive updates thresholds to 50% / 0.10 s/km.
    fireEvent.click(permissiveBtn);
    expect(permissiveBtn).toHaveAttribute('aria-pressed', 'true');
    await expect
      .poll(() => within(verdict).getByText(/holds climbs \(≥50%\)/i))
      .toBeInTheDocument();
    expect(within(verdict).getByText(/earns per km \(≥0\.10 s\/km\)/i)).toBeInTheDocument();

    // Opening Fine-tune rules reveals sliders and editing one switches to Custom.
    fireEvent.click(within(details).getByText(/fine-tune rules/i));
    const keepSlider = screen.getByLabelText(/peak lead kept to the finish/i);
    const gainSlider = screen.getByLabelText(/minimum gain per km solo/i);
    expect(keepSlider).toBeVisible();
    expect(gainSlider).toBeVisible();

    fireEvent.change(gainSlider, { target: { value: '0.95' } });
    expect(strictBtn).toHaveAttribute('aria-pressed', 'false');
    expect(standardBtn).toHaveAttribute('aria-pressed', 'false');
    expect(permissiveBtn).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByText('Custom')).toBeInTheDocument();
    await expect
      .poll(() => within(verdict).queryByText(/≥0\.95 s\/km/i), {
        timeout: 15000,
      })
      .not.toBeNull();

    // On 2025 Stage 14 (summit finish), no breakaway survives under the rules.
    fireEvent.change(screen.getByLabelText(/select stage/i), { target: { value: '13' } });
    expect(screen.getByRole('heading', { name: /^stage 14:/i })).toBeInTheDocument();
    await expect
      .poll(() => within(verdict).queryByText('No break'), { timeout: 15000 })
      .not.toBeNull();
    expect(within(verdict).getByText(/no breakaway survives/i)).toBeInTheDocument();
    expect(
      within(verdict).getByText(/breaks either get caught on the climbs or earn less than/i),
    ).toBeInTheDocument();
    expect(
      within(verdict).getByText(/requires ≥50% peak kept · ≥0\.95 s\/km · ≥10 s clear/i),
    ).toBeInTheDocument();

    // On 2025 Stage 5 (Time trial), Card 1 shows TT winner and Card 2 shows Time trial / solo.
    fireEvent.change(screen.getByLabelText(/select stage/i), { target: { value: '4' } });
    expect(screen.getByRole('heading', { name: /^stage 5:/i })).toBeInTheDocument();
    expect(within(verdict).getByText(/1 · rider type suited/i)).toBeInTheDocument();
    expect(within(verdict).getByText(/\(time trial\)/i)).toBeInTheDocument();
    expect(within(verdict).getByText('Time trial')).toBeInTheDocument();
    expect(within(verdict).getByText(/every rider rides solo/i)).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /^stage elevation profile$/i })).toBeInTheDocument();
  }, 30000);

  it('keeps Breakaways visible in Tour summary and shows Following banner with Clear when a rider is selected', async () => {
    renderPage();
    await stageSection('2027');

    const summary = screen.getByLabelText('Tour summary');
    expect(within(summary).getByText('Breakaways')).toBeInTheDocument();
    expect(within(summary).getByText(/\d+ of 21 survive/)).toBeInTheDocument();

    const riderSelect = screen.getByLabelText(/follow a rider/i) as HTMLSelectElement;
    const firstOption = Array.from(riderSelect.options).find((o) => o.value !== '');
    expect(firstOption).toBeDefined();
    fireEvent.change(riderSelect, { target: { value: firstOption!.value } });

    // Breakaways KPI card remains visible in Tour summary.
    expect(within(summary).getByText('Breakaways')).toBeInTheDocument();
    expect(within(summary).getByText(/\d+ of 21 survive/)).toBeInTheDocument();

    // Contextual Following banner renders with Clear button.
    const banner = screen.getByLabelText('Followed rider');
    expect(banner.textContent).toContain(`Following: ${firstOption!.value}`);
    const clearBtn = within(banner).getByRole('button', { name: 'Clear' });
    fireEvent.click(clearBtn);

    expect(screen.queryByLabelText('Followed rider')).toBeNull();
    expect(riderSelect.value).toBe('');
  }, 30000);

  it('updates the Breakaways header KPI tile immediately when custom Fine-tune rules sliders change', async () => {
    renderPage();
    await stageSection('2027');

    const summary = screen.getByLabelText('Tour summary');
    expect(within(summary).getByText('Fastest on Most Stages')).toBeInTheDocument();
    expect(within(summary).getByText(/in the bunch/i)).toBeInTheDocument();

    const breakawayTileText = () => summary.textContent ?? '';
    const initialMatch = breakawayTileText().match(/(\d+) of 21 survive/);
    expect(initialMatch).not.toBeNull();
    const initialCount = Number(initialMatch![1]);
    expect(initialCount).toBeGreaterThan(0);

    // Open Fine-tune rules and raise minimum gain per km to 1.00 s/km.
    const details = screen.getByText(/fine-tune rules/i).closest('details')!;
    fireEvent.click(within(details).getByText(/fine-tune rules/i));
    fireEvent.change(screen.getByLabelText(/minimum gain per km solo/i), {
      target: { value: '1' },
    });

    await expect
      .poll(() => {
        const m = (summary.textContent ?? '').match(/(\d+) of 21 survive/);
        return m ? Number(m[1]) : -1;
      })
      .toBeLessThan(initialCount);

    // Lower thresholds to 0% / 0.00 s/km and verify the count increases above initialCount.
    fireEvent.change(screen.getByLabelText(/peak lead kept to the finish/i), {
      target: { value: '0' },
    });
    fireEvent.change(screen.getByLabelText(/minimum gain per km solo/i), {
      target: { value: '0' },
    });
    await expect
      .poll(() => {
        const m = (summary.textContent ?? '').match(/(\d+) of 21 survive/);
        return m ? Number(m[1]) : -1;
      })
      .toBeGreaterThanOrEqual(initialCount);
  }, 30000);

  it('clamps near-sea-level stage elevations to 0 m and keeps Next button from wrapping', async () => {
    expect(elevationAxisBounds([-2, 0, 161])).toEqual({
      clampBelowZero: true,
      domain: [0, 200],
      ticks: [0, 50, 100, 150, 200],
    });
    expect(elevationAxisBounds([1, 11])).toEqual({
      clampBelowZero: true,
      domain: [0, 50],
      ticks: [0, 25, 50],
    });
    expect(elevationAxisBounds([-52, 77])).toEqual({
      clampBelowZero: false,
      domain: [-100, 100],
      ticks: [-100, -50, 0, 50, 100],
    });

    renderPage();
    await stageSection('2027');
    const prevBtn = screen.getByRole('button', { name: /previous stage/i });
    const nextBtn = screen.getByRole('button', { name: /next stage/i });
    expect(prevBtn.parentElement?.className).toContain('flex-nowrap');
    expect(prevBtn.className).toContain('shrink-0');
    expect(prevBtn.className).toContain('whitespace-nowrap');
    expect(nextBtn.className).toContain('shrink-0');
    expect(nextBtn.className).toContain('whitespace-nowrap');
  }, 30000);

  it('collapses Bike and tires by default and toggles card explanations via the ? info button', async () => {
    renderPage();
    await stageSection('2027');

    // Bike and tires starts collapsed with a concise summary preview and expands on click.
    const bikeToggle = screen.getByRole('button', { name: /^bike and tires$/i });
    expect(bikeToggle).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByLabelText(/bike mass/i)).toBeNull();
    expect(screen.getByText(/6\.8 kg · Crr 0\.0032/i)).toBeInTheDocument();

    fireEvent.click(bikeToggle);
    expect(bikeToggle).toHaveAttribute('aria-expanded', 'true');
    const bikeMassSlider = screen.getByLabelText(/bike mass/i);
    expect(bikeMassSlider).toBeInTheDocument();
    expect(screen.getByLabelText(/rolling resistance \(crr\)/i)).toBeInTheDocument();

    fireEvent.change(bikeMassSlider, { target: { value: '7.5' } });
    fireEvent.click(bikeToggle);
    expect(bikeToggle).toHaveAttribute('aria-expanded', 'false');
    expect(screen.getByText(/7\.5 kg · Crr 0\.0032/i)).toBeInTheDocument();

    // Explanatory why copy is collapsed behind the ? toggle and opens in 1 click.
    const aboutPowerBtn = screen.getByRole('button', { name: /about power/i });
    expect(aboutPowerBtn).toHaveAttribute('aria-expanded', 'false');
    const controlsId = aboutPowerBtn.getAttribute('aria-controls');
    expect(controlsId).toBeTruthy();
    expect(screen.queryByText(/bigger riders make more power/i)).toBeNull();

    fireEvent.click(aboutPowerBtn);
    expect(aboutPowerBtn).toHaveAttribute('aria-expanded', 'true');
    const infoParagraph = screen.getByText(/bigger riders make more power/i);
    expect(infoParagraph).toHaveAttribute('id', controlsId!);

    fireEvent.click(aboutPowerBtn);
    expect(aboutPowerBtn).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByText(/bigger riders make more power/i)).toBeNull();
  }, 30000);

  it('formats deciding rider physics ratios accurately across climb, solo, mixed, and locked settings', () => {
    const climber = {
      massKg: 58.0,
      powerWkg: 5.73,
      cda: 0.275,
      powerPerCda: 1208,
      mechanicalPowerW: 332,
    };
    const rouleur = {
      massKg: 78.0,
      powerWkg: 5.31,
      cda: 0.322,
      powerPerCda: 1286,
      mechanicalPowerW: 414,
    };
    const allRounder = {
      massKg: 67.5,
      powerWkg: 5.51,
      cda: 0.295,
      powerPerCda: 1261,
      mechanicalPowerW: 372,
    };

    const unlocked = { lockMass: false, lockCda: false, lockPower: false, bikeMassKg: 6.8 };

    // Climb: system W/kg (rider + 6.8 kg bike = 64.8 kg -> 332 / 64.8 = 5.12)
    expect(formatRiderMetrics(climber, 'climb', unlocked)).toEqual({
      primaryRatio: '5.12 W/kg sys',
      context: '58.0 kg · 5.73 W/kg',
    });
    // Solo: W/CdA decides
    expect(formatRiderMetrics(rouleur, 'solo', unlocked)).toEqual({
      primaryRatio: '1286 W/CdA',
      context: '78.0 kg · 414 W · 0.322 m²',
    });
    // Mixed: both system W/kg (372 / (67.5 + 6.8) = 5.01) and W/CdA
    expect(formatRiderMetrics(allRounder, 'mixed', unlocked)).toEqual({
      primaryRatio: '5.01 W/kg sys · 1261 W/CdA',
      context: '67.5 kg · 372 W',
    });

    // Lock mass: equal mass, CdA (W/CdA) decides
    expect(
      formatRiderMetrics(
        { ...climber, massKg: 68.0, powerWkg: 5.5, mechanicalPowerW: 374, powerPerCda: 1360 },
        'climb',
        { lockMass: true, lockCda: false, lockPower: false, bikeMassKg: 6.8 },
      ),
    ).toEqual({
      primaryRatio: '1360 W/CdA',
      context: 'CdA 0.275 m² · 374 W',
    });

    // Lock CdA: equal drag, watts / system W/kg differences remain
    expect(
      formatRiderMetrics(
        { ...rouleur, cda: 0.3, powerPerCda: 1380 },
        'solo',
        { lockMass: false, lockCda: true, lockPower: false, bikeMassKg: 6.8 },
      ),
    ).toEqual({
      primaryRatio: '414 W',
      context: '78.0 kg · 4.88 W/kg sys',
    });
    expect(
      formatRiderMetrics(
        { ...climber, cda: 0.3, powerPerCda: 1107 },
        'climb',
        { lockMass: false, lockCda: true, lockPower: false, bikeMassKg: 6.8 },
      ),
    ).toEqual({
      primaryRatio: '5.12 W/kg sys',
      context: '58.0 kg · 5.73 W/kg',
    });

    // All three locked equal.
    expect(
      formatRiderMetrics(
        { massKg: 68.0, powerWkg: 5.5, cda: 0.3, powerPerCda: 1247, mechanicalPowerW: 374 },
        'climb',
        { lockMass: true, lockCda: true, lockPower: true, bikeMassKg: 6.8 },
      ),
    ).toEqual({
      primaryRatio: 'All equal',
      context: '68.0 kg · 374 W',
    });
  });

  it('renders Top 5 Best suited and Rouleurs to watch with deciding physics ratios, click-to-follow, and honest bunch finish', async () => {
    renderPage();
    await stageSection('2027');

    // Switch to 2025 Stage 2 (Lauwin-Planque -> Boulogne-sur-Mer: splits on climbs + Rouleur break survives).
    fireEvent.click(screen.getByRole('button', { name: '2025' }));
    await stageSection('2025');
    fireEvent.change(screen.getByLabelText(/select stage/i), { target: { value: '1' } });
    expect(screen.getByRole('heading', { name: /^stage 2:/i })).toBeInTheDocument();

    const bestHeading = screen.getByRole('heading', { name: /best suited · top 5/i });
    const bestCard = bestHeading.closest('section')!;
    expect(within(bestCard).getByText(/system W\/kg \(rider \+ 6\.8 kg bike\)/i)).toBeInTheDocument();
    const bestButtons = within(bestCard).getAllByRole('button');
    expect(bestButtons).toHaveLength(5);
    expect(bestButtons[0]!.textContent).toMatch(/Fastest/);
    expect(bestButtons[0]!.textContent).toMatch(/W\/kg sys/);
    for (const btn of bestButtons) {
      expect(btn.textContent).not.toMatch(/Low gravity penalty|High W\/CdA cuts through wind|Balances climbing/i);
    }

    const watchHeading = screen.getByRole('heading', { name: /rouleurs to watch · top 5/i });
    const watchCard = watchHeading.closest('section')!;
    expect(within(watchCard).getByText(/breakaway from km/i)).toBeInTheDocument();
    expect(within(watchCard).getByText(/higher W\/CdA builds the lead/i)).toBeInTheDocument();
    const watchButtons = within(watchCard).getAllByRole('button');
    expect(watchButtons).toHaveLength(5);
    expect(watchButtons[0]!.textContent).toMatch(/Fastest solo/);
    expect(watchButtons[0]!.textContent).toMatch(/W\/CdA/);
    for (const btn of watchButtons) {
      expect(btn.textContent).not.toMatch(/Low gravity penalty|High W\/CdA cuts through wind|Big absolute watts/i);
    }

    // Clicking a rider in a Top-5 list follows them and shows the Following banner.
    expect(screen.queryByLabelText('Followed rider')).toBeNull();
    fireEvent.click(watchButtons[0]!);
    const banner = screen.getByLabelText('Followed rider');
    expect(banner.textContent).toContain('Following:');
    expect(watchButtons[0]).toHaveAttribute('aria-pressed', 'true');

    // Clicking again unfollows them.
    fireEvent.click(watchButtons[0]!);
    expect(screen.queryByLabelText('Followed rider')).toBeNull();

    // On 2025 Stage 8 (Saint-Méen-le-Grand – Laval, max smoothed gradient 5.2%), setting the bunch threshold to 6.0% produces a bunch finish,
    // so Best suited reports the bunch finish instead of 5 arbitrary riders.
    fireEvent.change(screen.getByLabelText(/select stage/i), { target: { value: '7' } });
    expect(screen.getByRole('heading', { name: /^stage 8:/i })).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(/gaps open on climbs steeper than/i), {
      target: { value: '6' },
    });
    const flatBestCard = () =>
      screen.getByRole('heading', { name: /best suited · top 5/i }).closest('section')!;
    await expect
      .poll(() => within(flatBestCard()).queryAllByRole('button').length, { timeout: 15000 })
      .toBe(0);
    expect(
      within(flatBestCard()).getByText(
        /riders finish together in the bunch \(no climb exceeds 6\.0%\).*in the race, a sprint decides/i,
      ),
    ).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /rouleurs to watch · top 5/i })).toBeInTheDocument();

    // On 2025 Stage 5 (Time trial), the watch card is omitted to avoid duplicating solo results.
    fireEvent.change(screen.getByLabelText(/select stage/i), { target: { value: '4' } });
    expect(screen.getByRole('heading', { name: /^stage 5:/i })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: /to watch · top 5/i })).toBeNull();
    expect(screen.queryByRole('heading', { name: /fastest solo · top 5/i })).toBeNull();
  }, 30000);
});
