import type { Metadata, Viewport } from "next";
import "./globals.css";
import "./workbench.css";
import "./developer-ui.css";
import { MotionProvider } from "@/components/motion-provider";
import { ThemeProvider } from "@/components/theme-provider";

export const metadata: Metadata = {
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_SITE_URL ||
      (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "http://localhost:3000"),
  ),
  title: {
    default: "DevLens — Understand any codebase. Maintain every repository.",
    template: "%s · DevLens",
  },
  description:
    "Developer-first codebase intelligence, interactive architecture flowcharts, Repo Revival diagnostics, and Push Guardian monitoring.",
  openGraph: {
    title: "DevLens — Understand any codebase. Maintain every repository.",
    description:
      "Public repository intelligence without login, plus authenticated Repo Revival and Push Guardian.",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "DevLens — Understand any codebase. Maintain every repository.",
  },
};
export const viewport: Viewport = { themeColor: "#FBF9F5", colorScheme: "light dark" };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" data-theme="light" data-scroll-behavior="smooth">
      <body>
        <div role="navigation" aria-label="Skip navigation">
          <a href="#main" className="skip-link">
            Skip to content
          </a>
        </div>
        <ThemeProvider>
          <MotionProvider>{children}</MotionProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
