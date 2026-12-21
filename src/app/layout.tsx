import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";

const clash = localFont({
  src: [
    { path: "../fonts/ClashGrotesk-Light.woff2", weight: "300", style: "normal" },
    { path: "../fonts/ClashGrotesk-Regular.woff2", weight: "400", style: "normal" },
    { path: "../fonts/ClashGrotesk-Medium.woff2", weight: "500", style: "normal" },
  ],
  variable: "--font-clash",
  display: "swap",
});

const jetbrains = localFont({
  src: [{ path: "../fonts/JetBrainsMono-Regular.woff2", weight: "400", style: "normal" }],
  variable: "--font-jetbrains",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Membrete · Distribuciones Timarán",
  description: "Herramienta interna para redactar cartas sobre la hoja membrete.",
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="es" className={`${clash.variable} ${jetbrains.variable}`} suppressHydrationWarning>
      <head>
      </head>
      <body>{children}</body>
    </html>
  );
}
