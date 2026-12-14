"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import {
  Award,
  Boxes,
  Compass,
  FlaskConical,
  LayoutGrid,
  Swords,
} from "lucide-react";
import { selectLevel, useProgressStore } from "@/lib/state/store";

const NAV = [
  { href: "/", label: "Control Deck", icon: LayoutGrid, group: "campaign" },
  { href: "/worlds", label: "World Map", icon: Compass, group: "campaign" },
  { href: "/lab", label: "Simulation Lab", icon: FlaskConical, group: "practice" },
  { href: "/arena", label: "Challenge Arena", icon: Swords, group: "practice" },
  { href: "/profile", label: "Profile", icon: Award, group: "record" },
];

function isActive(pathname: string, href: string): boolean {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function Shell({ children }: { children: ReactNode }) {
  const pathname = usePathname() ?? "/";
  const xp = useProgressStore((s) => s.xp);
  const hydrated = useProgressStore((s) => s.hydrated);
  const level = selectLevel({ xp } as never);
  const current = NAV.find((n) => isActive(pathname, n.href));

  return (
    <div className="shell">
      <a className="skip" href="#main">
        Skip to content
      </a>
      <aside className="rail">
        <Link className="brand" href="/">
          <span className="brand-mark" aria-hidden="true">
            <Boxes size={18} />
          </span>
          <span className="brand-name">
            System Design
            <span>ARENA</span>
          </span>
        </Link>
        <nav aria-label="Main navigation">
          {NAV.map(({ href, label, icon: Icon, group }) => (
            <div key={href} style={{ display: "contents" }}>
              {group === "practice" && <div className="nav-label">Practice</div>}
              {group === "record" && <div className="nav-label">Record</div>}
              <Link href={href} aria-current={isActive(pathname, href) ? "page" : undefined}>
                <Icon size={17} aria-hidden="true" />
                {label}
              </Link>
            </div>
          ))}
        </nav>
        <div className="rail-foot">
          <span className="status">
            <i className="dot" />
            {hydrated ? "Local progress" : "Loading"}
          </span>
          <small style={{ fontSize: "0.72rem", lineHeight: 1.5 }}>
            Progress is stored in this browser. No account required.
          </small>
        </div>
      </aside>
      <div className="workspace">
        <div className="topbar">
          <span>Campaign / {current?.label ?? "Unknown"}</span>
          <span className="top-right">
            {hydrated ? `LVL ${String(level).padStart(2, "0")} · ${xp.toLocaleString()} XP` : "Initialising"}
          </span>
        </div>
        <main id="main" className="main">
          {children}
        </main>
      </div>
    </div>
  );
}
