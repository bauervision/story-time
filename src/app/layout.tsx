import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Story Time — Dark Writer's Room",
  description:
    "Gather story sparks, craft living character codex profiles, map branching plot flows, and test character consistency.",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "Story Time",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#090B10",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className="dark">
      <body className="font-sans antialiased bg-[#090B10] text-slate-100 selection:bg-indigo-500/35 selection:text-indigo-100">
        {children}
      </body>
    </html>
  );
}
