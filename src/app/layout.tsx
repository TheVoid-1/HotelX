import type { Metadata } from "next";
import { Cormorant_Garamond, Inter, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import { ThemeProvider } from "@/components/shell/ThemeProvider";
import { RoleProvider } from "@/components/shell/RoleContext";
import { SoundProvider } from "@/components/shell/SoundProvider";

const inter = Inter({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-inter",
});

const cormorant = Cormorant_Garamond({
  subsets: ["latin"],
  weight: ["600", "700"],
  display: "swap",
  variable: "--font-cormorant",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["500", "600"],
  display: "swap",
  variable: "--font-mono",
});

export const metadata: Metadata = {
  title: "HotelX OS — Boshqaruv Tizimi",
  description: "HotelX mehmonxona boshqaruv tizimi",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="uz" data-theme="dark" suppressHydrationWarning>
      <body
        className={`${inter.variable} ${cormorant.variable} ${jetbrainsMono.variable} antialiased`}
      >
        <ThemeProvider>
          <SoundProvider>
            <RoleProvider>{children}</RoleProvider>
          </SoundProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
