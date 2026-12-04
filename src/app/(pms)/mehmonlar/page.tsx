import React, { Suspense } from "react";
import { MehmonlarWorkspace } from "@/components/mehmonlar/MehmonlarWorkspace";

export default function MehmonlarPage() {
  return (
    <Suspense
      fallback={
        <div
          className="flex items-center justify-center h-screen text-[13px]"
          style={{ background: "var(--bg-base)", color: "var(--text-2)" }}
        >
          Mehmonlar bazasi yuklanmoqda...
        </div>
      }
    >
      <MehmonlarWorkspace />
    </Suspense>
  );
}
