import React, { useState } from "react";
import { ethers } from "ethers";
import { motion, useMotionValue, useSpring, useTransform } from "framer-motion";
import {
  Check,
  ChevronRight,
  Clock,
  Coins,
  Copy,
  Cpu,
  Globe,
  Hexagon,
  Repeat,
  Rocket,
  ShieldCheck,
  Sparkles,
  Wallet,
} from "lucide-react";
import MagneticButton from "./MagneticButton.jsx";
import { STATUS_META, fmt, shortAddr, toDate, ERROR_TEXT } from "../lib/chain.js";

function CopyButton({ value, dark = false }) {
  const [copied, setCopied] = useState(false);
  async function handleCopy(e) {
    e.stopPropagation();
    if (!value || value === "-" || value === "Not connected") return;
    await navigator.clipboard.writeText(value);
    setCopied(true);
    setTimeout(() => setCopied(false), 1400);
  }
  return (
    <button
      type="button"
      onClick={handleCopy}
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold transition ${
        dark
          ? "bg-white/15 text-white ring-1 ring-white/20 hover:bg-white/25"
          : "bg-white/90 text-[#1D1D1F] shadow-2xs ring-1 ring-black/[0.06] hover:text-[#0071E3]"
      }`}
    >
      {copied ? <Check className="h-3 w-3 text-[#34C759]" /> : <Copy className="h-3 w-3 opacity-70" />}
      {copied ? "Copied" : "Copy"}
    </button>
  );
}

// TRUE 180-Degree 3D Flippable Holographic Spatial Apple Titanium Card
function HolographicVaultCard({ account, balance, isOwner, deployment, chainId }) {
  const [flipped, setFlipped] = useState(false);
  const mx = useMotionValue(0.5);
  const my = useMotionValue(0.5);
  const tiltX = useSpring(useTransform(my, [0, 1], [8, -8]), { stiffness: 220, damping: 22 });
  const tiltY = useSpring(useTransform(mx, [0, 1], [-8, 8]), { stiffness: 220, damping: 22 });
  const [spot, setSpot] = useState({ x: 30, y: 20, active: false });

  function onMove(e) {
    const r = e.currentTarget.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width;
    const py = (e.clientY - r.top) / r.height;
    mx.set(px);
    my.set(py);
    setSpot({ x: Math.round(px * 100), y: Math.round(py * 100), active: true });
  }

  function onLeave() {
    mx.set(0.5);
    my.set(0.5);
    setSpot((s) => ({ ...s, active: false }));
  }

  return (
    <div
      onMouseMove={onMove}
      onMouseLeave={onLeave}
      style={{ perspective: 1200 }}
      className="relative min-h-[290px] cursor-pointer lg:col-span-5"
      onClick={() => setFlipped((f) => !f)}
    >
      <motion.div
        style={{ rotateX: tiltX, rotateY: flipped ? 180 : tiltY }}
        animate={{ rotateY: flipped ? 180 : 0 }}
        transition={{ type: "spring", stiffness: 180, damping: 22 }}
        className="preserve-3d relative h-full min-h-[290px] w-full"
      >
        {/* FRONT FACE: Silver Holographic Titanium */}
        <div className="titanium-holo backface-hidden absolute inset-0 flex flex-col justify-between overflow-hidden rounded-[30px] p-7">
          {/* Dynamic Iridescent Holographic Sheen */}
          <div
            className="pointer-events-none absolute inset-0 transition-opacity duration-300"
            style={{
              opacity: spot.active ? 1 : 0.45,
              background: `radial-gradient(circle 280px at ${spot.x}% ${spot.y}%, rgba(56,189,248,0.28), rgba(99,102,241,0.14) 38%, transparent 72%)`,
            }}
          />

          <div className="relative z-10 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <span className="relative flex h-9 w-9 items-center justify-center rounded-2xl bg-gradient-to-br from-[#0071E3] via-[#0EA5E9] to-[#6366F1] text-white shadow-md">
                <span className="animate-pulse-ring pointer-events-none absolute inset-0 rounded-2xl border border-[#38BDF8]" />
                <Hexagon className="h-4.5 w-4.5 stroke-[2.2]" />
              </span>
              <div>
                <div className="text-[14px] font-semibold leading-tight text-[#1D1D1F]">ChainFund Vault</div>
                <div className="text-[10px] font-semibold tracking-wider uppercase text-[#86868B]">Titanium ERC-20</div>
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              {isOwner && (
                <span className="inline-flex items-center gap-1 rounded-full bg-[#34C759]/15 px-2.5 py-0.5 text-[11px] font-semibold text-[#168A39]">
                  <ShieldCheck className="h-3 w-3" />
                  Admin
                </span>
              )}
              <span className="inline-flex items-center gap-1 rounded-full bg-white/85 px-2.5 py-1 text-[10px] font-semibold text-[#0071E3] ring-1 ring-black/[0.06]">
                <Repeat className="h-3 w-3" />
                Flip 3D
              </span>
            </div>
          </div>

          <div className="relative z-10 my-4">
            <div className="text-[12px] font-medium text-[#5C5E66]">Available Token Balance</div>
            <div className="mt-1 text-[38px] font-semibold leading-none tracking-[-0.035em] tabular-nums text-[#1D1D1F]">
              {account ? fmt(balance) : "—"}
            </div>
          </div>

          <div className="relative z-10">
            <div className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-[#86868B]">Connected Wallet</div>
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono-code truncate text-[12px] font-medium text-[#1D1D1F]">{account || "Not connected"}</span>
              <CopyButton value={account || ""} />
            </div>
          </div>
        </div>

        {/* BACK FACE: Obsidian Space-Black Titanium Telemetry Backplate */}
        <div
          style={{ transform: "rotateY(180deg)" }}
          className="titanium-holo-back backface-hidden absolute inset-0 flex flex-col justify-between overflow-hidden rounded-[30px] p-7 text-white"
        >
          <div className="pointer-events-none absolute -top-16 -right-16 h-48 w-48 rounded-full bg-[#0071E3]/25 blur-2xl" />

          <div className="relative z-10 flex items-center justify-between">
            <div className="flex items-center gap-2 text-[12px] font-semibold text-white/85">
              <Cpu className="h-4 w-4 text-[#38BDF8]" />
              <span>Laser-Etched Specs</span>
            </div>
            <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2.5 py-1 text-[10px] font-semibold text-white ring-1 ring-white/20">
              <Repeat className="h-3 w-3" />
              Flip Front
            </span>
          </div>

          <div className="relative z-10 space-y-2.5 text-[12px]">
            <div className="flex items-center justify-between border-b border-white/10 pb-2">
              <span className="text-white/60">Token Standard</span>
              <span className="font-mono-code font-semibold text-[#38BDF8]">ERC-20 · 18 Decimals</span>
            </div>
            <div className="flex items-center justify-between border-b border-white/10 pb-2">
              <span className="text-white/60">Security Modules</span>
              <span className="font-semibold text-[#34C759]">SafeERC20 · ReentrancyGuard</span>
            </div>
            <div className="flex items-center justify-between border-b border-white/10 pb-2">
              <span className="text-white/60">Chain ID</span>
              <span className="font-mono-code font-semibold text-white">{chainId ?? "31337"}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-white/60">Escrow Contract</span>
              <span className="font-mono-code text-white/90">{shortAddr(deployment?.chainFund)}</span>
            </div>
          </div>

          {/* Animated Live Equalizer Signal Bar */}
          <div className="relative z-10 flex items-center justify-between pt-2">
            <span className="text-[11px] font-medium text-white/60">On-Chain Telemetry Active</span>
            <div className="flex h-4 items-end gap-1">
              {[0.5, 0.9, 0.65, 1, 0.75].map((h, i) => (
                <motion.span
                  key={i}
                  animate={{ scaleY: [0.35, h, 0.35] }}
                  transition={{ duration: 1.1 + i * 0.15, repeat: Infinity, ease: "easeInOut" }}
                  style={{ transformOrigin: "bottom" }}
                  className="h-4 w-1 rounded-full bg-gradient-to-t from-[#0071E3] to-[#38BDF8]"
                />
              ))}
            </div>
          </div>
        </div>
      </motion.div>
    </div>
  );
}

export default function WalletView({
  account,
  balance,
  chainId,
  chainTime,
  deployment,
  isOwner,
  campaigns,
  myContributions,
  busy,
  onMint,
  onOpenDetails,
  onNotify,
}) {
  const [mintTo, setMintTo] = useState("");
  const [mintAmount, setMintAmount] = useState("5000");

  const createdByMe = account
    ? campaigns.filter((x) => x.c.creator.toLowerCase() === account.toLowerCase())
    : [];
  const backedByMe = account
    ? campaigns.filter((x) => (myContributions[x.id] ?? 0n) > 0n)
    : [];

  async function handleMintSubmit(e) {
    e.preventDefault();
    const recipient = mintTo.trim();
    if (!ethers.isAddress(recipient)) return onNotify("danger", "Enter a valid Ethereum recipient address (0x…).");
    let amountWei;
    try {
      amountWei = ethers.parseUnits(mintAmount, 18);
    } catch {
      return onNotify("danger", "Enter a valid amount in CFT.");
    }
    if (amountWei <= 0n) return onNotify("danger", ERROR_TEXT.ZeroAmount);
    const ok = await onMint(recipient, amountWei);
    if (ok) setMintTo("");
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center gap-4">
        <span className="relative flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-[#6366F1] via-[#0071E3] to-[#0EA5E9] text-white shadow-[0_10px_24px_rgba(99,102,241,0.34)]">
          <span className="animate-pulse-ring pointer-events-none absolute inset-0 rounded-2xl border border-[#38BDF8]" />
          <Wallet className="h-6 w-6" />
        </span>
        <div>
          <h1 className="text-[34px] font-semibold leading-tight tracking-[-0.04em] text-[#1D1D1F] sm:text-[40px]">
            Spatial Vault.
          </h1>
          <p className="text-[15px] text-[#5C5E66]">
            Click your Titanium Card to flip it in 3D, inspect contract telemetry, or manage your portfolio.
          </p>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <HolographicVaultCard
          account={account}
          balance={balance}
          isOwner={isOwner}
          deployment={deployment}
          chainId={chainId}
        />

        {/* Spatial Network & Smart Contracts Sheet */}
        <div className="spatial-glass rounded-[30px] p-6 sm:p-7 lg:col-span-7">
          <div className="mb-4 flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-[#0071E3] to-[#38BDF8] text-white shadow-sm">
              <Globe className="h-4 w-4" />
            </span>
            <h2 className="text-[19px] font-semibold tracking-tight text-[#1D1D1F]">Network &amp; Contracts</h2>
          </div>

          <div className="divide-y divide-black/[0.06] text-[14px]">
            <div className="flex items-center justify-between py-3.5">
              <span className="inline-flex items-center gap-2 text-[#5C5E66]">
                <Globe className="h-4 w-4 text-[#0071E3]" />
                Chain ID
              </span>
              <span className="font-mono-code rounded-full bg-white/85 px-3 py-0.5 text-[12px] font-semibold text-[#1D1D1F] ring-1 ring-black/[0.06]">
                {chainId ?? "-"}
              </span>
            </div>

            <div className="flex items-center justify-between py-3.5">
              <span className="inline-flex items-center gap-2 text-[#5C5E66]">
                <Clock className="h-4 w-4 text-[#0EA5E9]" />
                Blockchain Clock
              </span>
              <span className="font-mono-code text-[12px] font-medium text-[#1D1D1F]">
                {chainTime ? toDate(chainTime) : "-"}
              </span>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 py-3.5">
              <span className="inline-flex items-center gap-2 text-[#5C5E66]">
                <Coins className="h-4 w-4 text-[#22C55E]" />
                ChainFundToken (CFT)
              </span>
              <div className="flex items-center gap-2">
                <span className="font-mono-code text-[12px] text-[#1D1D1F]">{deployment?.token || "-"}</span>
                <CopyButton value={deployment?.token || ""} />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 py-3.5">
              <span className="inline-flex items-center gap-2 text-[#5C5E66]">
                <ShieldCheck className="h-4 w-4 text-[#6366F1]" />
                ChainFund Escrow
              </span>
              <div className="flex items-center gap-2">
                <span className="font-mono-code text-[12px] text-[#1D1D1F]">{deployment?.chainFund || "-"}</span>
                <CopyButton value={deployment?.chainFund || ""} />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Admin-Only Mint Card */}
      {isOwner && (
        <div className="spatial-glass rounded-[30px] p-6 sm:p-7">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-[#22C55E] to-[#10B981] text-white shadow-md shadow-[#22C55E]/25">
                <Sparkles className="h-5 w-5" />
              </span>
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-wider text-[#168A39]">Owner Controls · onlyOwner</div>
                <h3 className="text-[20px] font-semibold tracking-tight text-[#1D1D1F]">Mint Test CFT Tokens</h3>
              </div>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {account && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setMintTo(account)}
                  className="rounded-full bg-white/85 px-3 py-1 text-[12px] font-semibold text-[#1D1D1F] ring-1 ring-black/[0.06] transition hover:text-[#0071E3]"
                >
                  Use My Address
                </button>
              )}
              {[1000, 5000, 10000].map((v) => (
                <button
                  key={v}
                  type="button"
                  disabled={busy}
                  onClick={() => setMintAmount(String(v))}
                  className="rounded-full bg-[#34C759]/12 px-3 py-1 text-[12px] font-semibold text-[#168A39] transition hover:bg-[#34C759] hover:text-white"
                >
                  {v.toLocaleString()} CFT
                </button>
              ))}
            </div>
          </div>

          <form onSubmit={handleMintSubmit} className="grid items-end gap-3 sm:grid-cols-12">
            <div className="sm:col-span-6">
              <label htmlFor="mint-to" className="mb-1.5 block text-[12px] font-semibold text-[#5C5E66]">
                Recipient Address
              </label>
              <input
                id="mint-to"
                type="text"
                required
                disabled={busy}
                value={mintTo}
                onChange={(e) => setMintTo(e.target.value)}
                placeholder="0x…"
                className="apple-input font-mono-code w-full rounded-2xl px-4 py-3 text-[13px]"
              />
            </div>
            <div className="sm:col-span-3">
              <label htmlFor="mint-amt" className="mb-1.5 block text-[12px] font-semibold text-[#5C5E66]">
                Amount (CFT)
              </label>
              <input
                id="mint-amt"
                type="number"
                min="1"
                step="any"
                required
                disabled={busy}
                value={mintAmount}
                onChange={(e) => setMintAmount(e.target.value)}
                className="apple-input font-mono-code w-full rounded-2xl px-4 py-3 text-[14px] font-semibold"
              />
            </div>
            <div className="sm:col-span-3">
              <MagneticButton
                type="submit"
                disabled={busy}
                className="w-full rounded-full bg-gradient-to-r from-[#22C55E] to-[#10B981] px-5 py-3 text-[14px] font-semibold text-white shadow-[0_8px_20px_rgba(34,197,94,0.28)] transition hover:brightness-105 disabled:opacity-50"
              >
                <Coins className="h-4 w-4" />
                <span>Mint CFT</span>
              </MagneticButton>
            </div>
          </form>
        </div>
      )}

      {/* Personal Activity Portfolio */}
      {account && (
        <div className="grid gap-6 md:grid-cols-2">
          <div className="spatial-glass rounded-[28px] p-6">
            <div className="mb-4 flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-[#0071E3] to-[#0EA5E9] text-white shadow-sm">
                <Rocket className="h-4 w-4" />
              </span>
              <h3 className="text-[18px] font-semibold tracking-tight text-[#1D1D1F]">
                Created by You <span className="text-[#86868B]">({createdByMe.length})</span>
              </h3>
            </div>
            {createdByMe.length === 0 ? (
              <p className="text-[13px] text-[#86868B]">You haven't launched any campaigns with this account.</p>
            ) : (
              <div className="space-y-2">
                {createdByMe.map((x) => {
                  const m = STATUS_META[x.status];
                  return (
                    <motion.button
                      key={x.id}
                      type="button"
                      whileHover={{ x: 4 }}
                      onClick={() => onOpenDetails(x.id)}
                      className="flex w-full items-center justify-between rounded-2xl bg-white/75 px-4 py-3 text-left ring-1 ring-white transition hover:bg-white"
                    >
                      <div>
                        <div className="text-[14px] font-semibold text-[#1D1D1F]">{x.c.title}</div>
                        <div className="text-[12px] text-[#5C5E66]">
                          {fmt(x.c.totalRaised)} of {fmt(x.c.goal)}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${m.pill}`}>{m.label}</span>
                        <ChevronRight className="h-4 w-4 text-[#86868B]" />
                      </div>
                    </motion.button>
                  );
                })}
              </div>
            )}
          </div>

          <div className="spatial-glass rounded-[28px] p-6">
            <div className="mb-4 flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-[#6366F1] to-[#8B5CF6] text-white shadow-sm">
                <Coins className="h-4 w-4" />
              </span>
              <h3 className="text-[18px] font-semibold tracking-tight text-[#1D1D1F]">
                Backed by You <span className="text-[#86868B]">({backedByMe.length})</span>
              </h3>
            </div>
            {backedByMe.length === 0 ? (
              <p className="text-[13px] text-[#86868B]">No active or refundable CFT contributions yet.</p>
            ) : (
              <div className="space-y-2">
                {backedByMe.map((x) => {
                  const m = STATUS_META[x.status];
                  return (
                    <motion.button
                      key={x.id}
                      type="button"
                      whileHover={{ x: 4 }}
                      onClick={() => onOpenDetails(x.id)}
                      className="flex w-full items-center justify-between rounded-2xl bg-white/75 px-4 py-3 text-left ring-1 ring-white transition hover:bg-white"
                    >
                      <div>
                        <div className="text-[14px] font-semibold text-[#1D1D1F]">{x.c.title}</div>
                        <div className="text-[12px] font-semibold text-[#0071E3]">
                          Pledged {fmt(myContributions[x.id])}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${m.pill}`}>{m.label}</span>
                        <ChevronRight className="h-4 w-4 text-[#86868B]" />
                      </div>
                    </motion.button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
