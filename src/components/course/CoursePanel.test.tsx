import { render, renderHook, screen, waitFor, within } from '@testing-library/react';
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
  it('renders the 4-mode segmented control and starts in Manual Slope with ISA density off', () => {
    renderPanel();
    const tablist = screen.getByRole('tablist', { name: /course mode/i });
    expect(within(tablist).getByRole('tab', { name: 'Tour Stage' })).toBeInTheDocument();
    expect(within(tablist).getByRole('tab', { name: 'Tour Climb' })).toBeInTheDocument();
    expect(within(tablist).getByRole('tab', { name: 'Upload GPX' })).toBeInTheDocument();
    expect(within(tablist).getByRole('tab', { name: 'Manual Slope' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    expect(screen.getByLabelText(/slope/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/distance/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/altitude-adjusted air density/i)).not.toBeChecked();
  });

  it('switches to Tour Stage mode, loads 2027 stages, and enables ISA air density', async () => {
    const user = userEvent.setup();
    renderPanel();

    await user.click(screen.getByRole('tab', { name: 'Tour Stage' }));

    await waitFor(() => expect(screen.getByLabelText(/select stage/i)).toBeInTheDocument());
    expect(screen.getByLabelText(/altitude-adjusted air density/i)).toBeChecked();
  });

  it('switches to Tour Climb mode and filters categorized climbs', async () => {
    const user = userEvent.setup();
    renderPanel();

    await user.click(screen.getByRole('tab', { name: 'Tour Climb' }));

    await waitFor(() => expect(screen.getByLabelText(/select categorized climb/i)).toBeInTheDocument());
    const hcBtn = screen.getByRole('button', { name: 'HC' });
    await user.click(hcBtn);
    expect(hcBtn).toHaveAttribute('aria-pressed', 'true');
  });

  it('uploading a valid GPX file swaps to a route summary with a clear-route action', async () => {
    const user = userEvent.setup();
    renderPanel();

    await user.click(screen.getByRole('tab', { name: 'Upload GPX' }));
    expect(screen.getByText(/upload a route file/i)).toBeInTheDocument();

    const file = new File([NAMESPACED_GPX], 'route.gpx');
    await user.upload(screen.getByLabelText(/upload a route file/i), file);

    await waitFor(() => expect(screen.getAllByText('route.gpx').length).toBeGreaterThan(0));
    expect(screen.getByLabelText(/altitude-adjusted air density/i)).toBeChecked();

    await user.click(screen.getByRole('button', { name: /clear route/i }));
    expect(screen.getByLabelText(/slope/i)).toBeInTheDocument();
  });

  it('shows an error alert for an invalid GPX file', async () => {
    const user = userEvent.setup();
    renderPanel();

    await user.click(screen.getByRole('tab', { name: 'Upload GPX' }));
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

      await user.click(screen.getByRole('tab', { name: 'Upload GPX' }));
      await user.click(screen.getByRole('button', { name: /try an example route/i }));

      await waitFor(() =>
        expect(screen.getAllByText(/alpe-dhuez-example\.gpx/i).length).toBeGreaterThan(0),
      );
      expect(rider1Hook.result.current.config.physiology.metabolicPowerW).toBe(1350);
      expect(rider2Hook.result.current.config.physiology.metabolicPowerW).toBe(1700);
    });

    it('shows a fallback error message if the example fetch fails', async () => {
      globalThis.fetch = vi.fn().mockResolvedValue({ ok: false, status: 404 } as Response);
      const user = userEvent.setup();
      renderPanel();

      await user.click(screen.getByRole('tab', { name: 'Upload GPX' }));
      await user.click(screen.getByRole('button', { name: /try an example route/i }));

      await waitFor(() =>
        expect(screen.getByRole('alert')).toHaveTextContent(/could not load the example route/i),
      );
    });
  });
});
