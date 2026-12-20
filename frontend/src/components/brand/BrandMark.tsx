import { cn } from "@/lib/utils";

interface BrandMarkProps {
  className?: string;
  size?: number;
}

/** Geometric Palantir-inspired diamond/orbit mark with rationed Forest Green core. */
export function BrandMark({ className, size = 26 }: BrandMarkProps) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-full bg-[#713db7] text-white",
        className
      )}
      style={{ width: size, height: size }}
    >
      <svg viewBox="0 0 32 32" width={size} height={size} fill="none">
        <path
          d="M16 5.5L26.5 16L16 26.5L5.5 16Z"
          stroke="currentColor"
          strokeWidth="1.75"
        />
        <circle cx="16" cy="16" r="2.75" fill="#ffffff" />
      </svg>
    </span>
  );
}

interface BrandLockupProps {
  compact?: boolean;
  className?: string;
}

export function BrandLockup({ compact = false, className }: BrandLockupProps) {
  return (
    <span className={cn("flex min-w-0 items-center gap-2.5", className)}>
      <BrandMark />
      {!compact && (
        <span className="truncate text-[13px] font-semibold tracking-tight text-ink-strong">
          Serendipity
        </span>
      )}
    </span>
  );
}
