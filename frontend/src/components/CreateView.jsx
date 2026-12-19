import React, { useEffect, useState } from "react";
import { ethers } from "ethers";
import { motion } from "framer-motion";
import {
  AlignLeft,
  CalendarClock,
  Image as ImageIcon,
  Rocket,
  Sparkles,
  Target,
  Type,
} from "lucide-react";
import CampaignCard from "./CampaignCard.jsx";
import { COVER_PRESETS, toDate, toInputValue, toSeconds, isValidImageInput, ERROR_TEXT } from "../lib/chain.js";

const DEADLINE_PRESETS = [
  { label: "+5 min", mins: 5 },
  { label: "+1 day", mins: 1440 },
  { label: "+7 days", mins: 10080 },
  { label: "+30 days", mins: 43200 },
];

export default function CreateView({ provider, account, busy, onCreate, onNotify }) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [imageUrl, setImageUrl] = useState("preset:solar");
  const [goalStr, setGoalStr] = useState("1000");
  const [deadlineStr, setDeadlineStr] = useState("");
  const [minDeadlineStr, setMinDeadlineStr] = useState("");
  const [blockTs, setBlockTs] = useState(0);

  async function syncClock(offsetMins = null) {
    if (!provider) return;
    const { timestamp } = await provider.getBlock("latest");
    setBlockTs(timestamp);
    const minTs = Math.ceil((timestamp + 60) / 60) * 60;
    setMinDeadlineStr(toInputValue(minTs));
    if (offsetMins !== null) {
      setDeadlineStr(toInputValue(Math.ceil((timestamp + offsetMins * 60) / 60) * 60));
    } else if (!deadlineStr || !(toSeconds(deadlineStr) > timestamp)) {
      setDeadlineStr(toInputValue(Math.ceil((timestamp + 7 * 86400) / 60) * 60));
    }
  }

  useEffect(() => {
    syncClock();
  }, [provider]);

  let previewGoal = ethers.parseUnits("1000", 18);
  try {
    if (goalStr && Number(goalStr) > 0) previewGoal = ethers.parseUnits(goalStr, 18);
  } catch {
    /* keep fallback preview goal */
  }

  const previewItem = {
    id: "NEW",
    status: 0,
    c: {
      creator: account || "0x0000000000000000000000000000000000000000",
      title: title.trim() || "Campus Solar Microgrid",
      description: description.trim() || "Explain what your campaign will build and how the raised CFT will be used.",
      imageUrl,
      goal: previewGoal,
      deadline: BigInt(Number.isFinite(toSeconds(deadlineStr)) ? toSeconds(deadlineStr) : blockTs + 7 * 86400),
      totalRaised: 0n,
      withdrawn: false,
    },
  };

  async function handleSubmit(e) {
    e.preventDefault();
    const cleanTitle = title.trim();
    if (!cleanTitle) return onNotify("danger", ERROR_TEXT.EmptyTitle);
    const cleanImage = imageUrl.trim();
    if (!isValidImageInput(cleanImage)) {
      return onNotify("danger", "Cover image must be a valid https://, http://, ipfs:// URL, or a finish preset.");
    }
    let goalWei;
    try {
      goalWei = ethers.parseUnits(goalStr, 18);
    } catch {
      return onNotify("danger", "Enter a valid funding goal in CFT.");
    }
    if (goalWei <= 0n) return onNotify("danger", ERROR_TEXT.ZeroGoal);

    const deadlineTs = toSeconds(deadlineStr);
    const latest = provider ? (await provider.getBlock("latest")).timestamp : blockTs;
    if (!Number.isFinite(deadlineTs) || deadlineTs <= latest) {
      return onNotify("danger", ERROR_TEXT.DeadlineInPast);
    }

    const ok = await onCreate({
      title: cleanTitle,
      description: description.trim(),
      imageUrl: cleanImage,
      goal: goalWei,
      deadline: deadlineTs,
    });
    if (ok) {
      setTitle("");
      setDescription("");
      setGoalStr("1000");
    }
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center gap-4">
        <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-[#0071E3] via-[#0EA5E9] to-[#6366F1] text-white shadow-[0_10px_24px_rgba(0,113,227,0.3)]">
          <Rocket className="h-6 w-6" />
        </span>
        <div>
          <h1 className="text-[34px] font-semibold leading-tight tracking-[-0.04em] text-[#1D1D1F] sm:text-[40px]">
            Launch Studio.
          </h1>
          <p className="text-[15px] text-[#5C5E66]">
            Configure your spatial escrow campaign and preview your 3D floating card in real time.
          </p>
        </div>
      </div>

      <div className="grid items-start gap-8 lg:grid-cols-12">
        {/* Spatial Glass Configurator Form */}
        <form onSubmit={handleSubmit} className="spatial-glass space-y-6 rounded-[32px] p-6 sm:p-8 lg:col-span-7">
          <div>
            <label htmlFor="c-title" className="mb-2 flex items-center gap-2 text-[13px] font-semibold text-[#1D1D1F]">
              <Type className="h-4 w-4 text-[#0071E3]" />
              Campaign Title
            </label>
            <input
              id="c-title"
              type="text"
              required
              disabled={busy}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Campus Solar Microgrid"
              className="apple-input w-full rounded-2xl px-4 py-3 text-[15px] placeholder:text-[#86868B]"
            />
          </div>

          <div>
            <label htmlFor="c-desc" className="mb-2 flex items-center gap-2 text-[13px] font-semibold text-[#1D1D1F]">
              <AlignLeft className="h-4 w-4 text-[#0EA5E9]" />
              Description
            </label>
            <textarea
              id="c-desc"
              rows={3}
              disabled={busy}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe what you are building and how CFT contributions will be used."
              className="apple-input w-full rounded-2xl px-4 py-3 text-[15px] placeholder:text-[#86868B]"
            />
          </div>

          {/* Spatial Finish Swatch Selector + Custom URL */}
          <div>
            <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
              <label htmlFor="c-img" className="flex items-center gap-2 text-[13px] font-semibold text-[#1D1D1F]">
                <ImageIcon className="h-4 w-4 text-[#6366F1]" />
                Spatial Cover <span className="font-normal text-[#86868B]">(preset or URL)</span>
              </label>
              <div className="flex flex-wrap gap-1.5">
                {Object.values(COVER_PRESETS).map((p) => {
                  const selected = imageUrl === p.key;
                  return (
                    <button
                      key={p.key}
                      type="button"
                      disabled={busy}
                      onClick={() => setImageUrl(p.key)}
                      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[12px] font-semibold transition ${
                        selected
                          ? "bg-[#1D1D1F] text-white shadow-sm"
                          : "bg-white/85 text-[#1D1D1F] ring-1 ring-black/[0.06] hover:bg-white"
                      }`}
                    >
                      <span
                        className="h-2.5 w-2.5 rounded-full ring-1 ring-black/10"
                        style={{ background: `linear-gradient(135deg, ${p.orb1}, ${p.orb2})` }}
                      />
                      {p.name}
                    </button>
                  );
                })}
              </div>
            </div>
            <input
              id="c-img"
              type="text"
              disabled={busy}
              value={imageUrl}
              onChange={(e) => setImageUrl(e.target.value)}
              placeholder="https://... or ipfs://..."
              className="apple-input font-mono-code w-full rounded-2xl px-4 py-2.5 text-[13px] placeholder:text-[#86868B]"
            />
            <p className="mt-1.5 text-[12px] text-[#86868B]">
              Stores only a tiny preset key or URI on-chain to keep gas costs minimal.
            </p>
          </div>

          {/* Goal & Deadline */}
          <div className="grid gap-4 sm:grid-cols-12">
            <div className="sm:col-span-5">
              <label htmlFor="c-goal" className="mb-2 flex items-center gap-2 text-[13px] font-semibold text-[#1D1D1F]">
                <Target className="h-4 w-4 text-[#22C55E]" />
                Goal (CFT)
              </label>
              <input
                id="c-goal"
                type="number"
                min="0"
                step="any"
                required
                disabled={busy}
                value={goalStr}
                onChange={(e) => setGoalStr(e.target.value)}
                className="apple-input font-mono-code w-full rounded-2xl px-4 py-3 text-[15px] font-semibold"
              />
            </div>

            <div className="sm:col-span-7">
              <label htmlFor="c-deadline" className="mb-2 flex items-center gap-2 text-[13px] font-semibold text-[#1D1D1F]">
                <CalendarClock className="h-4 w-4 text-[#0071E3]" />
                Deadline
              </label>
              <input
                id="c-deadline"
                type="datetime-local"
                min={minDeadlineStr}
                required
                disabled={busy}
                value={deadlineStr}
                onChange={(e) => setDeadlineStr(e.target.value)}
                className="apple-input w-full rounded-2xl px-4 py-3 text-[14px]"
              />
            </div>
          </div>

          {/* Blockchain Clock Pill Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-white/75 px-4 py-3 ring-1 ring-white">
            <div className="flex items-center gap-2 text-[12px] text-[#5C5E66]">
              <CalendarClock className="h-4 w-4 text-[#0071E3]" />
              <span>Chain time:</span>
              <span className="font-mono-code font-semibold text-[#1D1D1F]">{blockTs ? toDate(blockTs) : "Syncing…"}</span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {DEADLINE_PRESETS.map((p) => (
                <button
                  key={p.label}
                  type="button"
                  disabled={busy}
                  onClick={() => syncClock(p.mins)}
                  className="rounded-full bg-[#F2F4F8] px-3 py-1 text-[12px] font-semibold text-[#1D1D1F] transition hover:bg-[#0071E3] hover:text-white"
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          <motion.button
            type="submit"
            whileHover={{ y: -1 }}
            whileTap={{ scale: 0.98 }}
            disabled={busy}
            className="flex w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#0071E3] to-[#0EA5E9] px-6 py-3.5 text-[15px] font-semibold text-white shadow-[0_10px_26px_rgba(0,113,227,0.3)] transition hover:brightness-105 disabled:opacity-50"
          >
            <Rocket className="h-4 w-4" />
            Deploy Campaign On-Chain
          </motion.button>
        </form>

        {/* Live Floating Spatial Card Preview */}
        <div className="relative space-y-3 lg:sticky lg:top-24 lg:col-span-5">
          <div className="pointer-events-none absolute -inset-4 -z-10 rounded-[40px] bg-gradient-to-br from-[#38BDF8]/15 via-transparent to-[#6366F1]/15 blur-2xl" />
          <div className="flex items-center justify-between px-1">
            <span className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-[#5C5E66]">
              <Sparkles className="h-3.5 w-3.5 text-[#0071E3]" />
              Live 3D Spatial Preview
            </span>
            <span className="text-[12px] text-[#86868B]">Hover to tilt</span>
          </div>
          <CampaignCard item={previewItem} chainTime={blockTs} previewMode />
        </div>
      </div>
    </div>
  );
}
