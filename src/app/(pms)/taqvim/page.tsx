import React, { Suspense } from "react";
import { TaqvimView } from "@/components/taqvim/TaqvimView";

export default function TaqvimPage() {
  return (
    <Suspense
      fallback={
        <div
          className="flex items-center justify-center h-screen text-[13px]"
          style={{ background: "var(--bg-base)", color: "var(--text-2)" }}
        >
          Xonalar Taqvimi yuklanmoqda...
        </div>
      }
    >
      <TaqvimView />
    </Suspense>
  );
}
