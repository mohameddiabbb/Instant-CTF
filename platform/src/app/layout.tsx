import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { Nav } from "@/components/nav";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  title: { default: "Instant-CTF", template: "%s · Instant-CTF" },
  description: "Instant Academy capture-the-flag platform for web penetration testing and Linux privilege escalation.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = { themeColor: "#0b101a" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col font-sans">
        <Nav />
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">{children}</main>
        <footer className="border-t border-line/60 py-6 text-center text-xs text-muted">
          Instant Academy · Instant-CTF · Security training platform
        </footer>
      </body>
    </html>
  );
}
