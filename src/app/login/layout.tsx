import React from "react";
import { ThemeProvider } from "@/components/shell/ThemeProvider";
import { SoundProvider } from "@/components/shell/SoundProvider";
import { BrandProvider } from "@/components/shell/BrandContext";
import { buildPmsMetadata, getBrandServer } from "@/lib/systemSettingsServer";

export const generateMetadata = buildPmsMetadata;

export default async function LoginLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const brand = await getBrandServer();
  return (
    <ThemeProvider>
      <SoundProvider>
        <BrandProvider initial={brand}>{children}</BrandProvider>
      </SoundProvider>
    </ThemeProvider>
  );
}
