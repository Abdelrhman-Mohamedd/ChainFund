import { ethers } from "ethers";
import confetti from "canvas-confetti";

export const STATUS_META = [
  {
    label: "Active",
    badge: "bg-white/85 text-[#1D1D1F] border-white/90",
    pill: "bg-[#0071E3]/10 text-[#0071E3]",
    dot: "bg-[#0071E3]",
    bar: "bg-gradient-to-r from-[#0071E3] via-[#0EA5E9] to-[#38BDF8]",
  },
  {
    label: "Funded",
    badge: "bg-white/85 text-[#1D1D1F] border-white/90",
    pill: "bg-[#34C759]/12 text-[#168A39]",
    dot: "bg-[#34C759]",
    bar: "bg-gradient-to-r from-[#22C55E] to-[#10B981]",
  },
  {
    label: "Ended",
    badge: "bg-white/85 text-[#1D1D1F] border-white/90",
    pill: "bg-[#FF3B30]/10 text-[#D70015]",
    dot: "bg-[#FF3B30]",
    bar: "bg-gradient-to-r from-[#FF3B30] to-[#F43F5E]",
  },
];

export const ERROR_TEXT = {
  InvalidToken: "Invalid token contract address.",
  EmptyTitle: "The title cannot be empty or whitespace only.",
  ZeroGoal: "The goal must be greater than 0.",
  DeadlineInPast: "The deadline must be after the current blockchain time.",
  CampaignNotFound: "This campaign does not exist.",
  ZeroAmount: "The amount must be greater than 0.",
  CampaignEnded: "The campaign deadline has passed.",
  GoalAlreadyReached: "This campaign has already reached its goal.",
  NotCreator: "Only the campaign creator can withdraw.",
  GoalNotReached: "The goal has not been reached yet.",
  AlreadyWithdrawn: "The funds have already been withdrawn.",
  CampaignNotFailed: "Refunds are only possible for failed campaigns.",
  NothingToRefund: "You have no contribution to refund (or you already refunded).",
  ReentrancyGuardReentrantCall: "Reentrant call rejected.",
  SafeERC20FailedOperation: "The ERC-20 token transfer failed.",
  ERC20InsufficientBalance: "You do not have enough CFT.",
  ERC20InsufficientAllowance: "ChainFund is not approved to spend enough of your CFT.",
  ERC20InvalidApprover: "Invalid token approver address.",
  ERC20InvalidReceiver: "Invalid token receiver address.",
  ERC20InvalidSender: "Invalid token sender address.",
  ERC20InvalidSpender: "Invalid token spender address.",
  OwnableInvalidOwner: "Invalid token owner address.",
  OwnableUnauthorizedAccount: "Only the token owner can perform this action.",
  ZeroAddress: "Address cannot be the zero address.",
};

// Futuristic visionOS spatial-glass holographic mesh presets (~12 bytes stored on-chain).
export const COVER_PRESETS = {
  "preset:solar": {
    key: "preset:solar",
    name: "Aurora",
    tag: "CLEAN ENERGY",
    bg1: "#e6f5ff",
    bg2: "#dcfce7",
    orb1: "#0071e3",
    orb2: "#10b981",
    orb3: "#38bdf8",
  },
  "preset:robotics": {
    key: "preset:robotics",
    name: "Titanium",
    tag: "SPATIAL LAB",
    bg1: "#e8eefc",
    bg2: "#ede9fe",
    orb1: "#0071e3",
    orb2: "#6366f1",
    orb3: "#38bdf8",
  },
  "preset:education": {
    key: "preset:education",
    name: "Glacier",
    tag: "OPEN RESEARCH",
    bg1: "#e0f2fe",
    bg2: "#eef2ff",
    orb1: "#0284c7",
    orb2: "#38bdf8",
    orb3: "#818cf8",
  },
  "preset:community": {
    key: "preset:community",
    name: "Prism",
    tag: "PUBLIC GOODS",
    bg1: "#ecfdf5",
    bg2: "#e0f2fe",
    orb1: "#14b8a6",
    orb2: "#0071e3",
    orb3: "#34d399",
  },
};

function escapeSvg(str) {
  return String(str || "").replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]);
}

export function makeCoverSvg(preset = COVER_PRESETS["preset:robotics"]) {
  const p = typeof preset === "object" && preset?.orb1 ? preset : COVER_PRESETS["preset:robotics"];
  const safeTag = escapeSvg(p.tag || "CHAINFUND");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 440">
    <defs>
      <linearGradient id="base" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="${p.bg1}"/>
        <stop offset="100%" stop-color="${p.bg2}"/>
      </linearGradient>
      <radialGradient id="g1" cx="25%" cy="30%" r="55%">
        <stop offset="0%" stop-color="${p.orb1}" stop-opacity="0.68"/>
        <stop offset="100%" stop-color="${p.orb1}" stop-opacity="0"/>
      </radialGradient>
      <radialGradient id="g2" cx="78%" cy="24%" r="52%">
        <stop offset="0%" stop-color="${p.orb2}" stop-opacity="0.62"/>
        <stop offset="100%" stop-color="${p.orb2}" stop-opacity="0"/>
      </radialGradient>
      <radialGradient id="g3" cx="55%" cy="90%" r="55%">
        <stop offset="0%" stop-color="${p.orb3}" stop-opacity="0.5"/>
        <stop offset="100%" stop-color="${p.orb3}" stop-opacity="0"/>
      </radialGradient>
      <linearGradient id="glassSphere" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#ffffff" stop-opacity="0.88"/>
        <stop offset="55%" stop-color="#ffffff" stop-opacity="0.22"/>
        <stop offset="100%" stop-color="${p.orb1}" stop-opacity="0.24"/>
      </linearGradient>
      <linearGradient id="silk" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#ffffff" stop-opacity="0.58"/>
        <stop offset="100%" stop-color="#ffffff" stop-opacity="0.06"/>
      </linearGradient>
    </defs>
    <rect width="800" height="440" fill="url(#base)"/>
    <rect width="800" height="440" fill="url(#g1)"/>
    <rect width="800" height="440" fill="url(#g2)"/>
    <rect width="800" height="440" fill="url(#g3)"/>

    <!-- Futuristic spatial orbital rings -->
    <ellipse cx="560" cy="180" rx="230" ry="72" transform="rotate(-16 560 180)" fill="none" stroke="#ffffff" stroke-opacity="0.55" stroke-width="1.5"/>
    <ellipse cx="560" cy="180" rx="160" ry="50" transform="rotate(-16 560 180)" fill="none" stroke="#ffffff" stroke-opacity="0.35" stroke-width="1" stroke-dasharray="6 6"/>

    <!-- Floating Spatial Glass Orbs -->
    <circle cx="575" cy="172" r="82" fill="url(#glassSphere)" stroke="#ffffff" stroke-opacity="0.78" stroke-width="1.8"/>
    <circle cx="430" cy="112" r="24" fill="url(#glassSphere)" stroke="#ffffff" stroke-opacity="0.82" stroke-width="1.4"/>
    <circle cx="695" cy="242" r="18" fill="url(#glassSphere)" stroke="#ffffff" stroke-opacity="0.8" stroke-width="1.2"/>

    <!-- Silky Glass Horizon Waves -->
    <path d="M-40 300 C 200 205, 440 365, 840 225 L 840 460 L -40 460 Z" fill="url(#silk)"/>
    <path d="M-40 356 C 250 280, 520 398, 840 300 L 840 460 L -40 460 Z" fill="#ffffff" fill-opacity="0.32"/>

    <!-- Spatial Glass Tag Pill -->
    <rect x="34" y="366" width="152" height="32" rx="16" fill="rgba(255,255,255,0.78)" stroke="rgba(255,255,255,0.95)" stroke-width="1"/>
    <circle cx="52" cy="382" r="4" fill="${p.orb1}"/>
    <text x="64" y="386.5" fill="#1d1d1f" font-family="-apple-system,BlinkMacSystemFont,Inter,sans-serif" font-size="11" font-weight="600" letter-spacing="1.2">${safeTag}</text>
  </svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

export function resolveImageUrl(rawUrl) {
  const url = (rawUrl || "").trim();
  if (COVER_PRESETS[url]) return makeCoverSvg(COVER_PRESETS[url]);
  if (/^ipfs:\/\/[a-zA-Z0-9]+/.test(url)) return `https://ipfs.io/ipfs/${url.slice(7)}`;
  if (/^https?:\/\//i.test(url)) return url;
  return makeCoverSvg(COVER_PRESETS["preset:robotics"]);
}

export function isValidImageInput(rawUrl) {
  const url = (rawUrl || "").trim();
  if (!url) return true;
  return Boolean(COVER_PRESETS[url]) || /^https?:\/\/.+/i.test(url) || /^ipfs:\/\/[a-zA-Z0-9]+/.test(url);
}

export function fmt(v) {
  const value = BigInt(v ?? 0n);
  if (value === 0n) return "0 CFT";
  if (value > 0n && value < 10n ** 14n) return "< 0.0001 CFT";
  const [whole, frac = ""] = ethers.formatUnits(value, 18).split(".");
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  const trimmed = frac.slice(0, 4).replace(/0+$/, "");
  return `${grouped}${trimmed ? `.${trimmed}` : ""} CFT`;
}

export function shortAddr(addr) {
  if (!addr) return "";
  return `${addr.slice(0, 6)}…${addr.slice(-4)}`;
}

export function percent(raised, goal) {
  const r = BigInt(raised ?? 0n);
  const g = BigInt(goal ?? 0n);
  if (g === 0n || r === 0n) return 0;
  if (r >= g) return 100;
  const pct = Number((r * 10000n) / g) / 100;
  return Math.max(1, Math.min(99.99, pct));
}

export function toDate(ts) {
  return new Date(Number(ts) * 1000).toLocaleString();
}

export function formatCountdown(deadlineTs, nowChainTs) {
  const diff = Number(deadlineTs) - Number(nowChainTs);
  if (diff <= 0) return "Ended";
  const days = Math.floor(diff / 86400);
  const hours = Math.floor((diff % 86400) / 3600);
  const mins = Math.floor((diff % 3600) / 60);
  if (days > 0) return `${days}d ${hours}h left`;
  if (hours > 0) return `${hours}h ${mins}m left`;
  return `${Math.max(1, mins)}m left`;
}

export function toInputValue(ts) {
  const d = new Date(ts * 1000);
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function toSeconds(value) {
  return value ? Math.floor(new Date(value).getTime() / 1000) : NaN;
}

export function findRevertData(value, depth = 0) {
  if (value == null || depth > 7) return null;
  if (typeof value === "string") return /^0x[0-9a-fA-F]{8}/.test(value) ? value : null;
  if (typeof value !== "object") return null;
  for (const key of ["data", "error", "originalError", "info", "cause", "result"]) {
    const found = findRevertData(value[key], depth + 1);
    if (found) return found;
  }
  return null;
}

export function readableError(err, fund, token) {
  if (err?.code === "ACTION_REJECTED" || err?.info?.error?.code === 4001) {
    return "You rejected the request in MetaMask.";
  }
  let name = err?.revert?.name;
  const data = findRevertData(err);
  for (const contract of [fund, token]) {
    if (name || !data || !contract) break;
    try {
      name = contract.interface.parseError(data)?.name;
    } catch {
      /* try next contract */
    }
  }
  if (name) return `${name}: ${ERROR_TEXT[name] ?? "the contract rejected the transaction."}`;
  return err?.shortMessage || err?.message || String(err);
}

export async function switchToDeploymentChain(deployment) {
  const hexChainId = "0x" + deployment.chainId.toString(16);
  try {
    await window.ethereum.request({ method: "wallet_switchEthereumChain", params: [{ chainId: hexChainId }] });
  } catch (err) {
    const code = err?.code ?? err?.data?.originalError?.code;
    if ((code === 4902 || /unrecognized chain|not been added/i.test(err?.message || "")) && deployment.chainId === 31337) {
      await window.ethereum.request({
        method: "wallet_addEthereumChain",
        params: [
          {
            chainId: hexChainId,
            chainName: "Hardhat Localhost",
            rpcUrls: ["http://127.0.0.1:8545"],
            nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 },
          },
        ],
      });
    } else {
      throw err;
    }
  }
}

export function fireCelebration() {
  confetti({
    particleCount: 65,
    spread: 68,
    origin: { y: 0.62 },
    colors: ["#0071E3", "#38BDF8", "#34C759", "#6366F1", "#1D1D1F"],
  });
}
