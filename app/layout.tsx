import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { Shell } from "@/components/layout/shell";
import { ProgressHydrator } from "@/components/layout/progress-hydrator";
import { AwardToast } from "@/components/layout/award-toast";
import "./globals.css";

export const metadata: Metadata = {
  title: "System Design Arena · From primitives to scale",
  description:
    "A gamified, interactive curriculum for system design: five worlds, eight deterministic simulators, mastery-gated progression and the three mandatory syllabus checkpoints.",
};

export const viewport: Viewport = {
  themeColor: "#070b12",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <ProgressHydrator />
        <Shell>{children}</Shell>
        <AwardToast />
      </body>
    </html>
  );
}
