import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import landing from "@/content/offbyone-landing.en.json";
import { publicBaseUrl } from "@/lib/config";
import "./globals.css";

const instrumentSerif = localFont({
  src: [
    { path: "./fonts/instrument-serif-400-normal.woff2", weight: "400", style: "normal" },
    { path: "./fonts/instrument-serif-400-italic.woff2", weight: "400", style: "italic" },
  ],
  variable: "--font-serif",
  display: "swap",
});

const plusJakartaSans = localFont({
  src: [
    { path: "./fonts/plus-jakarta-sans-400-normal.woff2", weight: "400", style: "normal" },
    { path: "./fonts/plus-jakarta-sans-500-normal.woff2", weight: "500", style: "normal" },
    { path: "./fonts/plus-jakarta-sans-600-normal.woff2", weight: "600", style: "normal" },
    { path: "./fonts/plus-jakarta-sans-700-normal.woff2", weight: "700", style: "normal" },
  ],
  variable: "--font-display",
  display: "swap",
});

const jetBrainsMono = localFont({
  src: [
    { path: "./fonts/jetbrains-mono-400-normal.woff2", weight: "400", style: "normal" },
    { path: "./fonts/jetbrains-mono-500-normal.woff2", weight: "500", style: "normal" },
    { path: "./fonts/jetbrains-mono-600-normal.woff2", weight: "600", style: "normal" },
  ],
  variable: "--font-mono",
  display: "swap",
});

const brand = landing.meta;

export const viewport: Viewport = {
  themeColor: "#111417",
  colorScheme: "dark",
  width: "device-width",
  initialScale: 1,
};

export const metadata: Metadata = {
  metadataBase: new URL(publicBaseUrl()),
  title: brand.pageTitle,
  description: brand.pageDescription,
  applicationName: brand.brandName,
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "any", type: "image/x-icon" },
      { url: "/favicon.svg", type: "image/svg+xml" },
    ],
    shortcut: "/favicon.ico",
    apple: [{ url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
  manifest: "/site.webmanifest",
  openGraph: {
    type: "website",
    locale: brand.locale,
    siteName: brand.brandName,
    title: brand.pageTitle,
    description: brand.pageDescription,
    images: [
      {
        url: "/og-image.png",
        width: 1200,
        height: 630,
        alt: "Off by One: Five Calls, One Memory",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: brand.pageTitle,
    description: brand.pageDescription,
    images: ["/og-image.png"],
  },
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <head>
        <link rel="icon" href="/favicon.ico" sizes="any" />
        <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
        <link rel="apple-touch-icon" href="/apple-touch-icon.png" />
        <link rel="manifest" href="/site.webmanifest" />
      </head>
      <body
        className={`${instrumentSerif.variable} ${plusJakartaSans.variable} ${jetBrainsMono.variable} bg-[#111417] font-display text-[#EFECE6] antialiased`}
      >
        {children}
      </body>
    </html>
  );
}
