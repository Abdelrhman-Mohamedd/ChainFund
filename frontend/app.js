// ChainFund frontend: clean, readable ES module powering the Light Fintech UI.
import { ethers } from "https://cdn.jsdelivr.net/npm/ethers@6.13.4/dist/ethers.min.js";
import { TOKEN_ABI, CHAINFUND_ABI } from "./abi.js";

const STATUS = ["Active", "Successful", "Failed"];
const STATUS_CLASS = ["status-active", "status-successful", "status-failed"];
const BAR_CLASS = ["", "bar-success", "bar-failed"];
const RING_CLASS = ["", "ring-success", "ring-failed"];
const MINI_RING_CIRC = 2 * Math.PI * 19; // ~119.38 (campaign card mini ring)
const BIG_RING_CIRC = 2 * Math.PI * 48;  // ~301.59 (campaign details ring)

// Built-in lightweight cover presets (only ~12 bytes like "preset:solar" are stored on-chain).
const COVER_PRESETS = {
  "preset:solar":     { label: "Clean Energy",  c1: "#0284c7", c2: "#10b981", icon: "☀" },
  "preset:robotics":  { label: "Hardware Lab",  c1: "#1d4ed8", c2: "#0ea5e9", icon: "⚙" },
  "preset:education": { label: "Open Research", c1: "#0f766e", c2: "#2563eb", icon: "◈" },
  "preset:community": { label: "Public Goods",  c1: "#059669", c2: "#0284c7", icon: "✦" },
};

function makeCoverSvg(label, c1, c2, icon) {
  const safeLabel = escapeHtml(label || "ChainFund Campaign").slice(0, 34);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 320">
    <defs>
      <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="${c1}"/><stop offset="100%" stop-color="${c2}"/>
      </linearGradient>
    </defs>
    <rect width="640" height="320" fill="url(#g)"/>
    <circle cx="540" cy="60" r="140" fill="rgba(255,255,255,0.12)"/>
    <circle cx="90" cy="285" r="120" fill="rgba(255,255,255,0.09)"/>
    <rect x="34" y="218" width="572" height="68" rx="14" fill="rgba(15,23,42,0.24)"/>
    <text x="56" y="261" fill="#ffffff" font-family="system-ui,sans-serif" font-size="25" font-weight="700">${icon}  ${safeLabel}</text>
  </svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

// Safely resolves an on-chain imageUrl (https://, http://, ipfs://, or preset:*); blocks unsafe schemes.
function resolveImageUrl(rawUrl, fallbackTitle) {
  const url = (rawUrl || "").trim();
  if (COVER_PRESETS[url]) {
    const p = COVER_PRESETS[url];
    return makeCoverSvg(p.label, p.c1, p.c2, p.icon);
  }
  if (/^ipfs:\/\/[a-zA-Z0-9]+/.test(url)) return `https://ipfs.io/ipfs/${url.slice(7)}`;
  if (/^https?:\/\//i.test(url)) return url;
  return makeCoverSvg(fallbackTitle, "#1e3a8a", "#059669", "◆");
}

function isValidImageInput(rawUrl) {
  const url = (rawUrl || "").trim();
  if (!url) return true; // optional
  return Boolean(COVER_PRESETS[url]) || /^https?:\/\/.+/i.test(url) || /^ipfs:\/\/[a-zA-Z0-9]+/.test(url);
}

function updateImagePreview() {
  const img = $("c-image-preview");
  if (!img) return;
  const fallback = makeCoverSvg($("c-title").value.trim() || "Campaign Cover Preview", "#1e3a8a", "#059669", "◆");
  img.onerror = () => { img.onerror = null; img.src = fallback; };
  img.src = resolveImageUrl($("c-image").value, $("c-title").value.trim() || "Campaign Cover Preview");
}

// Readable text for all custom errors of ChainFund and ChainFundToken.
const ERROR_TEXT = {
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

let deployment;          // contract addresses written by scripts/deploy.js
let provider;            // active RPC provider (MetaMask BrowserProvider or read-only localhost fallback)
let walletProvider;      // MetaMask BrowserProvider when window.ethereum is present
let walletReady = false; // true only when MetaMask is on deployment.chainId and contracts exist
let startupIssue = "";   // warning shown if connect() is clicked while !walletReady
let account;             // connected address (undefined until connected)
let token;               // ChainFundToken contract
let fund;                // ChainFund contract
let currentPage = "list";// active view for navbar slider positioning
let currentId;           // campaign shown on the details page
let currentRemaining = 0n;
let allCampaigns = [];   // cached list for instant status filtering
let activeFilter = "all";// "all" | "0" | "1" | "2"
let busy = false;        // locks navigation and controls while a tx runs
let stickyAlert = false; // keeps startup setup warnings visible across page switches

// ---------- Small helpers ----------
const $ = (id) => document.getElementById(id);
const short = (addr) => `${addr.slice(0, 6)}…${addr.slice(-4)}`;
const toDate = (ts) => new Date(Number(ts) * 1000).toLocaleString();
const escapeHtml = (s) =>
  s.replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]);

// String-based 18-decimal formatter: preserves full BigInt precision and never rounds positive dust to "0 CFT".
function fmt(v) {
  const value = BigInt(v);
  if (value === 0n) return "0 CFT";
  if (value > 0n && value < 10n ** 14n) return "< 0.0001 CFT";
  const [whole, frac = ""] = ethers.formatUnits(value, 18).split(".");
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  const trimmed = frac.slice(0, 4).replace(/0+$/, "");
  return `${grouped}${trimmed ? `.${trimmed}` : ""} CFT`;
}

// Progress percentage: at least 1% once any tokens are raised, and 100% only when the goal is met.
function percent(c) {
  if (c.totalRaised === 0n) return 0;
  if (c.totalRaised >= c.goal) return 100;
  const pct = Number((c.totalRaised * 10000n) / c.goal) / 100;
  return Math.max(1, Math.min(99.99, pct));
}

// <input type="datetime-local"> uses local wall-clock time "YYYY-MM-DDTHH:MM" (DST-safe via local getters).
function toInputValue(ts) {
  const d = new Date(ts * 1000);
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
const toSeconds = (value) => (value ? Math.floor(new Date(value).getTime() / 1000) : NaN);

// ---------- Motion Helpers ----------
// 1. Glides the crisp white pill slider under the active navbar tab.
function moveNavSlider(pageName) {
  const slider = $("nav-slider");
  const target = document.querySelector(`#nav-track .nav-link[data-page="${pageName}"]`);
  if (!slider || !target) {
    if (slider) slider.style.opacity = "0";
    return;
  }
  slider.style.opacity = "1";
  slider.style.width = `${target.offsetWidth}px`;
  slider.style.transform = `translateX(${target.offsetLeft}px)`;
}

// 2. Smooth 3D perspective tilt + cursor glare on campaign cards.
function attachCardTilt(card) {
  card.addEventListener("mousemove", (e) => {
    if (busy) return;
    const r = card.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width;
    const y = (e.clientY - r.top) / r.height;
    const rotY = (x - 0.5) * 9;
    const rotX = (0.5 - y) * 9;
    card.style.setProperty("--mx", `${Math.round(x * 100)}%`);
    card.style.setProperty("--my", `${Math.round(y * 100)}%`);
    card.style.transform = `perspective(900px) rotateX(${rotX.toFixed(2)}deg) rotateY(${rotY.toFixed(2)}deg) translateY(-6px)`;
  });
  card.addEventListener("mouseleave", () => {
    card.style.transform = "";
  });
}

// 3. Smooth integer count-up for hero KPI tiles.
function animateCount(el, target) {
  const start = Number(el.textContent) || 0;
  if (start === target) return;
  const startTime = performance.now();
  const step = (now) => {
    const t = Math.min(1, (now - startTime) / 420);
    const eased = 1 - Math.pow(1 - t, 3);
    el.textContent = String(Math.round(start + (target - start) * eased));
    if (t < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

function showAlert(type, text, sticky = false) {
  stickyAlert = sticky;
  const el = $("alert");
  el.className = `alert alert-dismissible mb-4 d-flex align-items-center gap-2 alert-${type}`;
  $("alert-spinner").classList.toggle("d-none", type !== "info");
  $("alert-text").textContent = text;
}

function hideAlert() {
  stickyAlert = false;
  $("alert").classList.add("d-none");
}

function setBusy(flag) {
  busy = flag;
  document.body.classList.toggle("tx-busy", flag);
  document.querySelectorAll("main button, main input, main textarea, #connect-btn").forEach((el) => {
    el.disabled = flag;
  });
}

function setStepper(step, state) {
  const el = $(`step-${step}`);
  if (!el) return;
  el.classList.remove("active", "done");
  if (state) el.classList.add(state);
}

function requireAccount() {
  if (account && walletReady) return true;
  showAlert("warning", startupIssue || "Connect MetaMask first.");
  return false;
}

// ---------- Error decoding ----------
// MetaMask and JSON-RPC nodes nest revert hex data under varying keys (including originalError).
function findRevertData(value, depth = 0) {
  if (value == null || depth > 7) return null;
  if (typeof value === "string") return /^0x[0-9a-fA-F]{8}/.test(value) ? value : null;
  if (typeof value !== "object") return null;
  for (const key of ["data", "error", "originalError", "info", "cause", "result"]) {
    const found = findRevertData(value[key], depth + 1);
    if (found) return found;
  }
  return null;
}

function readableError(err) {
  if (err?.code === "ACTION_REJECTED" || err?.info?.error?.code === 4001) return "You rejected the request in MetaMask.";

  let name = err?.revert?.name;
  const data = findRevertData(err);
  for (const contract of [fund, token]) {
    if (name || !data || !contract) break;
    try { name = contract.interface.parseError(data)?.name; } catch { /* not this contract's error */ }
  }
  if (name) return `${name}: ${ERROR_TEXT[name] ?? "the contract rejected the transaction."}`;
  return err?.shortMessage || err?.message || String(err);
}

// ---------- Pages ----------
function showPage(name, { reload = true } = {}) {
  currentPage = name;
  document.querySelectorAll(".page").forEach((s) => s.classList.toggle("d-none", s.id !== `page-${name}`));
  const navTab = name === "details" ? "list" : name;
  document.querySelectorAll("#nav-track .nav-link").forEach((link) => {
    link.classList.toggle("active-tab", link.dataset.page === navTab);
  });
  requestAnimationFrame(() => moveNavSlider(navTab));

  if (reload && name === "list" && fund) loadCampaigns();
  if (name === "create") prepareCreateForm();
  if (reload && name === "wallet" && account) updateWallet();
}

// Ask MetaMask to switch to (or add) the target network with one click.
async function switchToDeploymentChain() {
  const hexChainId = "0x" + deployment.chainId.toString(16);
  try {
    await window.ethereum.request({ method: "wallet_switchEthereumChain", params: [{ chainId: hexChainId }] });
  } catch (err) {
    const code = err?.code ?? err?.data?.originalError?.code;
    if ((code === 4902 || /unrecognized chain|not been added/i.test(err?.message || "")) && deployment.chainId === 31337) {
      await window.ethereum.request({
        method: "wallet_addEthereumChain",
        params: [{
          chainId: hexChainId,
          chainName: "Hardhat Localhost",
          rpcUrls: ["http://127.0.0.1:8545"],
          nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 },
        }],
      });
    } else {
      throw err;
    }
  }
}

// ---------- Wallet ----------
async function connect() {
  if (busy) return;
  if (!window.ethereum) return showAlert("warning", "MetaMask not detected. Install MetaMask to use ChainFund.", true);
  if (!deployment) return showAlert("warning", startupIssue || "deployment.json not found. Run `npm run deploy:local` first.", true);
  try {
    if (!walletReady) {
      const currentChain = Number((await walletProvider.getNetwork()).chainId);
      if (currentChain !== deployment.chainId) {
        await switchToDeploymentChain();
        location.reload();
        return;
      }
      return showAlert("warning", startupIssue || "Contracts are not deployed on this node. Run `npm run deploy:local`.", true);
    }
    await walletProvider.send("eth_requestAccounts", []);
    await useAccount();
    hideAlert();
    await refresh();
  } catch (err) {
    showAlert("danger", readableError(err));
  }
}

async function useAccount() {
  const signer = await walletProvider.getSigner();
  account = await signer.getAddress();
  token = token.connect(signer);
  fund = fund.connect(signer);
}

async function updateWallet() {
  if (!account || !token) return;
  const [balance, owner] = await Promise.all([
    token.balanceOf(account),
    token.owner().catch(() => ""),
  ]);
  $("connect-btn").classList.add("connected");
  $("connect-dot").className = "live-dot";
  $("connect-label").textContent = `${short(account)} · ${fmt(balance)}`;
  $("w-address").textContent = account;
  $("w-balance").textContent = fmt(balance);
  const isOwner = walletReady && owner && account.toLowerCase() === owner.toLowerCase();
  $("admin-mint-card").classList.toggle("d-none", !isOwner);
}

// ---------- Reading & Rendering Campaigns ----------
function renderCampaignCards() {
  const filtered = activeFilter === "all"
    ? allCampaigns
    : allCampaigns.filter((item) => String(item.status) === activeFilter);

  $("list-empty").classList.toggle("d-none", filtered.length > 0);
  const grid = $("campaign-list");
  grid.innerHTML = filtered
    .map(({ id, c, status }, index) => {
      const pct = percent(c);
      const offset = (MINI_RING_CIRC * (1 - pct / 100)).toFixed(2);
      const dot = status === 0 ? `<span class="live-dot blue"></span>` : "";
      const desc = c.description ? escapeHtml(c.description) : "No description provided.";
      const coverSrc = resolveImageUrl(c.imageUrl, c.title);
      return `
      <div class="col-md-6 col-lg-4">
        <div class="card campaign-card h-100" data-id="${id}" style="--i:${index}">
          <span class="card-glare" aria-hidden="true"></span>
          <div class="card-cover-wrap">
            <img class="card-cover" src="${escapeHtml(coverSrc)}" data-fallback-title="${escapeHtml(c.title)}" alt="${escapeHtml(c.title)} cover" loading="lazy">
            <span class="status-badge card-cover-badge ${STATUS_CLASS[status]}">${dot}${STATUS[status]}</span>
          </div>
          <div class="card-body p-4 d-flex flex-column">
            <div class="d-flex justify-content-between align-items-start gap-2 mb-2">
              <h5 class="card-title mb-0">${escapeHtml(c.title)}</h5>
              <!-- Animated Mini SVG Progress Ring -->
              <div class="ring-wrap" style="width:48px; height:48px;">
                <svg class="ring-svg" width="48" height="48" viewBox="0 0 48 48">
                  <circle class="ring-track" cx="24" cy="24" r="19" stroke-width="4.5"></circle>
                  <circle class="ring-fill ${RING_CLASS[status]}" cx="24" cy="24" r="19" stroke-width="4.5"
                          data-target-offset="${offset}"
                          stroke-dasharray="${MINI_RING_CIRC.toFixed(2)}"
                          stroke-dashoffset="${MINI_RING_CIRC.toFixed(2)}"></circle>
                </svg>
                <div class="ring-label"><span class="ring-mini-pct">${Math.round(pct)}%</span></div>
              </div>
            </div>

            <p class="text-soft small mb-3 flex-grow-1">${desc.slice(0, 108)}${desc.length > 108 ? "…" : ""}</p>

            <div class="d-flex justify-content-between small mb-1">
              <span class="fw-semibold text-dark">${fmt(c.totalRaised)}</span>
              <span class="text-muted-soft">of ${fmt(c.goal)}</span>
            </div>
            <div class="progress mb-3">
              <div class="progress-bar ${BAR_CLASS[status]}" style="width: ${pct}%"></div>
            </div>

            <div class="d-flex justify-content-between align-items-center small pt-2 border-top">
              <span class="text-muted-soft">ID #${id}</span>
              <span class="fw-semibold" style="color: var(--blue);">View details <span class="card-arrow">&rarr;</span></span>
            </div>
          </div>
        </div>
      </div>`;
    })
    .join("");

  // Fallback for any unreachable external image URL
  grid.querySelectorAll(".card-cover").forEach((img) => {
    img.addEventListener("error", () => {
      img.src = makeCoverSvg(img.dataset.fallbackTitle, "#1e3a8a", "#059669", "◆");
    }, { once: true });
  });

  // Attach smooth 3D tilt and trigger SVG ring sweep animation on next paint frame
  grid.querySelectorAll(".campaign-card").forEach(attachCardTilt);
  requestAnimationFrame(() => {
    grid.querySelectorAll("[data-target-offset]").forEach((circle) => {
      circle.style.strokeDashoffset = circle.dataset.targetOffset;
    });
  });
}

async function loadCampaigns() {
  if (!fund) return;
  const count = Number(await fund.campaignCount());
  const ids = [...Array(count).keys()].reverse();
  const campaigns = await Promise.all(ids.map((id) => fund.getCampaign(id)));

  allCampaigns = campaigns.map((c, i) => ({ id: ids[i], c, status: Number(c.status) }));

  const activeCount = allCampaigns.filter((item) => item.status === 0).length;
  const totalPledged = allCampaigns.reduce((sum, item) => sum + item.c.totalRaised, 0n);
  animateCount($("stat-count"), count);
  animateCount($("stat-active"), activeCount);
  $("stat-raised").textContent = fmt(totalPledged);

  renderCampaignCards();
}

async function showDetails(id) {
  currentId = id;
  await renderDetails(); // populate DOM before revealing so previous campaign text never flashes
  showPage("details", { reload: false });
}

async function renderDetails() {
  if (!fund || currentId === undefined) return;
  const c = await fund.getCampaign(currentId);
  const status = Number(c.status);
  const pct = percent(c);
  const mine = account ? await fund.contributions(currentId, account) : 0n;
  const isCreator = !!account && c.creator.toLowerCase() === account.toLowerCase();
  currentRemaining = c.goal > c.totalRaised ? c.goal - c.totalRaised : 0n;

  const dCover = $("d-cover");
  const fallbackCover = makeCoverSvg(c.title, "#1e3a8a", "#059669", "◆");
  dCover.onerror = () => { dCover.onerror = null; dCover.src = fallbackCover; };
  dCover.src = resolveImageUrl(c.imageUrl, c.title);

  $("d-title").textContent = c.title;
  $("d-description").textContent = c.description || "No description provided.";
  $("d-status").className = `status-badge ${STATUS_CLASS[status]}`;
  $("d-status").innerHTML = `${status === 0 ? '<span class="live-dot blue"></span>' : ""}${STATUS[status]}${c.withdrawn ? " · Withdrawn" : ""}`;
  $("d-raised-big").textContent = fmt(c.totalRaised);
  $("d-goal-big").textContent = fmt(c.goal);
  $("d-pct").textContent = `${Math.round(pct)}%`;

  // Animate large circular SVG progress ring smoothly from empty on open
  const ring = $("d-ring");
  ring.setAttribute("class", `ring-fill ${RING_CLASS[status]}`);
  ring.style.strokeDashoffset = BIG_RING_CIRC.toFixed(2);
  requestAnimationFrame(() => {
    ring.style.strokeDashoffset = (BIG_RING_CIRC * (1 - pct / 100)).toFixed(2);
  });

  $("d-progress").className = `progress-bar ${BAR_CLASS[status]}`;
  $("d-progress").style.width = `${pct}%`;

  $("d-creator").textContent = c.creator + (isCreator ? " (you)" : "");
  $("d-goal").textContent = fmt(c.goal);
  $("d-raised").textContent =
    status === 2 && c.totalRaised > 0n ? `${fmt(c.totalRaised)} (collected before deadline — refundable)` : fmt(c.totalRaised);
  $("d-deadline").textContent = toDate(c.deadline);
  $("d-mine").textContent = account ? fmt(mine) : "-";
  $("d-remaining").textContent = currentRemaining > 0n ? `${fmt(currentRemaining)} left` : "Goal filled";

  setStepper("approve", "");
  setStepper("donate", "");

  const canAct = !!account && walletReady;
  const showDonate = canAct && status === 0;
  const showWithdraw = canAct && isCreator && status === 1 && !c.withdrawn;
  const showRefund = canAct && status === 2 && mine > 0n;

  $("d-connect-hint").classList.toggle("d-none", canAct);
  $("donate-form").classList.toggle("d-none", !showDonate);
  $("withdraw-btn").classList.toggle("d-none", !showWithdraw);
  $("refund-btn").classList.toggle("d-none", !showRefund);

  const note = $("d-settled-note");
  if (canAct && !showDonate && !showWithdraw && !showRefund) {
    note.classList.remove("d-none");
    if (status === 1 && c.withdrawn) note.textContent = "This campaign succeeded and the creator has withdrawn the funds.";
    else if (status === 1) note.textContent = "Goal reached! Only the campaign creator can withdraw the funds.";
    else note.textContent = "This campaign expired below its goal. You have no unrefunded contribution here.";
  } else {
    note.classList.add("d-none");
  }
}

async function refresh() {
  await updateWallet();
  await loadCampaigns();
  if (!$("page-details").classList.contains("d-none")) await renderDetails();
}

// ---------- Transactions ----------
async function sendTx(label, send, { manageBusy = true, refreshOnSuccess = true } = {}) {
  if (manageBusy) setBusy(true);
  showAlert("info", `${label}: please confirm in MetaMask…`);
  try {
    const tx = await send();
    showAlert("info", `${label}: waiting for confirmation (tx ${short(tx.hash)})…`);
    const receipt = await tx.wait();
    showAlert("success", `${label}: done.`);
    if (refreshOnSuccess) await refresh();
    return receipt;
  } catch (err) {
    showAlert("danger", `${label} failed. ${readableError(err)}`);
    await refresh();
    return null;
  } finally {
    if (manageBusy) setBusy(false);
  }
}

// Default and minimum deadline come from blockchain time, rounded up to the next full minute.
async function prepareCreateForm(offsetMinutes) {
  if (!provider) return;
  const { timestamp } = await provider.getBlock("latest");
  const input = $("c-deadline");
  const minTs = Math.ceil((timestamp + 60) / 60) * 60;
  input.min = toInputValue(minTs);
  if (offsetMinutes !== undefined) {
    input.value = toInputValue(Math.ceil((timestamp + offsetMinutes * 60) / 60) * 60);
  } else if (!input.value || !(toSeconds(input.value) > timestamp)) {
    input.value = toInputValue(Math.ceil((timestamp + 7 * 24 * 60 * 60) / 60) * 60);
  }
  $("chain-time").textContent = toDate(timestamp);
  updateImagePreview();
}

async function createCampaign(event) {
  event.preventDefault();
  if (busy || !requireAccount()) return;

  const title = $("c-title").value.trim();
  if (!title) return showAlert("danger", ERROR_TEXT.EmptyTitle);

  const imageUrl = $("c-image").value.trim();
  if (!isValidImageInput(imageUrl)) {
    return showAlert("danger", "Cover image must be a valid https://, http://, ipfs:// URL, or a built-in preset.");
  }

  let goal;
  try { goal = ethers.parseUnits($("c-goal").value, 18); } catch { return showAlert("danger", "Enter a valid goal in CFT."); }
  if (goal <= 0n) return showAlert("danger", ERROR_TEXT.ZeroGoal);

  const deadline = toSeconds($("c-deadline").value);
  const { timestamp } = await provider.getBlock("latest");
  if (!Number.isFinite(deadline) || deadline <= timestamp) return showAlert("danger", ERROR_TEXT.DeadlineInPast);

  const receipt = await sendTx("Creating campaign", () =>
    fund.createCampaign(title, $("c-description").value.trim(), imageUrl, goal, deadline),
  );
  if (receipt) {
    $("create-form").reset();
    updateImagePreview();
    showPage("list", { reload: false });
  }
}

// Donating = pre-validate state & balance -> approve (only if needed) -> donate, locked to target id.
async function donate(event) {
  event.preventDefault();
  if (busy || !requireAccount()) return;

  const id = currentId;
  let amount;
  try { amount = ethers.parseUnits($("donate-amount").value, 18); } catch { return showAlert("danger", "Enter a valid amount in CFT."); }
  if (amount <= 0n) return showAlert("danger", ERROR_TEXT.ZeroAmount);

  const [c, block, balance, allowance] = await Promise.all([
    fund.getCampaign(id),
    provider.getBlock("latest"),
    token.balanceOf(account),
    token.allowance(account, deployment.chainFund),
  ]);
  if (c.totalRaised >= c.goal) {
    await refresh();
    return showAlert("danger", ERROR_TEXT.GoalAlreadyReached);
  }
  if (Number(c.status) !== 0 || BigInt(block.timestamp) >= c.deadline) {
    await refresh();
    return showAlert("danger", ERROR_TEXT.CampaignEnded);
  }

  const remaining = c.goal - c.totalRaised;
  const needed = amount < remaining ? amount : remaining;
  if (balance < needed) return showAlert("danger", ERROR_TEXT.ERC20InsufficientBalance);

  setBusy(true);
  try {
    if (allowance < needed) {
      setStepper("approve", "active");
      const ok = await sendTx(`Approving ${fmt(needed)}`, () => token.approve(deployment.chainFund, needed), {
        manageBusy: false,
        refreshOnSuccess: false,
      });
      if (!ok) return;
    }
    setStepper("approve", "done");
    setStepper("donate", "active");

    const receipt = await sendTx("Donating", () => fund.donate(id, amount), { manageBusy: false });
    if (!receipt) return;
    setStepper("donate", "done");
    $("donate-form").reset();

    const ev = receipt.logs.map((log) => fund.interface.parseLog(log)).find((e) => e?.name === "Donated");
    if (ev) {
      const capped = ev.args.accepted < ev.args.requested ? ` (requested ${fmt(ev.args.requested)}, capped at the goal)` : "";
      showAlert("success", `Donated ${fmt(ev.args.accepted)}${capped}.`);
    }
  } finally {
    setBusy(false);
  }
}

async function withdraw() {
  if (busy || !requireAccount()) return;
  const id = currentId;
  await sendTx("Withdrawing funds", () => fund.withdrawFunds(id));
}

async function refund() {
  if (busy || !requireAccount()) return;
  const id = currentId;
  await sendTx("Refunding", () => fund.refund(id));
}

async function mintTokens(event) {
  event.preventDefault();
  if (busy || !requireAccount()) return;

  const to = $("mint-to").value.trim();
  if (!ethers.isAddress(to)) return showAlert("danger", "Enter a valid recipient address.");

  let amount;
  try { amount = ethers.parseUnits($("mint-amount").value, 18); } catch { return showAlert("danger", "Enter a valid amount in CFT."); }
  if (amount <= 0n) return showAlert("danger", ERROR_TEXT.ZeroAmount);

  const receipt = await sendTx(`Minting ${fmt(amount)} to ${short(to)}`, () => token.mint(to, amount));
  if (receipt) $("mint-to").value = "";
}

// ---------- Start ----------
async function init() {
  // Position sliding navbar indicator on initial load and resize
  requestAnimationFrame(() => moveNavSlider("list"));
  window.addEventListener("resize", () => moveNavSlider(currentPage === "details" ? "list" : currentPage));

  $("alert-close").addEventListener("click", hideAlert);

  document.querySelectorAll("[data-page]").forEach((el) =>
    el.addEventListener("click", (e) => {
      e.preventDefault();
      if (busy) return;
      if (!stickyAlert) hideAlert();
      showPage(el.dataset.page);
    }),
  );

  $("filter-bar").addEventListener("click", (e) => {
    const pill = e.target.closest(".filter-pill");
    if (!pill || busy) return;
    activeFilter = pill.dataset.filter;
    $("filter-bar").querySelectorAll(".filter-pill").forEach((b) => b.classList.toggle("active", b === pill));
    renderCampaignCards();
  });

  document.querySelectorAll("[data-offset-min]").forEach((btn) =>
    btn.addEventListener("click", () => prepareCreateForm(Number(btn.dataset.offsetMin))),
  );

  // Live cover image preview & preset buttons on Create page
  $("c-image").addEventListener("input", updateImagePreview);
  $("c-title").addEventListener("input", updateImagePreview);
  document.querySelectorAll("[data-image-preset]").forEach((btn) =>
    btn.addEventListener("click", () => {
      $("c-image").value = btn.dataset.imagePreset;
      updateImagePreview();
    }),
  );
  updateImagePreview();

  document.querySelectorAll("[data-donate-preset]").forEach((btn) =>
    btn.addEventListener("click", () => {
      const current = Number($("donate-amount").value || 0);
      $("donate-amount").value = String(current + Number(btn.dataset.donatePreset));
    }),
  );
  $("fill-goal-btn").addEventListener("click", () => {
    if (currentRemaining > 0n) $("donate-amount").value = ethers.formatUnits(currentRemaining, 18).replace(/\.0$/, "");
  });

  document.querySelectorAll("[data-copy]").forEach((btn) =>
    btn.addEventListener("click", async () => {
      const text = $(btn.dataset.copy)?.textContent?.trim();
      if (!text || text === "-" || text === "Not connected") return;
      await navigator.clipboard.writeText(text);
      const prev = btn.textContent;
      btn.textContent = "Copied!";
      setTimeout(() => (btn.textContent = prev), 1400);
    }),
  );

  $("campaign-list").addEventListener("click", (e) => {
    if (busy) return;
    const card = e.target.closest(".campaign-card");
    if (card) {
      if (!stickyAlert) hideAlert();
      showDetails(Number(card.dataset.id));
    }
  });

  $("connect-btn").addEventListener("click", connect);
  $("create-form").addEventListener("submit", createCampaign);
  $("donate-form").addEventListener("submit", donate);
  $("withdraw-btn").addEventListener("click", withdraw);
  $("refund-btn").addEventListener("click", refund);
  $("mint-form").addEventListener("submit", mintTokens);

  try {
    deployment = await (await fetch("deployment.json", { cache: "no-store" })).json();
  } catch {
    startupIssue = "deployment.json not found. Run `npm run deploy:local` first.";
    return showAlert("warning", startupIssue, true);
  }
  $("w-token").textContent = deployment.token;
  $("w-fund").textContent = deployment.chainFund;
  $("net-chip").textContent = `${deployment.network === "localhost" ? "Hardhat Local" : deployment.network} · Chain ${deployment.chainId} · CFT`;

  if (window.ethereum) {
    window.ethereum.on("accountsChanged", () => location.reload());
    window.ethereum.on("chainChanged", () => location.reload());
    walletProvider = new ethers.BrowserProvider(window.ethereum);
    const { chainId } = await walletProvider.getNetwork();
    $("w-chain").textContent = chainId.toString();

    if (Number(chainId) === deployment.chainId) {
      provider = walletProvider;
      walletReady = true;
    } else {
      startupIssue = `Wrong network. Click Connect MetaMask to switch to chain ID ${deployment.chainId} (Hardhat: http://127.0.0.1:8545).`;
      showAlert("warning", startupIssue, true);
    }
  } else {
    startupIssue = "MetaMask not detected. Install MetaMask to send transactions.";
    showAlert("warning", startupIssue, true);
  }

  // Fallback to read-only local Hardhat RPC so campaigns can still be browsed without MetaMask on chain 31337.
  if (!provider && deployment.chainId === 31337) {
    try {
      const localRpc = new ethers.JsonRpcProvider("http://127.0.0.1:8545");
      const { chainId } = await localRpc.getNetwork();
      if (Number(chainId) === deployment.chainId) provider = localRpc;
    } catch { /* local node unreachable; keep startup warning */ }
  }
  if (!provider) return;

  // Verify the contracts in deployment.json actually exist on the active blockchain node.
  const [tokenCode, fundCode] = await Promise.all([
    provider.getCode(deployment.token),
    provider.getCode(deployment.chainFund),
  ]);
  if (tokenCode === "0x" || fundCode === "0x") {
    walletReady = false;
    startupIssue = "Contracts are not deployed on this blockchain node. Run `npm run deploy:local` first.";
    return showAlert("warning", startupIssue, true);
  }

  token = new ethers.Contract(deployment.token, TOKEN_ABI, provider);
  fund = new ethers.Contract(deployment.chainFund, CHAINFUND_ABI, provider);

  if (walletReady) {
    const accounts = await walletProvider.send("eth_accounts", []);
    if (accounts.length) await useAccount();
  }
  await refresh();
}

init().catch((err) => showAlert("danger", readableError(err)));
