import React, { useState } from "react";
import { motion, useMotionValue, useSpring, useTransform } from "framer-motion";
import { AlertCircle, ArrowUpRight, CheckCircle2, Clock, Coins, Sparkles, Target } from "lucide-react";
import ProgressRing from "./ProgressRing.jsx";
import { COVER_PRESETS, STATUS_META, fmt, percent, formatCountdown, resolveImageUrl, makeCoverSvg } from "../lib/chain.js";

// Futuristic visionOS Spatial Card with live animated floating cover orbs, 3D tilt, and glowing progress spark.
export default function CampaignCard({ item, chainTime, onOpen, previewMode = false }) {
  const { id, c, status } = item;
  const pct = percent(c.totalRaised, c.goal);
  const meta = STATUS_META[status] || STATUS_META[0];
  const StatusIcon = status === 1 ? CheckCircle2 : status === 2 ? AlertCircle : Sparkles;
  const statusIconColor = status === 1 ? "text-[#168A39]" : status === 2 ? "text-[#FF3B30]" : "text-[#0071E3]";
  const isPresetCover = !c.imageUrl?.trim() || Boolean(COVER_PRESETS[c.imageUrl.trim()]);

  const [imgSrc, setImgSrc] = useState(() => resolveImageUrl(c.imageUrl));
  React.useEffect(() => {
    setImgSrc(resolveImageUrl(c.imageUrl));
  }, [c.imageUrl]);

  // Tactile 3D spatial spring physics (±7.5 deg)
  const mx = useMotionValue(0.5);
  const my = useMotionValue(0.5);
  const rotateX = useSpring(useTransform(my, [0, 1], [7.5, -7.5]), { stiffness: 230, damping: 22 });
  const rotateY = useSpring(useTransform(mx, [0, 1], [-7.5, 7.5]), { stiffness: 230, damping: 22 });
  const badgeShiftX = useSpring(useTransform(mx, [0, 1], [-6, 6]), { stiffness: 220, damping: 24 });
  const badgeShiftY = useSpring(useTransform(my, [0, 1], [-4, 4]), { stiffness: 220, damping: 24 });
  const [glare, setGlare] = useState({ x: 50, y: 50, visible: false });

  function handleMouseMove(e) {
    const r = e.currentTarget.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width;
    const py = (e.clientY - r.top) / r.height;
    mx.set(px);
    my.set(py);
    setGlare({ x: Math.round(px * 100), y: Math.round(py * 100), visible: true });
  }

  function handleMouseLeave() {
    mx.set(0.5);
    my.set(0.5);
    setGlare((g) => ({ ...g, visible: false }));
  }

  return (
    <motion.article
      layout={!previewMode}
      initial={false}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, scale: 0.94 }}
      transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
      style={{ rotateX, rotateY, transformPerspective: 1000 }}
      whileHover={{ y: -9 }}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      onClick={previewMode ? undefined : () => onOpen(id)}
      className={`spatial-card group relative flex h-full flex-col overflow-hidden rounded-[28px] ${
        previewMode ? "" : "cursor-pointer"
      }`}
    >
      {/* Iridescent Spatial Glass Cursor Sheen */}
      <div
        className="pointer-events-none absolute inset-0 z-20 transition-opacity duration-300"
        style={{
          opacity: glare.visible ? 1 : 0,
          background: `radial-gradient(circle 260px at ${glare.x}% ${glare.y}%, rgba(56,189,248,0.2), rgba(255,255,255,0.26) 36%, transparent 72%)`,
        }}
      />

      {/* Live Animated Spatial Cover Showcase */}
      <div className="relative h-48 overflow-hidden bg-[#EEF2F7]">
        <img
          src={imgSrc}
          alt={c.title || "Campaign cover"}
          onError={() => setImgSrc(makeCoverSvg())}
          className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.08]"
        />

        {/* Real-Time Animated Floating Glass Orbs & Orbit Overlay on Preset Covers */}
        {isPresetCover && (
          <div className="pointer-events-none absolute inset-0 overflow-hidden">
            <div className="animate-orb-bob absolute top-6 right-10 h-14 w-14 rounded-full border border-white/60 bg-white/20 backdrop-blur-[2px]" />
            <div className="animate-float-alt absolute top-14 right-28 h-5 w-5 rounded-full border border-white/70 bg-white/35" />
            <svg
              viewBox="0 0 200 200"
              className="animate-orbit absolute -top-8 -right-6 h-44 w-44 opacity-55"
            >
              <circle cx="100" cy="100" r="76" fill="none" stroke="rgba(255,255,255,0.65)" strokeWidth="1.2" strokeDasharray="6 8" />
              <circle cx="100" cy="24" r="3.5" fill="#ffffff" />
            </svg>
          </div>
        )}

        {/* Parallax Floating Liquid Glass Status Pill */}
        <motion.div style={{ x: badgeShiftX, y: badgeShiftY }} className="absolute top-3.5 left-3.5 z-10">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-semibold shadow-sm backdrop-blur-xl ${meta.badge}`}
          >
            <StatusIcon className={`h-3.5 w-3.5 ${statusIconColor}`} />
            {meta.label}
            {c.withdrawn ? " · Withdrawn" : ""}
          </span>
        </motion.div>

        {/* Parallax Floating Countdown Pill */}
        {status === 0 && chainTime > 0 && (
          <motion.div
            style={{ x: badgeShiftX, y: badgeShiftY }}
            className="absolute top-3.5 right-3.5 z-10 inline-flex items-center gap-1 rounded-full bg-white/85 px-2.5 py-1 text-[11px] font-semibold text-[#1D1D1F] shadow-sm ring-1 ring-white backdrop-blur-xl"
          >
            <Clock className="h-3 w-3 text-[#0071E3]" />
            {formatCountdown(c.deadline, chainTime)}
          </motion.div>
        )}
      </div>

      {/* Card Content */}
      <div className="flex flex-1 flex-col p-6">
        <div className="mb-3 flex items-start justify-between gap-4">
          <h3 className="line-clamp-2 text-[19px] font-semibold leading-snug tracking-tight text-[#1D1D1F] transition-colors group-hover:text-[#0071E3]">
            {c.title || "Untitled Campaign"}
          </h3>
          <ProgressRing value={pct} status={status} size={48} stroke={4.5} compact />
        </div>

        <div className="mb-5 flex-1">
          <p className="line-clamp-2 text-[14px] leading-relaxed text-[#5C5E66]">
            {c.description || "No description provided."}
          </p>
        </div>

        {/* Raised & Goal Icon Row */}
        <div className="mb-2 flex items-center justify-between text-[12px] tabular-nums">
          <span className="inline-flex items-center gap-1.5 font-semibold text-[#1D1D1F]">
            <Coins className="h-3.5 w-3.5 text-[#0071E3]" />
            {fmt(c.totalRaised)}
          </span>
          <span className="inline-flex items-center gap-1 text-[#86868B]">
            <Target className="h-3.5 w-3.5" />
            {fmt(c.goal)}
          </span>
        </div>

        {/* Glowing Spatial Progress Bar with Leading Energy Spark */}
        <div className="relative mb-5 h-2 overflow-hidden rounded-full bg-black/[0.06]">
          <motion.div
            initial={{ width: 0 }}
            animate={{ width: `${pct}%` }}
            transition={{ duration: 0.95, ease: [0.22, 1, 0.36, 1] }}
            className={`relative h-full rounded-full ${meta.bar} ${pct > 0 && pct < 100 ? "shimmer-bar" : ""}`}
          >
            {pct > 2 && pct < 100 && (
              <span className="absolute top-1/2 right-0 h-2.5 w-2.5 -translate-y-1/2 rounded-full bg-white shadow-[0_0_8px_#0071E3] animate-pulse" />
            )}
          </motion.div>
        </div>

        {/* Bottom Floating Pill CTA */}
        <div className="flex items-center justify-between border-t border-black/[0.05] pt-3.5 text-[12px]">
          <span className="font-mono-code font-medium text-[#86868B]">
            {previewMode ? "Live Spatial Preview" : `Campaign #${id}`}
          </span>
          <span className="inline-flex items-center gap-1 rounded-full bg-[#0071E3]/10 px-3 py-1 font-semibold text-[#0071E3] transition-all duration-300 group-hover:bg-[#0071E3] group-hover:text-white group-hover:shadow-[0_6px_16px_rgba(0,113,227,0.3)]">
            {previewMode ? "Ready" : "Inspect"}
            <ArrowUpRight className="h-3.5 w-3.5 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
          </span>
        </div>
      </div>
    </motion.article>
  );
}
