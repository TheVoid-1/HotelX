import React from "react";

/** Xodim rasmi; rasm bo'lmasa bosh harflar. Barcha joyda bir xil ko'rinadi. */
export function Avatar({
  src,
  initials,
  size,
  fontSize = 10,
}: {
  src?: string | null;
  initials: string;
  size: number;
  fontSize?: number;
}) {
  return (
    <div
      className="rounded-full flex items-center justify-center font-semibold border shrink-0 overflow-hidden"
      style={{
        width: size,
        height: size,
        fontSize,
        background: "var(--primary-subtle)",
        borderColor: "var(--primary-border)",
        color: "var(--text-0)",
      }}
      aria-hidden="true"
    >
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt="" className="w-full h-full object-cover" />
      ) : (
        initials
      )}
    </div>
  );
}
