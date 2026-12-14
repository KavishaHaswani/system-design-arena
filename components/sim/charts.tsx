"use client";

interface Series {
  label: string;
  color: string;
  values: number[];
}

/** Stacked/overlaid area chart over equal-length series. Pure SVG, no deps. */
export function AreaChart({
  series,
  height = 180,
  yLabel,
  format = (v: number) => String(Math.round(v)),
  heightClass,
}: {
  series: Series[];
  height?: number;
  yLabel?: string;
  format?: (v: number) => string;
  heightClass?: string;
}) {
  const width = 640;
  const pad = { top: 12, right: 12, bottom: 22, left: 44 };
  const innerW = width - pad.left - pad.right;
  const innerH = height - pad.top - pad.bottom;
  const count = Math.max(...series.map((s) => s.values.length), 0);
  const max = Math.max(1, ...series.flatMap((s) => s.values));

  const x = (i: number) => pad.left + (count <= 1 ? 0 : (i / (count - 1)) * innerW);
  const y = (v: number) => pad.top + innerH - (v / max) * innerH;

  const paths = series.map((s) => {
    const line =
      s.values.length === 0
        ? ""
        : s.values.map((v, i) => `${i === 0 ? "M" : "L"}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(" ");
    const area =
      line === ""
        ? ""
        : `${line} L${x(s.values.length - 1).toFixed(1)},${pad.top + innerH} L${pad.left},${pad.top + innerH} Z`;
    return { label: s.label, color: s.color, line, area };
  });

  const ticks = [0, 0.5, 1].map((f) => f * max);

  return (
    <figure className={`chart ${heightClass ?? ""}`.trim()}>
      <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label={`${yLabel ?? "Chart"}: ${series.map((s) => s.label).join(", ")}`}>
        {ticks.map((t, i) => (
          <g key={i}>
            <line x1={pad.left} x2={width - pad.right} y1={y(t)} y2={y(t)} stroke="#1b2735" strokeWidth="1" />
            <text x={pad.left - 8} y={y(t) + 3.5} textAnchor="end" fill="#5d7189" fontSize="9.5" fontFamily="monospace">
              {format(t)}
            </text>
          </g>
        ))}
        {paths.map((p) =>
          p.area ? <path key={`a-${p.label}`} d={p.area} fill={p.color} opacity="0.12" /> : null,
        )}
        {paths.map((p) =>
          p.line ? <path key={`l-${p.label}`} d={p.line} fill="none" stroke={p.color} strokeWidth="1.8" /> : null,
        )}
      </svg>
      <figcaption className="legend">
        {series.map((s) => (
          <span key={s.label}>
            <i style={{ background: s.color }} aria-hidden="true" />
            {s.label}
          </span>
        ))}
      </figcaption>
    </figure>
  );
}

/** Horizontal bar comparison for owning-node distributions. */
export function BarList({
  items,
  format = (v: number) => v.toFixed(1),
  marker,
  markerLabel,
}: {
  items: { label: string; value: number; color?: string }[];
  format?: (v: number) => string;
  marker?: number;
  markerLabel?: string;
}) {
  const max = Math.max(1, ...items.map((i) => i.value), marker ?? 0);
  return (
    <div className="barlist">
      {items.map((item) => (
        <div key={item.label} className="barlist-row">
          <span className="barlist-label">{item.label}</span>
          <span className="barlist-track">
            <i style={{ width: `${(item.value / max) * 100}%`, background: item.color ?? "var(--mint)" }} />
            {marker !== undefined ? (
              <b style={{ left: `${(marker / max) * 100}%` }} title={markerLabel} aria-hidden="true" />
            ) : null}
          </span>
          <span className="barlist-value">{format(item.value)}</span>
        </div>
      ))}
    </div>
  );
}

/** A single ratio meter, used for amplification and utilisation. */
export function Meters({
  items,
}: {
  items: { label: string; value: number; max: number; detail?: string; tone?: string }[];
}) {
  return (
    <div className="meters">
      {items.map((item) => (
        <div key={item.label} className="meter">
          <span className="control-label">
            {item.label}
            <output>{item.value.toFixed(2)}</output>
          </span>
          <span className="meter-track">
            <i
              style={{
                width: `${Math.min(100, (item.value / Math.max(item.max, 0.0001)) * 100)}%`,
                background: item.tone ?? "var(--mint)",
              }}
            />
          </span>
          {item.detail ? <small>{item.detail}</small> : null}
        </div>
      ))}
    </div>
  );
}
