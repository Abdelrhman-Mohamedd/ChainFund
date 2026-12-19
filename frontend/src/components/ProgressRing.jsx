import React from "react";
import { motion } from "framer-motion";

// Apple Watch Activity-Ring inspired SVG ring with live projected ghost fill.
export default function ProgressRing({
  value = 0,
  previewValue = null,
  status = 0,
  size = 136,
  stroke = 11,
  compact = false,
}) {
  const radius = (size - stroke) / 2;
  const circ = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(100, value));
  const clampedPreview = previewValue == null ? null : Math.max(clamped, Math.min(100, previewValue));

  const mainStroke =
    status === 1 ? "#34C759" : status === 2 ? "#FF3B30" : "#0071E3";
  const trackStroke =
    status === 1 ? "rgba(52,199,89,0.14)" : status === 2 ? "rgba(255,59,48,0.14)" : "rgba(0,113,227,0.12)";

  return (
    <div className="relative inline-flex shrink-0 items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
        {/* Tinted Apple Activity Track */}
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={trackStroke}
          strokeWidth={stroke}
        />

        {/* Projected Ghost Arc when typing a donation */}
        {clampedPreview !== null && clampedPreview > clamped && (
          <motion.circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="#34C759"
            strokeOpacity="0.65"
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeDasharray={circ}
            initial={{ strokeDashoffset: circ * (1 - clamped / 100) }}
            animate={{ strokeDashoffset: circ * (1 - clampedPreview / 100) }}
            transition={{ type: "spring", stiffness: 160, damping: 24 }}
          />
        )}

        {/* Primary Activity Arc */}
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={mainStroke}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circ}
          initial={{ strokeDashoffset: circ }}
          animate={{ strokeDashoffset: circ * (1 - clamped / 100) }}
          transition={{ duration: 0.95, ease: [0.22, 1, 0.36, 1] }}
        />
      </svg>

      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
        {compact ? (
          <span className="text-[11px] font-semibold tracking-tight tabular-nums text-[#1D1D1F]">
            {Math.round(clamped)}%
          </span>
        ) : (
          <>
            <span className="text-[28px] font-semibold leading-none tracking-tight tabular-nums text-[#1D1D1F]">
              {Math.round(clampedPreview ?? clamped)}%
            </span>
            <span className="mt-1 text-[10px] font-medium tracking-wide uppercase text-[#86868B]">
              {clampedPreview !== null && clampedPreview > clamped ? "Projected" : "Funded"}
            </span>
          </>
        )}
      </div>
    </div>
  );
}
