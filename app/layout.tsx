import type { Metadata } from "next";
import localFont from "next/font/local";
import { Providers } from "@/components/Providers";
import { Shell } from "@/components/Shell";
import "./globals.css";

const display = localFont({
  src: "./fonts/bricolage.woff2",
  variable: "--font-display",
  weight: "500 800",
  display: "swap",
});
const serif = localFont({
  src: [
    { path: "./fonts/cormorant.woff2", weight: "500 600", style: "normal" },
    { path: "./fonts/cormorant-italic.woff2", weight: "500 600", style: "italic" },
  ],
  variable: "--font-serif",
  display: "swap",
});
const body = localFont({
  src: "./fonts/jakarta.woff2",
  variable: "--font-body",
  weight: "400 700",
  display: "swap",
});
const mono = localFont({
  src: "./fonts/jetbrains-mono.woff2",
  variable: "--font-mono",
  weight: "400 500",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Call Receipts",
  description: "Permanent, wallet-signed Solana trading calls with a Safe Pocket virtual card.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      className={`${display.variable} ${serif.variable} ${body.variable} ${mono.variable}`}
    >
      <body>
        <Providers>
          <Shell>{children}</Shell>
        </Providers>
      </body>
    </html>
  );
}
