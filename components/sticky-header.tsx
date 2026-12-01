import type { ReactNode } from "react";

/** The bar that stays put while the page scrolls. Flowers and vegetables share it. */
export function StickyHeader({ className = "", children }: { className?: string; children: ReactNode }) {
  return <header className={`sticky top-0 z-40 border-b border-border bg-background/90 backdrop-blur ${className}`}>{children}</header>;
}
