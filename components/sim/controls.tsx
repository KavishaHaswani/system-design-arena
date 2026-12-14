"use client";

import type { ReactNode } from "react";

export function Slider({
  label,
  value,
  min,
  max,
  step = 1,
  unit,
  hint,
  onChange,
  disabled,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  hint?: string;
  onChange: (value: number) => void;
  disabled?: boolean;
}) {
  return (
    <label className="control">
      <span className="control-label">
        {label}
        <output>
          {value.toLocaleString()}
          {unit ? ` ${unit}` : ""}
        </output>
      </span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(Number(e.target.value))}
      />
      {hint ? <small>{hint}</small> : null}
    </label>
  );
}

export function Toggle({
  label,
  checked,
  onChange,
  hint,
  disabled,
}: {
  label: string;
  checked: boolean;
  onChange: (v: boolean) => void;
  hint?: string;
  disabled?: boolean;
}) {
  return (
    <label className="control toggle">
      <span className="control-label">{label}</span>
      <input
        type="checkbox"
        role="switch"
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
      />
      <span className="switch" aria-hidden="true" />
      {hint ? <small>{hint}</small> : null}
    </label>
  );
}

export function Segmented<T extends string>({
  label,
  value,
  options,
  onChange,
  hint,
  disabled,
}: {
  label: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
  hint?: string;
  disabled?: boolean;
}) {
  return (
    <div className="control">
      <span className="control-label">{label}</span>
      <div className="segmented" role="group" aria-label={label}>
        {options.map((option) => (
          <button
            key={option.value}
            type="button"
            aria-pressed={value === option.value}
            disabled={disabled}
            onClick={() => onChange(option.value)}
          >
            {option.label}
          </button>
        ))}
      </div>
      {hint ? <small>{hint}</small> : null}
    </div>
  );
}

export function Note({ children }: { children: ReactNode }) {
  return <p className="control-note">{children}</p>;
}

export function Verdict({
  ok,
  message,
  checks,
}: {
  ok: boolean;
  message: string;
  checks?: { label: string; ok: boolean; detail: string }[];
}) {
  return (
    <section className={`verdict ${ok ? "pass" : "fail"}`} aria-live="polite">
      <span className="eyebrow">{ok ? "OBJECTIVE MET" : "OBJECTIVE NOT MET"}</span>
      <p>{message}</p>
      {checks && checks.length > 0 ? (
        <ul className="checklist">
          {checks.map((check) => (
            <li key={check.label} className={check.ok ? "ok" : "bad"}>
              <span aria-hidden="true">{check.ok ? "✓" : "✕"}</span>
              <span>
                <strong>{check.label}</strong>
                <small>{check.detail}</small>
              </span>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}

/** Deterministic seed control, shared by the stochastic simulators. */
export function SeedControl({
  seed,
  onChange,
  disabled,
}: {
  seed: number;
  onChange: (seed: number) => void;
  disabled?: boolean;
}) {
  return (
    <div className="control">
      <span className="control-label">
        Random seed
        <output>{seed}</output>
      </span>
      <div className="row" style={{ gap: 6 }}>
        <button type="button" className="button secondary" disabled={disabled} onClick={() => onChange(seed + 1)}>
          Next seed
        </button>
        <button type="button" className="button ghost" disabled={disabled} onClick={() => onChange(1)}>
          Reset
        </button>
      </div>
      <small>The same seed always produces the same trace. Results are reproducible across reloads.</small>
    </div>
  );
}
