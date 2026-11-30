import React from "react";
import Link from "next/link";
import type { LucideIcon } from "lucide-react";

interface EmptyStateProps {
  icon: LucideIcon;
  title: string;
  description: string;
  actionLabel?: string;
  actionHref?: string;
  onAction?: () => void;
}

/** Reusable emotional empty state block for lists, tables, and drawers. */
export function EmptyState({
  icon: Icon,
  title,
  description,
  actionLabel,
  actionHref,
  onAction,
}: EmptyStateProps) {
  return (
    <div className="pms-empty">
      <div className="pms-empty-icon">
        <Icon size={22} strokeWidth={1.5} />
      </div>
      <div className="pms-empty-title">{title}</div>
      <div className="pms-empty-desc">{description}</div>
      {actionLabel && actionHref && (
        <Link
          href={actionHref}
          className="btn-primary-gradient h-9 px-4 text-[12px] font-medium inline-flex items-center gap-1.5 mt-1"
        >
          {actionLabel}
        </Link>
      )}
      {actionLabel && !actionHref && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="btn-primary-gradient h-9 px-4 text-[12px] font-medium inline-flex items-center gap-1.5 mt-1 cursor-pointer"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}
