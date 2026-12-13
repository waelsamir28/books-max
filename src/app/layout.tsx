import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { Cairo, IBM_Plex_Mono } from "next/font/google";
import "./globals.css";
import { AppProvider } from "@/lib/store";

const cairo = Cairo({
  subsets: ["arabic", "latin"],
  weight: ["400", "600", "700", "800", "900"],
  variable: "--font-cairo",
  display: "swap",
});

const plex = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-plex",
  display: "swap",
});

export const metadata: Metadata = {
  title: "ALG-BOOKS — نظام إدارة المكتبة والمطبعة",
  description:
    "نظام احترافي لإدارة الكتب والمذكرات وملفات PDF والتقطيع والطباعة وطلبات الطلاب وتكاليف المواد والمبيعات — م/ وائل الجمال 01222355769",
  applicationName: "ALG - BOOKS",
  manifest: "/manifest.webmanifest",
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "16x32x48" },
      { url: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [{ url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
    shortcut: ["/favicon.ico"],
  },
};

export const viewport: Viewport = {
  themeColor: "#111827",
  width: "device-width",
  initialScale: 1,
};

const themeScript = `
(function(){
  try{
    var t = localStorage.getItem("alg-theme") || "dark";
    document.documentElement.setAttribute("data-theme", t);
    document.documentElement.setAttribute("dir","rtl");
    document.documentElement.setAttribute("lang","ar");
  }catch(e){}
})();
`;

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="ar" dir="rtl" data-theme="dark" className={`${cairo.variable} ${plex.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="antialiased">
        <AppProvider>{children}</AppProvider>
      </body>
    </html>
  );
}
