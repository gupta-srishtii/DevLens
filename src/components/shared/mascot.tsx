import { cn } from "@/lib/utils";

/**
 * Geometric DevLens developer mascot: hooded lens-eyed navigator inspired by clean vector diagram sheets.
 */
export function DevLensMascot({
  size = 44,
  mood = "idle",
  className,
  label = "DevLens mascot",
}: {
  size?: number;
  mood?: "idle" | "thinking" | "happy";
  className?: string;
  label?: string;
}) {
  const accentEye = mood === "thinking" ? "#F59E0B" : mood === "happy" ? "#34D399" : "#38BDF8";

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 96 96"
      fill="none"
      className={cn("devlens-mascot", mood === "thinking" && "is-thinking", className)}
      role="img"
      aria-label={label}
    >
      {/* Subtle aura halo */}
      <circle cx="48" cy="48" r="42" fill="#60A5FA" fillOpacity="0.1" />
      <circle
        cx="48"
        cy="48"
        r="41"
        stroke="#7C3AED"
        strokeOpacity="0.35"
        strokeWidth="1.5"
        strokeDasharray="4 4"
      />

      {/* Side diagram node badges */}
      <g className="mascot-orbit" aria-hidden="true">
        <rect
          x="8"
          y="34"
          width="14"
          height="10"
          rx="3"
          fill="#1E293B"
          stroke="#38BDF8"
          strokeWidth="1.6"
        />
        <circle cx="15" cy="39" r="2" fill="#38BDF8" />
        <rect
          x="74"
          y="28"
          width="14"
          height="12"
          rx="3"
          fill="#1E293B"
          stroke="#A78BFA"
          strokeWidth="1.6"
        />
        <path d="M78 34h6" stroke="#A78BFA" strokeWidth="1.8" strokeLinecap="round" />
      </g>

      {/* Cozy hooded silhouette with geometric ears */}
      <path
        d="M27 31 24 16l13 8c3.5-1.2 7.2-1.8 11-1.8s7.5.6 11 1.8l13-8-3 15c3.4 4.2 5.2 9.4 5.2 15 0 14.5-11.2 25-26.2 25S21.8 60.5 21.8 46c0-5.6 1.8-10.8 5.2-15Z"
        fill="#1E1B4B"
        stroke="#8B5CF6"
        strokeWidth="2.4"
        strokeLinejoin="round"
      />

      {/* Inner visor face plate */}
      <rect
        x="29"
        y="34"
        width="38"
        height="27"
        rx="12"
        fill="#0F172A"
        stroke="#60A5FA"
        strokeWidth="1.8"
      />

      {/* Glowing lens eyes */}
      <circle cx="40" cy="47" r="4.8" fill={accentEye} />
      <circle cx="56" cy="47" r="4.8" fill={accentEye} />
      <circle cx="41.4" cy="45.4" r="1.6" fill="#FFFFFF" />
      <circle cx="57.4" cy="45.4" r="1.6" fill="#FFFFFF" />

      {/* Crisp visor smile / scan line */}
      {mood === "thinking" ? (
        <path d="M44 54h8" stroke="#FBBF24" strokeWidth="2.2" strokeLinecap="round" />
      ) : (
        <path d="M43.5 53.5c2 2 7 2 9 0" stroke="#A78BFA" strokeWidth="2.2" strokeLinecap="round" />
      )}

      {/* Articulated bot legs / nodes */}
      <path
        d="M36 70c-3 6-7 9-12 9M44 72c-1 6-2 10-5 12M52 72c1 6 2 10 5 12M60 70c3 6 7 9 12 9"
        stroke="#8B5CF6"
        strokeWidth="3.2"
        strokeLinecap="round"
      />
      <circle cx="23" cy="79" r="2.2" fill="#38BDF8" />
      <circle cx="73" cy="79" r="2.2" fill="#34D399" />
    </svg>
  );
}
