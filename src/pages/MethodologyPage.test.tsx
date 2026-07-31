import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { MethodologyPage } from './MethodologyPage';
import { RiderOneProvider, useRiderOneConfig } from '../context/riderOneContext';
import { RiderTwoProvider, useRiderTwoConfig } from '../context/riderTwoContext';

function renderPage() {
  return render(
    <MemoryRouter>
      <RiderOneProvider>
        <RiderTwoProvider>
          <MethodologyPage />
        </RiderTwoProvider>
      </RiderOneProvider>
    </MemoryRouter>,
  );
}

describe('MethodologyPage', () => {
  it('renders the glossary, equations, references, and comparison ideas', () => {
    renderPage();

    expect(screen.getByText('Metabolic Power')).toBeInTheDocument();
    expect(screen.getByText(/fractional utilization of vo2max/i, { selector: 'strong' })).toBeInTheDocument();
    expect(screen.getAllByText(/load this preset/i)).toHaveLength(3);
  });

  it('renders real KaTeX markup for the equations, not unrendered placeholders', () => {
    renderPage();
    // KaTeX's own accessibility <annotation> legitimately embeds the raw LaTeX
    // source (for screen readers/copy-paste) alongside the visual .katex-html
    // rendering — so this checks for the presence of real rendered math
    // output, not the absence of LaTeX source text anywhere in the DOM.
    expect(document.querySelectorAll('.katex').length).toBeGreaterThan(0);
    expect(document.querySelectorAll('.katex-html').length).toBeGreaterThan(0);
  });

  it('loading a comparison idea updates both rider contexts', async () => {
    const user = userEvent.setup();

    function Probe() {
      const rider1 = useRiderOneConfig();
      const rider2 = useRiderTwoConfig();
      return (
        <p data-testid="probe">
          {rider1.config.physiology.grossEfficiency}:{rider2.config.physiology.grossEfficiency}
        </p>
      );
    }

    render(
      <MemoryRouter>
        <RiderOneProvider>
          <RiderTwoProvider>
            <MethodologyPage />
            <Probe />
          </RiderTwoProvider>
        </RiderOneProvider>
      </MemoryRouter>,
    );

    await user.click(screen.getAllByRole('button', { name: /load this preset/i })[0]!);

    expect(screen.getByTestId('probe')).toHaveTextContent('0.2:0.204');
  });
});
