import Link from "next/link";

export function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <Link href="/" className="brand" aria-label="DevLens home">
      <span className="brand-mark" aria-hidden="true">
        <svg viewBox="0 0 36 36" fill="none">
          <rect
            x="2"
            y="2"
            width="32"
            height="32"
            rx="9"
            fill="currentColor"
            fillOpacity="0.1"
            stroke="currentColor"
            strokeOpacity="0.38"
            strokeWidth="1.6"
          />
          <path
            d="M12.5 11.5 7.5 18l5 6.5M23.5 11.5 28.5 18l-5 6.5"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="18" cy="18" r="4.8" stroke="#A78BFA" strokeWidth="2.2" />
          <circle cx="18" cy="18" r="1.9" fill="currentColor" />
        </svg>
      </span>
      {!compact && (
        <span>
          Dev<span className="text-primary">Lens</span>
        </span>
      )}
    </Link>
  );
}
