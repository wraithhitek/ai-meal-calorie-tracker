import type { Metadata, Viewport } from "next";
import "@fontsource-variable/dm-sans";
import "./globals.css";
import PWA from "./pwa";

export const metadata: Metadata = {
  title: "NutriLens • Calorie tracker",
  description:
    "Log meals from photos, estimate calories instantly and track your intake against a personalised goal.",
  applicationName: "NutriLens",
  manifest: "/manifest.webmanifest",
  formatDetection: { telephone: false, email: false, address: false },
  other: { "apple-mobile-web-app-capable": "yes" },
  appleWebApp: {
    capable: true,
    title: "NutriLens",
    statusBarStyle: "default",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#f7f9f7",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        {children}
        <PWA />
      </body>
    </html>
  );
}
