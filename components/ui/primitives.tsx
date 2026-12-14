import Link from "next/link";
import type { ReactNode } from "react";

export function Panel({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <section className={`panel ${className}`.trim()}>{children}</section>;
}

export function Stack({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`stack ${className}`.trim()}>{children}</div>;
}

export function Eyebrow({ children, dim = false }: { children: ReactNode; dim?: boolean }) {
  return <span className={`eyebrow${dim ? " dim" : ""}`}>{children}</span>;
}

export function PageHead({ label, title, text }: { label: string; title: string; text: string }) {
  return (
    <header className="page-head">
      <Eyebrow>{label}</Eyebrow>
      <h1>{title}</h1>
      <p>{text}</p>
    </header>
  );
}

export function ProgressBar({
  value,
  max,
  label,
}: {
  value: number;
  max: number;
  label: string;
}) {
  const safeMax = max <= 0 ? 1 : max;
  return <progress aria-label={label} value={Math.min(value, safeMax)} max={safeMax} />;
}

export function Metric({
  label,
  value,
  detail,
  children,
}: {
  label: string;
  value: ReactNode;
  detail?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div className="metric">
      <small>{label}</small>
      <strong>{value}</strong>
      {detail ? <small style={{ letterSpacing: 0, textTransform: "none", fontFamily: "inherit", fontSize: "0.76rem" }}>{detail}</small> : null}
      {children}
    </div>
  );
}

export function Pill({ children, tone }: { children: ReactNode; tone?: "mint" | "amber" }) {
  return <span className={tone ? `pill ${tone}` : "pill"}>{children}</span>;
}

export function Readout({ items }: { items: { label: string; value: ReactNode }[] }) {
  return (
    <div className="readout">
      {items.map((item) => (
        <div key={item.label}>
          <small>{item.label}</small>
          <strong>{item.value}</strong>
        </div>
      ))}
    </div>
  );
}

export function Callout({
  tone,
  title,
  children,
}: {
  tone: "insight" | "warning" | "gotcha";
  title: string;
  children: ReactNode;
}) {
  const label = tone === "insight" ? "INSIGHT" : tone === "warning" ? "WARNING" : "COMMON MISTAKE";
  return (
    <div className="callout">
      <span className="eyebrow dim">{label}</span>
      <strong>{title}</strong>
      <p>{children}</p>
    </div>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="empty">{children}</div>;
}

export function LinkButton({
  href,
  children,
  variant,
}: {
  href: string;
  children: ReactNode;
  variant?: "secondary" | "ghost";
}) {
  return (
    <Link href={href} className={`button${variant ? ` ${variant}` : ""}`}>
      {children}
    </Link>
  );
}
