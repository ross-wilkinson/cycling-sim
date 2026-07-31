import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { RouteFileDropzone } from './RouteFileDropzone';

describe('RouteFileDropzone', () => {
  it('calls onFileSelected when a file is chosen via the file input', async () => {
    const user = userEvent.setup();
    const onFileSelected = vi.fn();
    render(<RouteFileDropzone onFileSelected={onFileSelected} onLoadExample={vi.fn()} status="idle" />);

    const file = new File(['<gpx></gpx>'], 'route.gpx', { type: 'application/gpx+xml' });
    const input = screen.getByLabelText(/upload a route file/i);
    await user.upload(input, file);

    expect(onFileSelected).toHaveBeenCalledWith(file);
  });

  it('calls onLoadExample when the example button is clicked', async () => {
    const user = userEvent.setup();
    const onLoadExample = vi.fn();
    render(<RouteFileDropzone onFileSelected={vi.fn()} onLoadExample={onLoadExample} status="idle" />);

    await user.click(screen.getByRole('button', { name: /try an example route/i }));
    expect(onLoadExample).toHaveBeenCalledTimes(1);
  });

  it('shows a loading message while status is loading', () => {
    render(<RouteFileDropzone onFileSelected={vi.fn()} onLoadExample={vi.fn()} status="loading" />);
    expect(screen.getByText(/parsing route/i)).toBeInTheDocument();
  });

  it('shows the error message as an alert when status is error', () => {
    render(
      <RouteFileDropzone onFileSelected={vi.fn()} onLoadExample={vi.fn()} status="error" error="Bad file, sorry." />,
    );
    expect(screen.getByRole('alert')).toHaveTextContent('Bad file, sorry.');
  });
});
