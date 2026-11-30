import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "Prime Soapbox",
  description:
    "One conversation. Multiple minds. No unnecessary barriers.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" data-theme="dark">
      <body>
        <main className="shell">{children}</main>
      </body>
    </html>
  );
}
