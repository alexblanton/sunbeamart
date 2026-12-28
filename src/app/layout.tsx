import type { Metadata } from "next";
import { DM_Sans, Fraunces } from "next/font/google";
import "./globals.css";

// Fonts are downloaded at build time and served from the site itself (no calls to Google from visitors' browsers).
const fraunces = Fraunces({ subsets: ["latin"], weight: ["400", "600"], variable: "--font-fraunces", display: "swap" });
const dmSans = DM_Sans({ subsets: ["latin"], weight: ["400", "500", "600"], variable: "--font-dm-sans", display: "swap" });

const description = "Art camps, parties and events for kids and families. Creative sunshine for your soul.";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.SITE_URL || "https://sunbeam-arthouse.alex-blanton.workers.dev"),
  title: { default: "Sunbeam Art House", template: "%s · Sunbeam Art House" },
  description,
  openGraph: { title: "Sunbeam Art House", description, siteName: "Sunbeam Art House", type: "website", images: [{ url: "/images/hero-founder.jpg" }] },
  twitter: { card: "summary_large_image", title: "Sunbeam Art House", description, images: ["/images/hero-founder.jpg"] },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${fraunces.variable} ${dmSans.variable}`}>
      <body>{children}</body>
    </html>
  );
}
