import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { BlockMath } from './BlockMath';

describe('BlockMath', () => {
  // Regression test for a real bug: esbuild corrupts a surrogate-escape
  // regex in katex's tokenizer when katex is imported as an ES/CJS module,
  // splitting multi-letter commands like \theta into "\t" + literal "heta"
  // text (rendered as a visible error). See HOWTO.md Milestone 10. Fixed by
  // loading katex as a global <script> instead of an import — this test
  // guards against that regression coming back via some future change.
  it.each([
    ['\\theta', 'θ'],
    ['\\tan', 'tan'],
    ['\\times', '×'],
    ['\\quad', ''],
    ['\\rho', 'ρ'],
    ['\\cos', 'cos'],
  ])('renders %s without an inline error span', (command, expectedGlyph) => {
    const { container } = render(<BlockMath math={command} />);
    const html = container.innerHTML;

    expect(html).not.toContain('mathcolor');
    if (expectedGlyph) {
      expect(html).toContain(expectedGlyph);
    }
  });

  it('renders a full multi-command equation correctly', () => {
    const { container } = render(
      <BlockMath math={String.raw`P_{AT} = (V_G + V_W\cos(\theta_R - \theta_W))^2 V_G \tfrac{1}{2}\rho(C_DA + F_W)`} />,
    );
    expect(container.innerHTML).not.toContain('mathcolor');
    expect(container.innerHTML).toContain('θ');
    expect(container.innerHTML).toContain('ρ');
  });
});
