interface NumberFieldProps {
  label: string;
  value: number;
  onChange: (value: number) => void;
  step?: number;
  accentClassName?: string;
}

export function NumberField({ label, value, onChange, step = 1, accentClassName = 'focus:border-rider1' }: NumberFieldProps) {
  return (
    <label className="flex flex-col gap-1 text-sm">
      <span className="text-fg-muted">{label}</span>
      <input
        type="number"
        value={value}
        step={step}
        onChange={(event) => onChange(Number(event.target.value))}
        className={`rounded-md border border-border bg-bg px-2 py-1 text-fg outline-none ${accentClassName}`}
      />
    </label>
  );
}
