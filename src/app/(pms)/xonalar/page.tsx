import React, { Suspense } from "react";
import { XonalarView } from "@/components/xonalar/XonalarView";

export default function XonalarPage() {
  return (
    <Suspense
      fallback={
        <div
          className="flex items-center justify-center h-screen text-[13px]"
          style={{ background: "var(--bg-base)", color: "var(--text-2)" }}
        >
          Xonalar Fondi yuklanmoqda...
        </div>
      }
    >
      <XonalarView />
    </Suspense>
  );
}
