import React from "react";
import { ThemeProvider } from "@/components/shell/ThemeProvider";
import { SoundProvider } from "@/components/shell/SoundProvider";

export default function LoginLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <ThemeProvider>
      <SoundProvider>{children}</SoundProvider>
    </ThemeProvider>
  );
}
