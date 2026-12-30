import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { Header } from "@/components/layout/Header";
import { CollectionNotice } from "@/components/layout/CollectionNotice";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL
  ?? (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : 'http://localhost:3000');

const description =
  "Search museum collections for dated originals and period pictures, and build documented kits for historical reenactment.";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "Reenactor's Reference - Historical Artifact Search",
    template: "%s · Reenactor's Reference",
  },
  description,
  openGraph: {
    type: "website",
    siteName: "Reenactor's Reference",
    title: "Reenactor's Reference",
    description,
  },
  twitter: { card: "summary_large_image", title: "Reenactor's Reference", description },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `
              (function() {
                var t = localStorage.getItem('theme');
                if (t === 'dark' || (!t && window.matchMedia('(prefers-color-scheme: dark)').matches)) {
                  document.documentElement.classList.add('dark');
                }
              })();
            `,
          }}
        />
      </head>
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased`}
      >
        <Header />
        <main className="min-h-screen">
          {children}
        </main>
        <CollectionNotice />
      </body>
    </html>
  );
}
