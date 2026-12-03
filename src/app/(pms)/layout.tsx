import React from "react";
import { JetBrains_Mono } from "next/font/google";
import { ThemeProvider } from "@/components/shell/ThemeProvider";
import { RoleProvider } from "@/components/shell/RoleContext";
import { SoundProvider } from "@/components/shell/SoundProvider";
import { BrandProvider } from "@/components/shell/BrandContext";
import { buildPmsMetadata, getBrandServer } from "@/lib/systemSettingsServer";

export const generateMetadata = buildPmsMetadata;

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["500", "600"],
  display: "swap",
  variable: "--font-mono",
});

export default async function PmsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const brand = await getBrandServer();
  return (
    <div className={jetbrainsMono.variable}>
      <ThemeProvider>
        <SoundProvider>
          <RoleProvider>
            <BrandProvider initial={brand}>
              <div className="pms-app contents">{children}</div>
            </BrandProvider>
          </RoleProvider>
        </SoundProvider>
      </ThemeProvider>
    </div>
  );
}
