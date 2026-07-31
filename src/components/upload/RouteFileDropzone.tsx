import { useRef, useState } from 'react';
import { UploadCloud } from 'lucide-react';
import type { RouteState } from '../../context/routeContext';

interface RouteFileDropzoneProps {
  onFileSelected: (file: File) => void;
  onLoadExample: () => void;
  status: RouteState['status'];
  error?: string;
}

export function RouteFileDropzone({ onFileSelected, onLoadExample, status, error }: RouteFileDropzoneProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [isDragActive, setIsDragActive] = useState(false);

  function handleFiles(files: FileList | null) {
    const file = files?.[0];
    if (file) onFileSelected(file);
  }

  return (
    <div
      className={`rounded-lg border-2 border-dashed p-8 text-center transition-colors ${
        isDragActive ? 'border-rider1 bg-surface' : 'border-border'
      }`}
      onDragOver={(event) => {
        event.preventDefault();
        setIsDragActive(true);
      }}
      onDragLeave={() => setIsDragActive(false)}
      onDrop={(event) => {
        event.preventDefault();
        setIsDragActive(false);
        handleFiles(event.dataTransfer.files);
      }}
    >
      <UploadCloud className="mx-auto mb-3 text-fg-muted" size={32} aria-hidden="true" />
      <p className="mb-1 font-sans text-sm font-semibold text-fg">Upload a route file</p>
      <p className="mb-4 text-xs text-fg-muted">GPX, TCX, or FIT — drop it here, or:</p>
      <div className="flex flex-wrap items-center justify-center gap-3">
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          className="rounded-md bg-rider1 px-3 py-1.5 text-sm font-semibold text-bg"
        >
          Choose file
        </button>
        <button
          type="button"
          onClick={onLoadExample}
          className="rounded-md border border-border px-3 py-1.5 text-sm font-semibold text-fg-muted hover:text-fg"
        >
          Try an example route
        </button>
      </div>
      <input
        ref={inputRef}
        type="file"
        accept=".gpx,.tcx,.fit"
        className="hidden"
        aria-label="Upload a route file"
        onChange={(event) => handleFiles(event.target.files)}
      />
      {status === 'loading' && <p className="mt-4 text-sm text-fg-muted">Parsing route…</p>}
      {status === 'error' && error && (
        <p className="mt-4 text-sm text-danger" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
