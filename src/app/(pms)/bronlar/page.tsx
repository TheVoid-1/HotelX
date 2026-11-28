import React, { Suspense } from "react";
import { AppShell } from "@/components/shell/AppShell";
import { BronlarWorkspace } from "@/components/bronlar/BronlarWorkspace";

export default function BronlarPage() {
  return (
    <Suspense
      fallback={
        <AppShell title="Bronlar Ro'yxati" searchPlaceholder="Bron ID, mehmon, telefon...">
          <div className="pms-panel p-6 text-[12px]" style={{ color: "var(--text-2)" }}>
            Bronlar bo&apos;limi yuklanmoqda...
          </div>
        </AppShell>
      }
    >
      <BronlarWorkspace />
    </Suspense>
  );
}
