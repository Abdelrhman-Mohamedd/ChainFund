import React from "react";
import { motion, useScroll, useSpring } from "framer-motion";
import { Compass, Hexagon, Rocket, ShieldCheck, Wallet, Zap } from "lucide-react";
import MagneticButton from "./MagneticButton.jsx";
import { fmt, shortAddr } from "../lib/chain.js";

const TABS = [
  { id: "list", label: "Explore", icon: Compass },
  { id: "create", label: "Launch", icon: Rocket },
  { id: "wallet", label: "Wallet", icon: Wallet },
];

export default function Navbar({ page, onNavigate, account, balance, isOwner, walletReady, busy, onConnect }) {
  const activeTab = page === "details" ? "list" : page;
  const { scrollYProgress } = useScroll();
  const smoothProgress = useSpring(scrollYProgress, { stiffness: 280, damping: 32, restDelta: 0.001 });

  return (
    <div className="sticky top-3 z-40 px-4 sm:px-6">
      {/* visionOS Detached Floating Glass Capsule Navbar */}
      <header className="spatial-nav relative mx-auto flex h-14 max-w-6xl items-center justify-between gap-3 overflow-hidden rounded-full px-3 sm:px-4">
        {/* Live Scroll-Linked Luminous Progress Bar along bottom edge */}
        <motion.div
          style={{ scaleX: smoothProgress, transformOrigin: "0% 50%" }}
          className="pointer-events-none absolute right-6 bottom-0 left-6 h-[2px] rounded-full bg-gradient-to-r from-[#0071E3] via-[#38BDF8] to-[#6366F1]"
        />

        {/* Animated Spinning Brand Emblem */}
        <motion.button
          type="button"
          whileHover={{ scale: 1.03 }}
          whileTap={{ scale: 0.96 }}
          disabled={busy}
          onClick={() => onNavigate("list")}
          className="group flex items-center gap-2.5 pl-1 text-left disabled:opacity-50"
        >
          <span className="relative flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br from-[#0071E3] via-[#0EA5E9] to-[#6366F1] text-white shadow-[0_6px_18px_rgba(0,113,227,0.38)]">
            <span className="animate-pulse-ring pointer-events-none absolute inset-0 rounded-full border border-[#38BDF8]" />
            <Hexagon className="h-4.5 w-4.5 stroke-[2.2] transition-transform duration-700 ease-out group-hover:rotate-180" />
          </span>
          <div className="leading-tight">
            <div className="text-[15px] font-semibold tracking-tight text-[#1D1D1F]">ChainFund</div>
            <div className="text-[10px] font-semibold tracking-wider uppercase text-[#86868B]">Spatial Escrow</div>
          </div>
        </motion.button>

        {/* Centered visionOS Segmented Control with Spring Sliding Pill */}
        <nav className="hidden items-center gap-1 rounded-full bg-black/[0.045] p-1 md:flex">
          {TABS.map(({ id, label, icon: Icon }) => {
            const isActive = activeTab === id;
            return (
              <motion.button
                key={id}
                type="button"
                whileHover={{ scale: 1.03 }}
                whileTap={{ scale: 0.96 }}
                disabled={busy}
                onClick={() => onNavigate(id)}
                className={`relative flex items-center gap-1.5 rounded-full px-4 py-1.5 text-[13px] font-medium transition-colors disabled:pointer-events-none ${
                  isActive ? "text-[#1D1D1F]" : "text-[#5C5E66] hover:text-[#1D1D1F]"
                }`}
              >
                {isActive && (
                  <motion.span
                    layoutId="activeNavPill"
                    transition={{ type: "spring", stiffness: 460, damping: 32 }}
                    className="absolute inset-0 rounded-full bg-white shadow-[0_2px_10px_rgba(0,113,227,0.12)]"
                  />
                )}
                <Icon className={`relative z-10 h-3.5 w-3.5 transition-transform duration-300 ${isActive ? "scale-110 text-[#0071E3]" : "text-[#86868B]"}`} />
                <span className="relative z-10">{label}</span>
                {id === "wallet" && isOwner && (
                  <span className="relative z-10 inline-flex items-center gap-0.5 rounded-full bg-[#34C759]/15 px-1.5 py-0.5 text-[10px] font-semibold text-[#168A39]">
                    <ShieldCheck className="h-2.5 w-2.5" />
                    Admin
                  </span>
                )}
              </motion.button>
            );
          })}
        </nav>

        {/* Magnetic Wallet Button */}
        <MagneticButton
          disabled={busy}
          strength={0.2}
          onClick={account ? () => onNavigate("wallet") : onConnect}
          className={`rounded-full px-4 py-2 text-[13px] font-medium transition-all disabled:opacity-50 ${
            account && walletReady
              ? "border border-white bg-white/90 text-[#1D1D1F] shadow-[0_4px_14px_rgba(15,23,42,0.08)] hover:border-[#0071E3]/30"
              : "bg-gradient-to-r from-[#1D1D1F] to-[#2C2C30] text-white shadow-[0_6px_18px_rgba(29,29,31,0.24)] hover:from-[#0071E3] hover:to-[#0EA5E9]"
          }`}
        >
          {account && walletReady ? (
            <>
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#34C759] opacity-65" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-[#34C759]" />
              </span>
              <span className="flex items-center gap-2 tabular-nums">
                {isOwner && <ShieldCheck className="h-3.5 w-3.5 text-[#34C759]" />}
                <span className="font-mono-code text-[12px] text-[#5C5E66]">{shortAddr(account)}</span>
                <span className="text-black/15">|</span>
                <span className="font-semibold text-[#0071E3]">{fmt(balance)}</span>
              </span>
            </>
          ) : (
            <>
              <Zap className="h-3.5 w-3.5 text-[#38BDF8]" />
              <span>Connect Wallet</span>
            </>
          )}
        </MagneticButton>
      </header>

      {/* Mobile Floating Pill Tab Bar */}
      <div className="mx-auto mt-2 flex max-w-xs items-center rounded-full bg-white/80 p-1 shadow-sm ring-1 ring-white backdrop-blur-xl md:hidden">
        {TABS.map(({ id, label, icon: Icon }) => {
          const isActive = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              disabled={busy}
              onClick={() => onNavigate(id)}
              className={`flex flex-1 items-center justify-center gap-1.5 rounded-full py-1.5 text-xs font-medium transition ${
                isActive ? "bg-white text-[#0071E3] shadow-2xs" : "text-[#5C5E66]"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
