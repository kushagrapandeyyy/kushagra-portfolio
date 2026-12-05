import type { Metadata, Viewport } from "next";
import Script from "next/script";
import { Analytics } from "@vercel/analytics/next";
import { portfolioUrl } from "@/lib/site";
import "./globals.css";

export const metadata: Metadata = { metadataBase: portfolioUrl };

export const viewport: Viewport = {
  themeColor: "#050608",
  colorScheme: "dark",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>
        {children}
        <Analytics />
        {process.env.NODE_ENV === "production" && (
          <Script src="/aquarium-register.js" strategy="afterInteractive" />
        )}
      </body>
    </html>
  );
}
