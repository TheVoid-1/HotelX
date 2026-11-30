import React from "react";
import { ThemeProvider } from "@/components/shell/ThemeProvider";
import { RoleProvider } from "@/components/shell/RoleContext";
import { SoundProvider } from "@/components/shell/SoundProvider";

export default function PmsLayout({ children }: { children: React.ReactNode }) {
  return (
    <ThemeProvider>
      <SoundProvider>
        <RoleProvider>
          <div className="pms-app contents">{children}</div>
        </RoleProvider>
      </SoundProvider>
    </ThemeProvider>
  );
}
