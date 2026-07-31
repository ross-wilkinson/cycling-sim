import { render, renderHook, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CoursePanel } from './CoursePanel';
import { CourseProvider } from '../../context/courseContext';
import { RiderOneProvider, useRiderOneConfig } from '../../context/riderOneContext';
import { RiderTwoProvider, useRiderTwoConfig } from '../../context/riderTwoContext';
import { NAMESPACED_GPX } from '../../parsers/__fixtures__/gpx.fixtures';

function renderPanel() {
  const rider1Hook = renderHook(() => useRiderOneConfig(), { wrapper: RiderOneProvider });
  const rider2Hook = renderHook(() => useRiderTwoConfig(), { wrapper: RiderTwoProvider });

  render(
    <CourseProvider>
      <CoursePanel rider1={rider1Hook.result.current} rider2={rider2Hook.result.current} />
    </CourseProvider>,
  );

  return { rider1Hook, rider2Hook };
}

describe('CoursePanel', () => {
  it('shows manual slope/distance fields and the dropzone with no file loaded', () => {
    renderPanel();
    expect(screen.getByLabelText(/slope/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/distance/i)).toBeInTheDocument();
    expect(screen.getByText(/upload a route file/i)).toBeInTheDocument();
  });

  it('uploading a valid GPX file swaps to a route summary with a clear-route action', async () => {
    const user = userEvent.setup();
    renderPanel();

    const file = new File([NAMESPACED_GPX], 'route.gpx');
    await user.upload(screen.getByLabelText(/upload a route file/i), file);

    await waitFor(() => expect(screen.getByText('route.gpx')).toBeInTheDocument());
    expect(screen.queryByLabelText(/slope/i)).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /clear route/i }));
    expect(screen.getByLabelText(/slope/i)).toBeInTheDocument();
  });

  it('shows an error alert for a file that passes the picker filter but fails to parse', async () => {
    const user = userEvent.setup();
    renderPanel();

    const file = new File(['this is not valid gpx content'], 'broken.gpx');
    await user.upload(screen.getByLabelText(/upload a route file/i), file);

    await waitFor(() => expect(screen.getByRole('alert')).toBeInTheDocument());
  });

  describe('with a mocked fetch for the bundled example route', () => {
    const originalFetch = globalThis.fetch;

    beforeEach(() => {
      globalThis.fetch = vi.fn().mockResolvedValue({
        ok: true,
        text: () => Promise.resolve(NAMESPACED_GPX),
      } as Response);
    });

    afterEach(() => {
      globalThis.fetch = originalFetch;
    });

    it('loading the example route applies the illustrative rider presets and shows the route summary', async () => {
      const user = userEvent.setup();
      const { rider1Hook, rider2Hook } = renderPanel();

      await user.click(screen.getByRole('button', { name: /try an example route/i }));

      await waitFor(() => expect(screen.getByText(/alpe-dhuez-example\.gpx/i)).toBeInTheDocument());
      expect(rider1Hook.result.current.config.physiology.metabolicPowerW).toBe(1350);
      expect(rider2Hook.result.current.config.physiology.metabolicPowerW).toBe(1700);
    });

    it('shows a fallback error message if the example fetch fails', async () => {
      globalThis.fetch = vi.fn().mockResolvedValue({ ok: false, status: 404 } as Response);
      const user = userEvent.setup();
      renderPanel();

      await user.click(screen.getByRole('button', { name: /try an example route/i }));

      await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent(/could not load the example route/i));
    });
  });
});
