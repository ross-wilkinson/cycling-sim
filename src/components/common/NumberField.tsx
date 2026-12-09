interface NumberFieldProps {
  label: string;
  value: number;
  onChange: (value: number) => void;
  step?: number;
}

export function NumberField({ label, value, onChange, step = 1 }: NumberFieldProps) {
  return (
    <label className="flex flex-col gap-1 text-sm">
      <span className="text-fg-muted">{label}</span>
      <input
        type="number"
        value={value}
        step={step}
        onChange={(event) => onChange(Number(event.target.value))}
        className="w-full min-w-0 rounded-md border border-border bg-bg px-2 py-1 text-fg tabular-nums outline-none transition-colors focus:border-accent focus-visible:ring-2 focus-visible:ring-accent/40"
      />
    </label>
  );
}
