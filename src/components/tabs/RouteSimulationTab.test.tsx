import { render, renderHook, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { RouteSimulationTab } from './RouteSimulationTab';
import { RiderOneProvider, useRiderOneConfig } from '../../context/riderOneContext';
import { RiderTwoProvider, useRiderTwoConfig } from '../../context/riderTwoContext';
import { RouteProvider } from '../../context/routeContext';
import { NAMESPACED_GPX } from '../../parsers/__fixtures__/gpx.fixtures';

function renderTab() {
  const rider1Hook = renderHook(() => useRiderOneConfig(), { wrapper: RiderOneProvider });
  const rider2Hook = renderHook(() => useRiderTwoConfig(), { wrapper: RiderTwoProvider });

  render(
    <RouteProvider>
      <RouteSimulationTab rider1={rider1Hook.result.current} rider2={rider2Hook.result.current} />
    </RouteProvider>,
  );

  return { rider1Hook, rider2Hook };
}

describe('RouteSimulationTab', () => {
  it('shows the dropzone with no KPI cards before a route is loaded', () => {
    renderTab();
    expect(screen.getByText(/upload a route file/i)).toBeInTheDocument();
    expect(screen.queryByText(/finish/i)).not.toBeInTheDocument();
  });

  it('uploading a valid GPX file via the file picker shows KPI cards and charts', async () => {
    const user = userEvent.setup();
    renderTab();

    const file = new File([NAMESPACED_GPX], 'route.gpx');
    await user.upload(screen.getByLabelText(/upload a route file/i), file);

    await waitFor(() => expect(screen.getByText(/rider 1 finish/i)).toBeInTheDocument());
    expect(screen.getByText(/elevation & time gap/i)).toBeInTheDocument();
    expect(screen.getByText(/localized power demands/i)).toBeInTheDocument();
    expect(screen.getByText(/rider 1 vo2max/i)).toBeInTheDocument();
  });

  it('shows an error alert for a file that passes the picker filter but fails to parse', async () => {
    // The dropzone's <input accept=".gpx,.tcx,.fit"> means a real browser's
    // file picker wouldn't let a user select a .txt file at all — userEvent
    // faithfully replicates that restriction, so exercising the error path
    // needs a file with an accepted extension but unparseable content.
    const user = userEvent.setup();
    renderTab();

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

    it('loading the example route applies the illustrative rider presets and shows results', async () => {
      const user = userEvent.setup();
      const { rider1Hook, rider2Hook } = renderTab();

      await user.click(screen.getByRole('button', { name: /try an example route/i }));

      await waitFor(() => expect(screen.getByText(/rider 1 finish/i)).toBeInTheDocument());
      expect(rider1Hook.result.current.config.physiology.metabolicPowerW).toBe(1350);
      expect(rider2Hook.result.current.config.physiology.metabolicPowerW).toBe(1700);
    });

    it('shows a fallback error message if the example fetch fails', async () => {
      globalThis.fetch = vi.fn().mockResolvedValue({ ok: false, status: 404 } as Response);
      const user = userEvent.setup();
      renderTab();

      await user.click(screen.getByRole('button', { name: /try an example route/i }));

      await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent(/could not load the example route/i));
    });
  });
});
