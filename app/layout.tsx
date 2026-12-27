import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono, Unbounded } from "next/font/google";
import "./globals.css";
import "./prism-shatter.css";
import { ThemeProvider } from "@/components/theme-provider";
import { SITE_IDENTITY } from "@/lib/portfolio-data";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
  display: "swap",
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
  display: "swap",
});

const unbounded = Unbounded({
  variable: "--font-unbounded",
  subsets: ["latin"],
  weight: "300",
  display: "swap",
});

/**
 * Content Security Policy for Next.js static export (`output: 'export'` on GitHub Pages).
 *
 * - `script-src 'self' 'unsafe-inline'` is required because Next.js App Router static
 *   exports emit inline `<script>` elements (`next-themes` FOUC init script + dynamic RSC
 *   Flight payload `self.__next_f.push(...)` chunks whose hashes vary per build and route),
 *   and GitHub Pages cannot inject per-request CSP nonces or custom HTTP headers.
 *   `'unsafe-eval'` is intentionally omitted (verified unused across built JS chunks), and
 *   `script-src-attr 'none'` blocks inline event-handler attributes (`onclick=`, etc.).
 * - `style-src 'self' 'unsafe-inline'` is required for React SSR inline `style="..."`
 *   attributes and error-page inline `<style>` blocks.
 * - `frame-ancestors` and `report-uri` are omitted because browsers ignore them in `<meta>` CSP.
 */
const CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline'",
  "script-src-attr 'none'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: https:",
  "font-src 'self' data:",
  "connect-src 'self' https://abacus.jasoncameron.dev",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self' mailto:",
  "frame-src 'none'",
].join("; ");

export const metadata: Metadata = {
  metadataBase: new URL(SITE_IDENTITY.portfolioUrl),
  title: `${SITE_IDENTITY.fullName} | Portfolio`,
  description:
    "Computer Science & Engineering student at BRAC University building robotics systems, computer vision pipelines, full-stack platforms, and AI evaluation workflows.",
  keywords: [
    "Mahir Dyan",
    "Iamm3taphorical",
    "BRAC University",
    "Computer Science and Engineering",
    "Robotics",
    "Computer Vision",
    "Full-Stack Development",
    "AI Data Trainer",
    "Dhaka",
  ],
  authors: [{ name: SITE_IDENTITY.fullName, url: SITE_IDENTITY.portfolioUrl }],
  creator: SITE_IDENTITY.fullName,
  icons: {
    icon: [
      { url: "/icon.svg", type: "image/svg+xml" },
      { url: "/favicon.ico", sizes: "32x32" },
    ],
    shortcut: "/icon.svg",
  },
  openGraph: {
    title: `${SITE_IDENTITY.fullName} | Portfolio`,
    description: SITE_IDENTITY.heroSubtitle,
    url: SITE_IDENTITY.portfolioUrl,
    siteName: SITE_IDENTITY.fullName,
    locale: "en_US",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: `${SITE_IDENTITY.fullName} | Portfolio`,
    description: SITE_IDENTITY.heroSubtitle,
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  userScalable: true,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f5f7fc" },
    { media: "(prefers-color-scheme: dark)", color: "#06060a" },
  ],
  colorScheme: "dark light",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      data-scroll-behavior="smooth"
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} ${unbounded.variable} h-full antialiased`}
    >
      <head>
        <meta httpEquiv="Content-Security-Policy" content={CONTENT_SECURITY_POLICY} />
        <meta name="referrer" content="strict-origin-when-cross-origin" />
      </head>
      <body className="min-h-full flex flex-col bg-(--surface-void) text-(--ink-primary) overflow-x-hidden transition-colors duration-300">
        <ThemeProvider attribute="class" defaultTheme="dark" enableSystem>
          {children}
        </ThemeProvider>
      </body>
    </html>
  );
}
