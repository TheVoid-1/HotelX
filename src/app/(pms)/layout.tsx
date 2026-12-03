import React from "react";
import { JetBrains_Mono } from "next/font/google";
import { ThemeProvider } from "@/components/shell/ThemeProvider";
import { RoleProvider } from "@/components/shell/RoleContext";
import { SoundProvider } from "@/components/shell/SoundProvider";

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["500", "600"],
  display: "swap",
  variable: "--font-mono",
});

export default function PmsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className={jetbrainsMono.variable}>
      <ThemeProvider>
        <SoundProvider>
          <RoleProvider>
            <div className="pms-app contents">{children}</div>
          </RoleProvider>
        </SoundProvider>
      </ThemeProvider>
    </div>
  );
}
