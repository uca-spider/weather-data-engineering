import type { Metadata } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";

import { SiteHeader } from "@/components/site-header";
import { ThemeProvider } from "@/components/theme-provider";

import "./globals.css";
import "leaflet/dist/leaflet.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-sans",
  display: "swap",
});

const mono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "Weather Spider",
    template: "%s · Weather Spider",
  },
  description:
    "Weather monitoring and data quality checks for five Indonesian cities, served from BigQuery marts via a Go API.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={`${inter.variable} ${mono.variable} flex min-h-screen flex-col font-sans`}>
        <ThemeProvider>
          <SiteHeader />
          <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
            {children}
          </main>
          <footer className="border-t">
            <div className="mx-auto flex w-full max-w-7xl flex-col gap-1 px-4 py-5 text-[11px] text-muted-foreground sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
              <span className="font-mono">
                OpenWeatherMap → Cloud Scheduler → Cloud Run Job → BigQuery → dbt → Go API → Next.js
              </span>
              <span>Refreshed every 6 hours · Cached 5 minutes</span>
            </div>
          </footer>
        </ThemeProvider>
      </body>
    </html>
  );
}
