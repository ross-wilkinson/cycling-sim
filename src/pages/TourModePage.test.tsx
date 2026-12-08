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

describe('TourModePage', () => {
  it('shows each archetype against each stylized stage', () => {
    renderPage();
    expect(screen.getByRole('heading', { name: /which riders suit which stage/i })).toBeInTheDocument();
    const results = screen.getByRole('heading', { name: /time behind the fastest type/i }).closest('section')!;
    for (const name of ['Climber', 'All-Rounder', 'Rouleur']) {
      expect(within(results).getByRole('rowheader', { name })).toBeInTheDocument();
    }
    // One fastest type per stage.
    expect(within(results).getAllByText('Fastest')).toHaveLength(3);
  });

  it('makes every type equal when power, drag and mass are all locked', () => {
    renderPage();
    for (const label of [/same watts for all/i, /same cda for all/i, /same mass for all/i]) {
      fireEvent.click(screen.getByLabelText(label));
    }
    const results = screen.getByRole('heading', { name: /time behind the fastest type/i }).closest('section')!;
    expect(within(results).getAllByText('Fastest')).toHaveLength(9);
  });
});
