import React, { useEffect, useMemo, useState } from "react";
import { ethers } from "ethers";
import { motion, AnimatePresence } from "framer-motion";
import {
  AlertCircle,
  ArrowDownLeft,
  CalendarClock,
  Check,
  CheckCircle2,
  ChevronLeft,
  Clock,
  Coins,
  Copy,
  History,
  Loader2,
  Rocket,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  UserCheck,
  Wallet,
  Zap,
} from "lucide-react";
import ProgressRing from "./ProgressRing.jsx";
import MagneticButton from "./MagneticButton.jsx";
import {
  STATUS_META,
  fmt,
  percent,
  shortAddr,
  toDate,
  formatCountdown,
  resolveImageUrl,
  makeCoverSvg,
} from "../lib/chain.js";

export default function DetailsView({
  item,
  myContribution,
  account,
  walletReady,
  chainTime,
  fund,
  busy,
  txStep,
  onBack,
  onDonate,
  onWithdraw,
  onRefund,
  onConnect,
}) {
  const { id, c, status } = item;
  const meta = STATUS_META[status] || STATUS_META[0];
  const StatusIcon = status === 1 ? CheckCircle2 : status === 2 ? AlertCircle : Sparkles;
  const statusIconColor = status === 1 ? "text-[#168A39]" : status === 2 ? "text-[#FF3B30]" : "text-[#0071E3]";

  const pct = percent(c.totalRaised, c.goal);
  const remaining = c.goal > c.totalRaised ? c.goal - c.totalRaised : 0n;
  const isCreator = !!account && c.creator.toLowerCase() === account.toLowerCase();

  const [amountStr, setAmountStr] = useState("");
  const [imgSrc, setImgSrc] = useState(() => resolveImageUrl(c.imageUrl));
  const [copiedCreator, setCopiedCreator] = useState(false);
  const [events, setEvents] = useState([]);
  const [loadingEvents, setLoadingEvents] = useState(false);

  useEffect(() => {
    setImgSrc(resolveImageUrl(c.imageUrl));
  }, [c.imageUrl]);

  useEffect(() => {
    let active = true;
    async function loadHistory() {
      if (!fund) return;
      setLoadingEvents(true);
      try {
        const [created, donated, withdrawn, refunded] = await Promise.all([
          fund.queryFilter(fund.filters.CampaignCreated(id)),
          fund.queryFilter(fund.filters.Donated(id)),
          fund.queryFilter(fund.filters.Withdrawn(id)),
          fund.queryFilter(fund.filters.Refunded(id)),
        ]);
        const merged = [
          ...created.map((e) => ({
            type: "Created",
            actor: e.args.creator,
            detail: `Launched with goal ${fmt(e.args.goal)}`,
            txHash: e.transactionHash,
            blockNumber: e.blockNumber,
            logIndex: e.index,
          })),
          ...donated.map((e) => ({
            type: "Donated",
            actor: e.args.donor,
            detail:
              e.args.accepted < e.args.requested
                ? `Contributed ${fmt(e.args.accepted)} (capped from ${fmt(e.args.requested)})`
                : `Contributed ${fmt(e.args.accepted)}`,
            capped: e.args.accepted < e.args.requested,
            txHash: e.transactionHash,
            blockNumber: e.blockNumber,
            logIndex: e.index,
          })),
          ...withdrawn.map((e) => ({
            type: "Withdrawn",
            actor: e.args.creator,
            detail: `Creator withdrew ${fmt(e.args.amount)}`,
            txHash: e.transactionHash,
            blockNumber: e.blockNumber,
            logIndex: e.index,
          })),
          ...refunded.map((e) => ({
            type: "Refunded",
            actor: e.args.contributor,
            detail: `Refunded ${fmt(e.args.amount)}`,
            txHash: e.transactionHash,
            blockNumber: e.blockNumber,
            logIndex: e.index,
          })),
        ].sort((a, b) => b.blockNumber - a.blockNumber || b.logIndex - a.logIndex);

        if (active) setEvents(merged);
      } catch {
        if (active) setEvents([]);
      } finally {
        if (active) setLoadingEvents(false);
      }
    }
    loadHistory();
    return () => { active = false; };
  }, [fund, id, c.totalRaised, c.withdrawn, myContribution]);

  const projection = useMemo(() => {
    if (status !== 0 || !amountStr) return null;
    try {
      const requested = ethers.parseUnits(amountStr, 18);
      if (requested <= 0n) return null;
      const accepted = requested > remaining ? remaining : requested;
      const excess = requested - accepted;
      const nextRaised = c.totalRaised + accepted;
      return {
        requested,
        accepted,
        excess,
        capped: excess > 0n,
        projectedPct: percent(nextRaised, c.goal),
      };
    } catch {
      return null;
    }
  }, [amountStr, status, remaining, c.totalRaised, c.goal]);

  const canAct = !!account && walletReady;
  const showDonate = canAct && status === 0;
  const showWithdraw = canAct && isCreator && status === 1 && !c.withdrawn;
  const showRefund = canAct && status === 2 && myContribution > 0n;

  async function handleDonateSubmit(e) {
    e.preventDefault();
    const ok = await onDonate(id, amountStr);
    if (ok) setAmountStr("");
  }

  function addPreset(delta) {
    const curr = Number(amountStr || 0);
    setAmountStr(String(curr + delta));
  }

  async function copyCreator() {
    await navigator.clipboard.writeText(c.creator);
    setCopiedCreator(true);
    setTimeout(() => setCopiedCreator(false), 1400);
  }

  return (
    <div className="space-y-6">
      <button
        type="button"
        disabled={busy}
        onClick={onBack}
        className="spatial-chip inline-flex items-center gap-1 rounded-full px-3.5 py-1.5 text-[13px] font-semibold text-[#1D1D1F] transition hover:text-[#0071E3] disabled:opacity-50"
      >
        <ChevronLeft className="h-4 w-4" />
        Back to Explore
      </button>

      <div className="grid items-start gap-7 lg:grid-cols-12">
        {/* LEFT: Spatial Glass Showcase, Activity Ring, Specs & Live On-Chain Feed */}
        <div className="space-y-6 lg:col-span-7">
          <div className="spatial-glass overflow-hidden rounded-[32px]">
            <div className="relative h-64 w-full overflow-hidden bg-[#EEF2F7]">
              <img
                src={imgSrc}
                alt={c.title}
                onError={() => setImgSrc(makeCoverSvg())}
                className="h-full w-full object-cover"
              />
              <div className="absolute top-4 left-4 flex flex-wrap items-center gap-2">
                <span className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[12px] font-semibold shadow-sm backdrop-blur-xl ${meta.badge}`}>
                  <StatusIcon className={`h-3.5 w-3.5 ${statusIconColor}`} />
                  {meta.label}
                  {c.withdrawn ? " · Withdrawn" : ""}
                </span>
                <span className="font-mono-code rounded-full bg-white/85 px-3 py-1 text-[12px] font-semibold text-[#1D1D1F] ring-1 ring-white backdrop-blur-xl">
                  #{id}
                </span>
              </div>
              {status === 0 && chainTime > 0 && (
                <div className="absolute top-4 right-4 inline-flex items-center gap-1.5 rounded-full bg-white/85 px-3 py-1 text-[12px] font-semibold text-[#1D1D1F] ring-1 ring-white backdrop-blur-xl">
                  <Clock className="h-3.5 w-3.5 text-[#0071E3]" />
                  {formatCountdown(c.deadline, chainTime)}
                </div>
              )}
            </div>

            <div className="p-6 sm:p-8">
              <h1 className="text-[28px] font-semibold tracking-[-0.035em] text-[#1D1D1F] sm:text-[34px]">
                {c.title}
              </h1>
              <p className="mt-2 mb-7 text-[15px] leading-relaxed text-[#5C5E66]">
                {c.description || "No description provided."}
              </p>

              {/* Centerpiece Activity Ring Panel */}
              <div className="mb-7 flex flex-wrap items-center gap-6 rounded-[24px] bg-white/80 p-6 ring-1 ring-white">
                <ProgressRing
                  value={pct}
                  previewValue={projection ? projection.projectedPct : null}
                  status={status}
                  size={138}
                  stroke={11}
                />
                <div className="min-w-[200px] flex-1">
                  <div className="text-[12px] font-semibold uppercase tracking-wider text-[#86868B]">Raised Toward Goal</div>
                  <div className="mt-1 text-[32px] font-semibold leading-none tracking-[-0.03em] tabular-nums text-[#1D1D1F]">
                    {fmt(c.totalRaised)}
                  </div>
                  <div className="mt-2 mb-3.5 flex flex-wrap items-center gap-2 text-[14px] text-[#5C5E66]">
                    <span>
                      of <strong className="font-semibold text-[#1D1D1F]">{fmt(c.goal)}</strong>
                    </span>
                    {remaining > 0n && status === 0 && (
                      <span className="rounded-full bg-[#0071E3]/10 px-2.5 py-0.5 text-[12px] font-semibold text-[#0071E3]">
                        {fmt(remaining)} remaining
                      </span>
                    )}
                  </div>
                  <div className="relative h-2.5 overflow-hidden rounded-full bg-black/[0.06]">
                    <motion.div
                      animate={{ width: `${pct}%` }}
                      transition={{ duration: 0.75, ease: [0.22, 1, 0.36, 1] }}
                      className={`relative h-full rounded-full ${meta.bar} ${pct > 0 && pct < 100 ? "shimmer-bar" : ""}`}
                    />
                  </div>
                </div>
              </div>

              {/* Icon-Rich On-Chain Metadata Rows */}
              <div className="divide-y divide-black/[0.06] text-[14px]">
                <div className="flex flex-wrap items-center justify-between gap-2 py-3.5">
                  <span className="inline-flex items-center gap-2 text-[#5C5E66]">
                    <UserCheck className="h-4 w-4 text-[#0071E3]" />
                    Creator
                  </span>
                  <div className="flex items-center gap-2">
                    <span className="font-mono-code text-[13px] font-semibold text-[#1D1D1F]">
                      {shortAddr(c.creator)}
                      {isCreator && (
                        <span className="ml-2 rounded-full bg-[#34C759]/12 px-2 py-0.5 font-sans text-[11px] font-semibold text-[#168A39]">
                          You
                        </span>
                      )}
                    </span>
                    <button
                      type="button"
                      onClick={copyCreator}
                      className="rounded-full bg-white p-1.5 text-[#5C5E66] shadow-2xs ring-1 ring-black/[0.06] transition hover:text-[#0071E3]"
                      title="Copy creator address"
                    >
                      {copiedCreator ? <Check className="h-3.5 w-3.5 text-[#34C759]" /> : <Copy className="h-3.5 w-3.5" />}
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-between py-3.5">
                  <span className="inline-flex items-center gap-2 text-[#5C5E66]">
                    <Coins className="h-4 w-4 text-[#0EA5E9]" />
                    Total Raised
                  </span>
                  <span className="font-semibold text-[#1D1D1F]">
                    {status === 2 && c.totalRaised > 0n
                      ? `${fmt(c.totalRaised)} (refundable)`
                      : fmt(c.totalRaised)}
                  </span>
                </div>

                <div className="flex items-center justify-between py-3.5">
                  <span className="inline-flex items-center gap-2 text-[#5C5E66]">
                    <CalendarClock className="h-4 w-4 text-[#6366F1]" />
                    Deadline
                  </span>
                  <span className="font-mono-code text-[13px] font-medium text-[#1D1D1F]">{toDate(c.deadline)}</span>
                </div>

                <div className="flex items-center justify-between py-3.5">
                  <span className="inline-flex items-center gap-2 text-[#5C5E66]">
                    <Wallet className="h-4 w-4 text-[#22C55E]" />
                    My Contribution
                  </span>
                  <span className="font-semibold tabular-nums text-[#0071E3]">{account ? fmt(myContribution) : "—"}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Live On-Chain Activity Feed */}
          <div className="spatial-glass rounded-[28px] p-6 sm:p-7">
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-[#0071E3] to-[#6366F1] text-white shadow-sm">
                  <History className="h-4 w-4" />
                </span>
                <h3 className="text-[18px] font-semibold tracking-tight text-[#1D1D1F]">On-Chain Activity</h3>
              </div>
              <span className="rounded-full bg-white/80 px-2.5 py-0.5 text-[12px] font-semibold text-[#5C5E66] ring-1 ring-white">
                {events.length} {events.length === 1 ? "event" : "events"}
              </span>
            </div>

            {loadingEvents ? (
              <div className="flex items-center gap-2 py-4 text-[13px] text-[#86868B]">
                <Loader2 className="h-4 w-4 animate-spin text-[#0071E3]" />
                Loading on-chain logs…
              </div>
            ) : events.length === 0 ? (
              <p className="text-[13px] text-[#86868B]">No contract events recorded yet.</p>
            ) : (
              <div className="space-y-2.5">
                {events.map((ev) => {
                  const EvIcon =
                    ev.type === "Donated"
                      ? ArrowDownLeft
                      : ev.type === "Withdrawn"
                        ? CheckCircle2
                        : ev.type === "Refunded"
                          ? RotateCcw
                          : Rocket;
                  const iconStyle =
                    ev.type === "Donated"
                      ? "bg-[#0071E3]/12 text-[#0071E3]"
                      : ev.type === "Withdrawn"
                        ? "bg-[#34C759]/14 text-[#168A39]"
                        : ev.type === "Refunded"
                          ? "bg-[#FF3B30]/12 text-[#FF3B30]"
                          : "bg-[#6366F1]/12 text-[#6366F1]";
                  return (
                    <div
                      key={`${ev.txHash}-${ev.logIndex}`}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-white/75 px-4 py-3 text-[13px] ring-1 ring-white"
                    >
                      <div className="flex flex-wrap items-center gap-3">
                        <span className={`flex h-8 w-8 items-center justify-center rounded-xl ${iconStyle}`}>
                          <EvIcon className="h-4 w-4" />
                        </span>
                        <div>
                          <div className="flex items-center gap-2 font-semibold text-[#1D1D1F]">
                            <span>{ev.detail}</span>
                            {ev.capped && (
                              <span className="rounded-full bg-[#34C759]/14 px-2 py-0.5 text-[10px] font-semibold text-[#168A39]">
                                Overshoot Capped
                              </span>
                            )}
                          </div>
                          <div className="font-mono-code text-[11px] text-[#86868B]">
                            {ev.type} · {shortAddr(ev.actor)} · tx {shortAddr(ev.txHash)}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* RIGHT: Sticky Spatial Action Sheet */}
        <div className="lg:sticky lg:top-24 lg:col-span-5">
          <div className="spatial-glass rounded-[30px] p-6 sm:p-7">
            <div className="mb-4 flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-[#0071E3] to-[#0EA5E9] text-white shadow-[0_8px_18px_rgba(0,113,227,0.28)]">
                <Zap className="h-5 w-5" />
              </span>
              <div>
                <h2 className="text-[20px] font-semibold tracking-tight text-[#1D1D1F]">Take Action</h2>
                <p className="text-[12px] text-[#86868B]">ERC-20 Approve &amp; Escrow</p>
              </div>
            </div>

            <p className="mb-5 text-[13px] leading-relaxed text-[#5C5E66]">
              Contributions execute <code className="font-mono-code text-[#1D1D1F]">approve</code> +{" "}
              <code className="font-mono-code text-[#1D1D1F]">transferFrom</code>. Overshoot above the goal stays safely in your wallet.
            </p>

            {!canAct && (
              <div className="rounded-2xl bg-white/75 p-5 text-center ring-1 ring-white">
                <p className="mb-4 text-[13px] text-[#5C5E66]">
                  Connect MetaMask on Hardhat Localhost (Chain 31337) to contribute, withdraw, or claim a refund.
                </p>
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.97 }}
                  onClick={onConnect}
                  className="inline-flex items-center gap-2 rounded-full bg-[#1D1D1F] px-5 py-2.5 text-[13px] font-semibold text-white transition hover:bg-[#0071E3]"
                >
                  <Zap className="h-3.5 w-3.5 text-[#38BDF8]" />
                  Connect Wallet
                </motion.button>
              </div>
            )}

            {/* ACTIVE: Donate Form */}
            {showDonate && (
              <form onSubmit={handleDonateSubmit} className="space-y-4">
                <div>
                  <div className="mb-2 flex items-center justify-between text-[13px]">
                    <label htmlFor="donate-input" className="font-semibold text-[#1D1D1F]">
                      Amount (CFT)
                    </label>
                    <span className="font-mono-code text-[12px] font-semibold text-[#0071E3]">{fmt(remaining)} left</span>
                  </div>
                  <input
                    id="donate-input"
                    type="number"
                    min="0"
                    step="any"
                    required
                    disabled={busy}
                    value={amountStr}
                    onChange={(e) => setAmountStr(e.target.value)}
                    placeholder="400"
                    className="apple-input font-mono-code w-full rounded-2xl px-4 py-3.5 text-[18px] font-semibold placeholder:text-[#86868B]"
                  />
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {[100, 250, 500].map((v) => (
                    <button
                      key={v}
                      type="button"
                      disabled={busy}
                      onClick={() => addPreset(v)}
                      className="rounded-full bg-white/85 px-3.5 py-1.5 text-[12px] font-semibold text-[#1D1D1F] ring-1 ring-black/[0.06] transition hover:bg-white hover:text-[#0071E3]"
                    >
                      +{v} CFT
                    </button>
                  ))}
                  <button
                    type="button"
                    disabled={busy || remaining === 0n}
                    onClick={() => setAmountStr(ethers.formatUnits(remaining, 18).replace(/\.0$/, ""))}
                    className="inline-flex items-center gap-1 rounded-full bg-[#0071E3]/10 px-3.5 py-1.5 text-[12px] font-semibold text-[#0071E3] transition hover:bg-[#0071E3] hover:text-white"
                  >
                    <Sparkles className="h-3 w-3" />
                    Fill Goal
                  </button>
                </div>

                {/* Live Overshoot Cap Preview */}
                <AnimatePresence>
                  {projection && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: "auto" }}
                      exit={{ opacity: 0, height: 0 }}
                      className="overflow-hidden"
                    >
                      <div
                        className={`rounded-2xl p-4 text-[13px] ring-1 ${
                          projection.capped
                            ? "bg-[#34C759]/10 text-[#1D1D1F] ring-[#34C759]/25"
                            : "bg-white/80 text-[#1D1D1F] ring-white"
                        }`}
                      >
                        <div className="mb-1.5 flex items-center justify-between font-semibold">
                          <span className="inline-flex items-center gap-1.5">
                            <ShieldCheck className="h-4 w-4 text-[#168A39]" />
                            {projection.capped ? "Overshoot Shield Active" : "Contribution Summary"}
                          </span>
                          <span className="font-mono-code text-[12px] text-[#0071E3]">{Math.round(projection.projectedPct)}%</span>
                        </div>
                        <div className="flex justify-between text-[12px] text-[#5C5E66]">
                          <span>Will approve &amp; transfer</span>
                          <strong className="font-mono-code text-[#1D1D1F]">{fmt(projection.accepted)}</strong>
                        </div>
                        {projection.capped && (
                          <div className="mt-1 flex justify-between text-[12px] font-semibold text-[#168A39]">
                            <span>Kept untouched in wallet</span>
                            <span className="font-mono-code">{fmt(projection.excess)}</span>
                          </div>
                        )}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* Live Animated ERC-20 Energy Flow Pipeline (Wallet -> Approve -> Escrow) */}
                <div className="rounded-2xl bg-white/80 p-3.5 ring-1 ring-white">
                  <div className="flex items-center justify-between gap-2 text-[11px] font-semibold">
                    {[
                      { key: "wallet", label: "Wallet", icon: Wallet, active: Boolean(projection), done: txStep.approve === "done" || txStep.donate === "done" },
                      { key: "approve", label: "Approve", icon: ShieldCheck, active: txStep.approve === "active", done: txStep.approve === "done" },
                      { key: "donate", label: "Escrow", icon: Coins, active: txStep.donate === "active", done: txStep.donate === "done" },
                    ].map((node, i) => {
                      const NodeIcon = node.icon;
                      return (
                        <React.Fragment key={node.key}>
                          <div className="flex flex-col items-center gap-1">
                            <div
                              className={`relative flex h-8 w-8 items-center justify-center rounded-xl transition-all ${
                                node.done
                                  ? "bg-[#34C759] text-white shadow-sm shadow-[#34C759]/30"
                                  : node.active
                                    ? "bg-[#0071E3] text-white shadow-sm shadow-[#0071E3]/35"
                                    : "bg-[#F1F4F9] text-[#5C5E66]"
                              }`}
                            >
                              {node.active && (
                                <span className="animate-pulse-ring pointer-events-none absolute inset-0 rounded-xl border border-[#38BDF8]" />
                              )}
                              {node.active && node.key !== "wallet" ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : node.done ? (
                                <Check className="h-3.5 w-3.5" />
                              ) : (
                                <NodeIcon className="h-3.5 w-3.5" />
                              )}
                            </div>
                            <span className={node.done ? "text-[#168A39]" : node.active ? "text-[#0071E3]" : "text-[#86868B]"}>
                              {node.label}
                            </span>
                          </div>
                          {i < 2 && (
                            <div className="relative h-1.5 flex-1 overflow-hidden rounded-full bg-black/[0.06]">
                              <motion.div
                                animate={{ x: ["-100%", "200%"] }}
                                transition={{
                                  duration: txStep.approve === "active" || txStep.donate === "active" ? 0.75 : projection ? 1.3 : 2.6,
                                  repeat: Infinity,
                                  ease: "linear",
                                }}
                                className={`h-full w-1/2 rounded-full ${
                                  node.done
                                    ? "bg-[#34C759]"
                                    : "bg-gradient-to-r from-transparent via-[#0071E3] to-[#38BDF8]"
                                }`}
                              />
                            </div>
                          )}
                        </React.Fragment>
                      );
                    })}
                  </div>
                </div>

                <MagneticButton
                  type="submit"
                  disabled={busy}
                  className="w-full rounded-full bg-gradient-to-r from-[#0071E3] to-[#0EA5E9] px-5 py-3.5 text-[15px] font-semibold text-white shadow-[0_10px_24px_rgba(0,113,227,0.3)] transition hover:brightness-105 disabled:opacity-50"
                >
                  <Coins className="h-4 w-4" />
                  <span>Contribute CFT</span>
                </MagneticButton>
              </form>
            )}

            {/* SUCCESSFUL (Creator): Withdraw */}
            {showWithdraw && (
              <div className="space-y-4">
                <div className="rounded-2xl bg-[#34C759]/12 p-4 text-[13px] text-[#1D1D1F] ring-1 ring-[#34C759]/25">
                  <div className="flex items-center gap-1.5 font-semibold text-[#168A39]">
                    <CheckCircle2 className="h-4 w-4" />
                    Funding Goal Reached
                  </div>
                  <p className="mt-1 text-[#5C5E66]">
                    Withdraw the full <strong className="text-[#1D1D1F]">{fmt(c.totalRaised)}</strong> directly to your creator wallet.
                  </p>
                </div>
                <MagneticButton
                  disabled={busy}
                  onClick={() => onWithdraw(id)}
                  className="w-full rounded-full bg-gradient-to-r from-[#22C55E] to-[#10B981] px-5 py-3.5 text-[15px] font-semibold text-white shadow-[0_10px_24px_rgba(34,197,94,0.3)] transition hover:brightness-105 disabled:opacity-50"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  <span>Withdraw {fmt(c.totalRaised)}</span>
                </MagneticButton>
              </div>
            )}

            {/* FAILED (Contributor): Refund */}
            {showRefund && (
              <div className="space-y-4">
                <div className="rounded-2xl bg-[#FF3B30]/10 p-4 text-[13px] text-[#1D1D1F] ring-1 ring-[#FF3B30]/20">
                  <div className="flex items-center gap-1.5 font-semibold text-[#D70015]">
                    <AlertCircle className="h-4 w-4" />
                    Campaign Ended Below Goal
                  </div>
                  <p className="mt-1 text-[#5C5E66]">
                    Reclaim 100% of your <strong className="text-[#1D1D1F]">{fmt(myContribution)}</strong> contribution.
                  </p>
                </div>
                <MagneticButton
                  disabled={busy}
                  onClick={() => onRefund(id)}
                  className="w-full rounded-full bg-gradient-to-r from-[#FF3B30] to-[#F43F5E] px-5 py-3.5 text-[15px] font-semibold text-white shadow-[0_10px_24px_rgba(255,59,48,0.28)] transition hover:brightness-105 disabled:opacity-50"
                >
                  <RotateCcw className="h-4 w-4" />
                  <span>Refund {fmt(myContribution)}</span>
                </MagneticButton>
              </div>
            )}

            {canAct && !showDonate && !showWithdraw && !showRefund && (
              <div className="rounded-2xl bg-white/75 p-4 text-[13px] leading-relaxed text-[#5C5E66] ring-1 ring-white">
                {status === 1 && c.withdrawn
                  ? "This campaign succeeded and the creator has already withdrawn all raised funds."
                  : status === 1
                    ? "Goal reached. Donations are closed and only the campaign creator can withdraw."
                    : "This campaign ended below its funding goal. Your wallet has no unrefunded contribution here."}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
