"use client";

import React, { createContext, useCallback, useContext, useState } from "react";
import { DEFAULT_BRAND, type BrandSettings } from "@/lib/systemSettings";

interface BrandContextValue {
  brand: BrandSettings;
  /** Sozlamalar saqlangach panelni sahifani yangilamasdan yangilash */
  setBrand: (next: BrandSettings) => void;
}

const BrandContext = createContext<BrandContextValue>({
  brand: DEFAULT_BRAND,
  setBrand: () => {},
});

export function BrandProvider({
  initial,
  children,
}: {
  initial: BrandSettings;
  children: React.ReactNode;
}) {
  const [brand, setBrandState] = useState<BrandSettings>(initial);
  const setBrand = useCallback((next: BrandSettings) => {
    setBrandState(next);
    document.title = `${next.hotel_name} — ${next.tagline}`;
  }, []);
  return (
    <BrandContext.Provider value={{ brand, setBrand }}>
      {children}
    </BrandContext.Provider>
  );
}

export function useBrand() {
  return useContext(BrandContext);
}

/** Logo bo'lsa logo, bo'lmasa monogramma harfi. */
export function BrandMark({
  size,
  fontSize,
  className = "",
  style,
}: {
  size: number;
  fontSize: number;
  className?: string;
  style?: React.CSSProperties;
}) {
  const { brand } = useBrand();
  if (brand.logo_url) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={brand.logo_url}
        alt={brand.hotel_name}
        width={size}
        height={size}
        className={`object-contain shrink-0 ${className}`}
        style={{ width: size, height: size, ...style }}
      />
    );
  }
  return (
    <span
      className={`leading-none ${className}`}
      style={{ fontFamily: "var(--font-cormorant), Georgia, serif", fontSize, ...style }}
    >
      {brand.monogram}
    </span>
  );
}
