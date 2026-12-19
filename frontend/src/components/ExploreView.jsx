import React, { useMemo, useState, useEffect, useRef } from "react";
import { motion, AnimatePresence, animate } from "framer-motion";
import {
  Activity,
  ChevronRight,
  Coins,
  Cpu,
  Layers,
  Plus,
  Rocket,
  RotateCcw,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  TrendingUp,
  Trophy,
  Wallet,
  Zap,
} from "lucide-react";
import CampaignCard from "./CampaignCard.jsx";
import { fmt } from "../lib/chain.js";

function AnimatedInt({ value }) {
  const [display, setDisplay] = useState(value);
  const prevRef = useRef(value);
  useEffect(() => {
    if (prevRef.current === value) return;
    const from = prevRef.current;
    prevRef.current = value;
    const controls = animate(from, value, {
      duration: 0.55,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: (v) => setDisplay(Math.round(v)),
    });
    return () => controls.stop();
  }, [value]);
  return <span className="tabular-nums">{display}</span>;
}

const FILTERS = [
  { key: "all", label: "All" },
  { key: "0", label: "Active" },
  { key: "1", label: "Funded" },
  { key: "2", label: "Ended" },
];

export default function ExploreView({ campaigns, deployment, chainTime, onOpenDetails, onNavigate }) {
  const [filter, setFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [sortBy, setSortBy] = useState("newest");

  const stats = useMemo(() => {
    const total = campaigns.length;
    const active = campaigns.filter((x) => x.status === 0).length;
    const succeeded = campaigns.filter((x) => x.status === 1).length;
    const failed = campaigns.filter((x) => x.status === 2).length;
    const pledged = campaigns.reduce((sum, x) => sum + x.c.totalRaised, 0n);
    const rate = total > 0 ? Math.round((succeeded / total) * 100) : 0;
    return { total, active, succeeded, failed, pledged, rate };
  }, [campaigns]);

  const counts = { all: stats.total, "0": stats.active, "1": stats.succeeded, "2": stats.failed };

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    let list = campaigns.filter((item) => {
      if (filter !== "all" && String(item.status) !== filter) return false;
      if (!q) return true;
      return (
        item.c.title.toLowerCase().includes(q) ||
        item.c.description.toLowerCase().includes(q) ||
        String(item.id) === q
      );
    });

    if (sortBy === "funded") {
      list = [...list].sort((a, b) => (b.c.totalRaised > a.c.totalRaised ? 1 : b.c.totalRaised < a.c.totalRaised ? -1 : 0));
    } else if (sortBy === "ending") {
      list = [...list].sort((a, b) => Number(a.c.deadline - b.c.deadline));
    }
    return list;
  }, [campaigns, filter, search, sortBy]);

  const netLabel = deployment
    ? `${deployment.network === "localhost" ? "Hardhat Local" : deployment.network} · Chain ${deployment.chainId}`
    : "Ethereum · CFT";

  return (
    <div className="space-y-12">
      {/* visionOS Futuristic Floating Spatial Hero */}
      <section className="relative grid items-center gap-10 pt-2 lg:grid-cols-12 lg:gap-8">
        {/* Left: Keynote Typography, Feature Icon Pills & Glowing CTAs */}
        <div className="lg:col-span-6">
          <div className="mb-5 inline-flex items-center gap-2 rounded-full bg-white/85 px-3.5 py-1.5 text-[12px] font-semibold text-[#1D1D1F] shadow-[0_4px_14px_rgba(15,23,42,0.06)] ring-1 ring-white backdrop-blur-xl">
            <Cpu className="h-3.5 w-3.5 text-[#0071E3]" />
            <span>{netLabel}</span>
            <span className="h-1.5 w-1.5 rounded-full bg-[#34C759]" />
          </div>

          <h1 className="text-[42px] font-semibold leading-[1.05] tracking-[-0.045em] text-[#1D1D1F] sm:text-[56px]">
            The Future of
            <span className="block bg-gradient-to-r from-[#0071E3] via-[#0EA5E9] to-[#6366F1] bg-clip-text text-transparent">
              On-Chain Funding.
            </span>
          </h1>

          <p className="mt-5 max-w-lg text-[16px] leading-relaxed text-[#5C5E66]">
            Launch futuristic ERC-20 campaigns settled in <strong className="font-semibold text-[#1D1D1F]">CFT</strong>.
            Smart contracts enforce exact overshoot caps, instant creator payouts, and guaranteed refunds.
          </p>

          {/* Compact Protocol Feature Pills with Icons */}
          <div className="mt-6 flex flex-wrap gap-2">
            {[
              { icon: ShieldCheck, label: "Overshoot Capped", color: "text-[#168A39]" },
              { icon: Zap, label: "Instant Payouts", color: "text-[#0071E3]" },
              { icon: RotateCcw, label: "1-Click Refunds", color: "text-[#6366F1]" },
            ].map(({ icon: Icon, label, color }) => (
              <span
                key={label}
                className="inline-flex items-center gap-1.5 rounded-full bg-white/75 px-3 py-1 text-[12px] font-medium text-[#1D1D1F] ring-1 ring-white backdrop-blur-md"
              >
                <Icon className={`h-3.5 w-3.5 ${color}`} />
                {label}
              </span>
            ))}
          </div>

          {/* Action Buttons */}
          <div className="mt-7 flex flex-wrap items-center gap-3.5">
            <motion.button
              type="button"
              whileHover={{ y: -2, scale: 1.01 }}
              whileTap={{ scale: 0.97 }}
              onClick={() => onNavigate("create")}
              className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-[#0071E3] to-[#0EA5E9] px-6 py-3.5 text-[14px] font-semibold text-white shadow-[0_10px_28px_rgba(0,113,227,0.34)] transition hover:brightness-105"
            >
              <Rocket className="h-4 w-4" />
              Launch a Campaign
            </motion.button>
            <motion.button
              type="button"
              whileHover={{ y: -2 }}
              whileTap={{ scale: 0.97 }}
              onClick={() => onNavigate("wallet")}
              className="spatial-chip inline-flex items-center gap-2 rounded-full px-5 py-3.5 text-[14px] font-semibold text-[#1D1D1F] transition hover:text-[#0071E3]"
            >
              <Wallet className="h-4 w-4 text-[#0071E3]" />
              Open Vault
              <ChevronRight className="h-4 w-4 text-[#86868B]" />
            </motion.button>
          </div>
        </div>

        {/* Right: FLOATING 3D SPATIAL TELEMETRY STAGE */}
        <div className="relative py-6 lg:col-span-6 lg:py-4">
          {/* Ambient Luminous Glow Orbs Behind Floating Glass */}
          <div className="pointer-events-none absolute -top-6 right-8 h-52 w-52 rounded-full bg-[#38BDF8]/25 blur-3xl animate-float-slow" />
          <div className="pointer-events-none absolute -bottom-6 left-10 h-48 w-48 rounded-full bg-[#6366F1]/20 blur-3xl animate-float-alt" />

          {/* Main Floating Spatial Glass Telemetry Deck */}
          <div className="spatial-glass animate-float-med relative mx-auto max-w-md rounded-[32px] p-6 sm:p-7">
            <div className="mb-5 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-[#0071E3] to-[#38BDF8] text-white shadow-[0_8px_20px_rgba(0,113,227,0.3)]">
                  <Sparkles className="h-5 w-5" />
                </span>
                <div>
                  <div className="text-[13px] font-semibold text-[#1D1D1F]">Live Escrow Vault</div>
                  <div className="text-[11px] font-medium text-[#86868B]">ChainFund Protocol · ERC-20</div>
                </div>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#34C759]/12 px-2.5 py-1 text-[11px] font-semibold text-[#168A39]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#34C759] animate-pulse" />
                Synced
              </span>
            </div>

            {/* Orbital Futuristic Center Readout */}
            <div className="relative my-3 flex items-center justify-between rounded-[24px] bg-white/75 p-5 ring-1 ring-white">
              <div>
                <div className="text-[11px] font-semibold tracking-wider uppercase text-[#86868B]">Total Value Pledged</div>
                <div className="mt-1 text-[30px] font-semibold leading-none tracking-[-0.03em] tabular-nums text-[#1D1D1F]">
                  {fmt(stats.pledged)}
                </div>
                <div className="mt-2 inline-flex items-center gap-1.5 text-[12px] font-medium text-[#0071E3]">
                  <TrendingUp className="h-3.5 w-3.5" />
                  <span>{stats.rate}% campaign success rate</span>
                </div>
              </div>

              {/* Spinning Spatial Orbital Graphic */}
              <div className="relative flex h-16 w-16 shrink-0 items-center justify-center">
                <svg viewBox="0 0 80 80" className="animate-orbit h-16 w-16">
                  <circle cx="40" cy="40" r="34" fill="none" stroke="rgba(0,113,227,0.18)" strokeWidth="2" strokeDasharray="8 6" />
                  <circle cx="40" cy="6" r="4" fill="#0071E3" />
                  <circle cx="40" cy="74" r="3" fill="#34C759" />
                </svg>
                <div className="absolute flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br from-[#0071E3]/15 to-[#38BDF8]/20 text-[#0071E3]">
                  <Coins className="h-4.5 w-4.5" />
                </div>
              </div>
            </div>

            {/* Mini Telemetry Trio */}
            <div className="mt-4 grid grid-cols-3 gap-2.5">
              <div className="rounded-2xl bg-white/70 px-3 py-2.5 text-center ring-1 ring-white">
                <div className="text-[18px] font-semibold text-[#1D1D1F]">
                  <AnimatedInt value={stats.total} />
                </div>
                <div className="text-[11px] font-medium text-[#86868B]">Campaigns</div>
              </div>
              <div className="rounded-2xl bg-white/70 px-3 py-2.5 text-center ring-1 ring-white">
                <div className="text-[18px] font-semibold text-[#0071E3]">
                  <AnimatedInt value={stats.active} />
                </div>
                <div className="text-[11px] font-medium text-[#86868B]">Active</div>
              </div>
              <div className="rounded-2xl bg-white/70 px-3 py-2.5 text-center ring-1 ring-white">
                <div className="text-[18px] font-semibold text-[#168A39]">
                  <AnimatedInt value={stats.succeeded} />
                </div>
                <div className="text-[11px] font-medium text-[#86868B]">Funded</div>
              </div>
            </div>
          </div>

          {/* Floating Satellite Chip #1 (Top Right) */}
          <div className="spatial-chip animate-float-slow absolute -top-2 right-0 hidden items-center gap-2.5 rounded-2xl px-3.5 py-2.5 sm:flex">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-[#22C55E] to-[#10B981] text-white shadow-sm">
              <ShieldCheck className="h-4 w-4" />
            </span>
            <div>
              <div className="text-[12px] font-semibold leading-tight text-[#1D1D1F]">Overshoot Shield</div>
              <div className="text-[10px] font-medium text-[#86868B]">100% Cap Enforced</div>
            </div>
          </div>

          {/* Floating Satellite Chip #2 (Bottom Left) */}
          <div className="spatial-chip animate-float-alt absolute -bottom-2 left-0 hidden items-center gap-2.5 rounded-2xl px-3.5 py-2.5 sm:flex">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-[#6366F1] to-[#0071E3] text-white shadow-sm">
              <Zap className="h-4 w-4" />
            </span>
            <div>
              <div className="text-[12px] font-semibold leading-tight text-[#1D1D1F]">Zero Middlemen</div>
              <div className="text-[10px] font-medium text-[#86868B]">ReentrancyGuard v5</div>
            </div>
          </div>
        </div>
      </section>

      {/* 4-Tile Floating Bento Metric Dock with Backlit Apple Squircle Icons */}
      <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[
          {
            label: "Total Campaigns",
            value: <AnimatedInt value={stats.total} />,
            icon: Layers,
            grad: "from-[#0071E3] to-[#38BDF8]",
            shadow: "shadow-[#0071E3]/25",
          },
          {
            label: "Active Live",
            value: <AnimatedInt value={stats.active} />,
            icon: Activity,
            grad: "from-[#0EA5E9] to-[#2DD4BF]",
            shadow: "shadow-[#0EA5E9]/25",
          },
          {
            label: "Success Rate",
            value: (
              <>
                <AnimatedInt value={stats.rate} />
                <span className="text-[20px] text-[#86868B]">%</span>
              </>
            ),
            icon: Trophy,
            grad: "from-[#22C55E] to-[#10B981]",
            shadow: "shadow-[#22C55E]/25",
          },
          {
            label: "Total Pledged",
            value: <span className="text-[22px] sm:text-[25px]">{fmt(stats.pledged)}</span>,
            icon: TrendingUp,
            grad: "from-[#6366F1] to-[#8B5CF6]",
            shadow: "shadow-[#6366F1]/25",
            title: fmt(stats.pledged),
          },
        ].map(({ label, value, icon: Icon, grad, shadow, title }) => (
          <motion.div
            key={label}
            whileHover={{ y: -4 }}
            transition={{ type: "spring", stiffness: 320, damping: 26 }}
            className="spatial-card flex items-center gap-4 rounded-[24px] p-5"
          >
            <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br ${grad} text-white shadow-lg ${shadow}`}>
              <Icon className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <div className="text-[12px] font-medium text-[#86868B]">{label}</div>
              <div
                className="truncate text-[28px] font-semibold leading-tight tracking-[-0.03em] tabular-nums text-[#1D1D1F]"
                title={title}
              >
                {value}
              </div>
            </div>
          </motion.div>
        ))}
      </section>

      {/* Storefront Section + Single-Line Floating Filter Bar */}
      <section className="space-y-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <h2 className="text-[28px] font-semibold tracking-[-0.035em] text-[#1D1D1F]">
              Explore Campaigns.
            </h2>
            <p className="text-[14px] text-[#5C5E66]">
              Hover any floating card for spatial 3D inspection · click to contribute or withdraw.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 lg:flex-nowrap">
            {/* Frosted Glass Search Pill */}
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3.5 z-10 h-3.5 w-3.5 -translate-y-1/2 text-[#0071E3]" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search"
                className="w-36 rounded-full border border-white bg-white/85 py-1.5 pr-3.5 pl-9 text-[13px] text-[#1D1D1F] shadow-2xs backdrop-blur-xl outline-none transition placeholder:text-[#86868B] focus:border-[#0071E3] focus:ring-3 focus:ring-[#0071E3]/15 sm:w-44"
              />
            </div>

            {/* Frosted Sort Pill with Icon */}
            <div className="relative flex items-center">
              <SlidersHorizontal className="pointer-events-none absolute left-3 z-10 h-3.5 w-3.5 text-[#0071E3]" />
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                className="rounded-full border border-white bg-white/85 py-1.5 pr-3.5 pl-8 text-[13px] font-medium text-[#1D1D1F] shadow-2xs backdrop-blur-xl outline-none transition focus:border-[#0071E3]"
              >
                <option value="newest">Newest</option>
                <option value="funded">Most Funded</option>
                <option value="ending">Ending Soon</option>
              </select>
            </div>

            {/* visionOS Glass Segmented Filter Control */}
            <div className="inline-flex items-center rounded-full bg-black/[0.045] p-1 backdrop-blur-xl">
              {FILTERS.map(({ key, label }) => {
                const active = filter === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setFilter(key)}
                    className={`relative flex items-center gap-1.5 rounded-full px-3 py-1 text-[12px] font-medium transition-colors ${
                      active ? "text-[#1D1D1F]" : "text-[#5C5E66] hover:text-[#1D1D1F]"
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="activeFilterPill"
                        transition={{ type: "spring", stiffness: 460, damping: 34 }}
                        className="absolute inset-0 rounded-full bg-white shadow-[0_2px_6px_rgba(15,23,42,0.08)]"
                      />
                    )}
                    <span className="relative z-10">{label}</span>
                    <span className="relative z-10 text-[11px] text-[#86868B]">{counts[key]}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Floating Spatial Cards Grid or Empty State */}
        {visible.length === 0 ? (
          <div className="spatial-glass flex flex-col items-center justify-center rounded-[32px] px-6 py-20 text-center">
            <div className="animate-float-med mb-5 flex h-16 w-16 items-center justify-center rounded-3xl bg-gradient-to-br from-[#0071E3] via-[#0EA5E9] to-[#6366F1] text-white shadow-[0_14px_30px_rgba(0,113,227,0.3)]">
              <Rocket className="h-7 w-7" />
            </div>
            <h3 className="text-[24px] font-semibold tracking-tight text-[#1D1D1F]">
              {campaigns.length === 0 ? "Launch the First Campaign." : "No matching campaigns."}
            </h3>
            <p className="mt-2 mb-6 max-w-md text-[15px] text-[#5C5E66]">
              {campaigns.length === 0
                ? "Deploy an ERC-20 campaign with a spatial cover preset, funding goal, and blockchain-verified deadline."
                : "Try clearing your search input or selecting a different status filter."}
            </p>
            {campaigns.length === 0 ? (
              <motion.button
                type="button"
                whileHover={{ y: -2 }}
                whileTap={{ scale: 0.97 }}
                onClick={() => onNavigate("create")}
                className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-[#0071E3] to-[#0EA5E9] px-6 py-3 text-[14px] font-semibold text-white shadow-[0_10px_24px_rgba(0,113,227,0.3)] transition hover:brightness-105"
              >
                <Plus className="h-4 w-4" />
                Create First Campaign
              </motion.button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setFilter("all");
                  setSearch("");
                }}
                className="rounded-full bg-white px-5 py-2 text-[14px] font-medium text-[#1D1D1F] shadow-sm transition hover:bg-black/[0.04]"
              >
                Reset Filters
              </button>
            )}
          </div>
        ) : (
          <motion.div layout className="grid gap-7 sm:grid-cols-2 lg:grid-cols-3">
            <AnimatePresence mode="popLayout" initial={false}>
              {visible.map((item, idx) => (
                <CampaignCard
                  key={item.id}
                  item={item}
                  chainTime={chainTime}
                  index={idx}
                  onOpen={onOpenDetails}
                />
              ))}
            </AnimatePresence>
          </motion.div>
        )}
      </section>
    </div>
  );
}
