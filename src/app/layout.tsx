import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Psychillion — the endless psychologist trivia dive",
  description:
    "Seven prompts, twenty-five seconds each. The rarer the psychologist, the deeper you dive.",
};

export const viewport: Viewport = {
  themeColor: "#040d1a",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className="min-h-dvh bg-[#040d1a] text-slate-100 antialiased">
        {children}
      </body>
    </html>
  );
}
