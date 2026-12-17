import type { Metadata, Viewport } from "next";
import { Host_Grotesk } from "next/font/google";
import { Providers } from "@/components/ui/providers";
import "./globals.css";

const host = Host_Grotesk({ subsets: ["latin"], variable: "--font-host", display: "swap" });

// Everything is read live, so admin edits appear on the next page view.
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: { default: "Zoom Dental", template: "%s | Zoom Dental" },
  description: "Dental mills, scanners, printers and furnaces, plus the materials to run them. Demos in your office, free pickup in Miami.",
  robots: { index: false }, // template build: keep out of search until launch
};
export const viewport: Viewport = { themeColor: "#f2f4f5" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={host.variable}>
      <body><Providers>{children}</Providers></body>
    </html>
  );
}
