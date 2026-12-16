// ChainFund frontend: all website logic in one file.
import { ethers } from "https://cdn.jsdelivr.net/npm/ethers@6.13.4/dist/ethers.min.js";
import { TOKEN_ABI, CHAINFUND_ABI } from "./abi.js";

const STATUS = ["Active", "Successful", "Failed"];
const BADGE = ["text-bg-primary", "text-bg-success", "text-bg-danger"];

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

let deployment;         // contract addresses written by scripts/deploy.js
let provider;           // active RPC provider (MetaMask BrowserProvider or read-only localhost fallback)
let walletProvider;     // MetaMask BrowserProvider when window.ethereum is present
let walletReady = false;// true only when MetaMask is on deployment.chainId and contracts exist
let startupIssue = "";  // specific warning to show if connect() is clicked while !walletReady
let account;            // connected address (undefined until connected)
let token;              // ChainFundToken contract
let fund;               // ChainFund contract
let currentId;          // campaign shown on the details page
let busy = false;       // locks navigation and controls while a tx (including 2-step donate) runs
let stickyAlert = false;// keeps startup setup warnings visible across page switches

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

function showAlert(type, text, sticky = false) {
  stickyAlert = sticky;
  $("alert").className = `alert alert-dismissible alert-${type}`;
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
  document.querySelectorAll(".page").forEach((s) => s.classList.toggle("d-none", s.id !== `page-${name}`));
  if (reload && name === "list" && fund) loadCampaigns();
  if (name === "create") prepareCreateForm();
  if (reload && name === "wallet" && account) updateWallet();
}

// ---------- Wallet ----------
async function connect() {
  if (busy) return;
  if (!window.ethereum) return showAlert("warning", "MetaMask not detected. Install MetaMask to use ChainFund.", true);
  if (!walletReady || !walletProvider || !token) {
    return showAlert("warning", startupIssue || `Switch MetaMask to chain ID ${deployment?.chainId ?? 31337}.`, true);
  }
  try {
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
  token = token.connect(signer); // contracts can now send transactions
  fund = fund.connect(signer);
}

async function updateWallet() {
  if (!account || !token) return;
  const balance = await token.balanceOf(account);
  $("connect-btn").textContent = `${short(account)} · ${fmt(balance)}`;
  $("w-address").textContent = account;
  $("w-balance").textContent = fmt(balance);
}

// ---------- Reading campaigns ----------
async function loadCampaigns() {
  if (!fund) return;
  const count = Number(await fund.campaignCount());
  const ids = [...Array(count).keys()].reverse(); // newest first
  const campaigns = await Promise.all(ids.map((id) => fund.getCampaign(id)));

  $("list-empty").classList.toggle("d-none", count > 0);
  $("campaign-list").innerHTML = campaigns
    .map((c, i) => {
      const status = Number(c.status);
      return `
      <div class="col-md-6 col-lg-4">
        <div class="card campaign-card h-100" data-id="${ids[i]}">
          <div class="card-body">
            <div class="d-flex justify-content-between align-items-start">
              <h5 class="card-title">${escapeHtml(c.title)}</h5>
              <span class="badge ${BADGE[status]}">${STATUS[status]}</span>
            </div>
            <p class="mb-1">Goal: ${fmt(c.goal)}</p>
            <p class="mb-2">Raised: ${fmt(c.totalRaised)}</p>
            <div class="progress"><div class="progress-bar" style="width: ${percent(c)}%"></div></div>
          </div>
        </div>
      </div>`;
    })
    .join("");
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
  const mine = account ? await fund.contributions(currentId, account) : 0n;
  const isCreator = !!account && c.creator.toLowerCase() === account.toLowerCase();

  $("d-title").textContent = c.title;
  $("d-description").textContent = c.description;
  $("d-status").className = `badge ${BADGE[status]}`;
  $("d-status").textContent = STATUS[status] + (c.withdrawn ? " · Withdrawn" : "");
  $("d-progress").style.width = `${percent(c)}%`;
  $("d-creator").textContent = c.creator + (isCreator ? " (you)" : "");
  $("d-goal").textContent = fmt(c.goal);
  $("d-raised").textContent =
    status === 2 && c.totalRaised > 0n ? `${fmt(c.totalRaised)} (collected before deadline — refundable)` : fmt(c.totalRaised);
  $("d-deadline").textContent = toDate(c.deadline);
  $("d-mine").textContent = account ? fmt(mine) : "-";

  // Show only the actions this user can take right now.
  const canAct = !!account && walletReady;
  $("d-connect-hint").classList.toggle("d-none", canAct);
  $("donate-form").classList.toggle("d-none", !canAct || status !== 0);
  $("withdraw-btn").classList.toggle("d-none", !(canAct && isCreator && status === 1 && !c.withdrawn));
  $("refund-btn").classList.toggle("d-none", !(canAct && status === 2 && mine > 0n));
}

// Reload everything after each transaction.
async function refresh() {
  await updateWallet();
  await loadCampaigns();
  if (!$("page-details").classList.contains("d-none")) await renderDetails();
}

// ---------- Transactions ----------
// Sends one transaction, shows its progress, decodes errors, then reloads the data.
async function sendTx(label, send, { manageBusy = true, refreshOnSuccess = true } = {}) {
  if (manageBusy) setBusy(true);
  showAlert("info", `${label}: please confirm in MetaMask…`);
  let receipt = null;
  try {
    const tx = await send();
    showAlert("info", `${label}: waiting for confirmation (tx ${short(tx.hash)})…`);
    receipt = await tx.wait();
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

// The default and minimum deadline come from blockchain time, not Date.now(),
// rounded up to the next full minute so minute truncation never shrinks the 60s safety margin.
async function prepareCreateForm() {
  if (!provider) return;
  const { timestamp } = await provider.getBlock("latest");
  const input = $("c-deadline");
  const minTs = Math.ceil((timestamp + 60) / 60) * 60;
  input.min = toInputValue(minTs);
  if (!input.value || !(toSeconds(input.value) > timestamp)) {
    input.value = toInputValue(Math.ceil((timestamp + 7 * 24 * 60 * 60) / 60) * 60);
  }
  $("chain-time").textContent = toDate(timestamp);
}

async function createCampaign(event) {
  event.preventDefault();
  if (busy || !requireAccount()) return;

  const title = $("c-title").value.trim();
  if (!title) return showAlert("danger", ERROR_TEXT.EmptyTitle);

  let goal;
  try { goal = ethers.parseUnits($("c-goal").value, 18); } catch { return showAlert("danger", "Enter a valid goal in CFT."); }
  if (goal <= 0n) return showAlert("danger", ERROR_TEXT.ZeroGoal);

  const deadline = toSeconds($("c-deadline").value);
  const { timestamp } = await provider.getBlock("latest");
  if (!Number.isFinite(deadline) || deadline <= timestamp) return showAlert("danger", ERROR_TEXT.DeadlineInPast);

  const receipt = await sendTx("Creating campaign", () =>
    fund.createCampaign(title, $("c-description").value.trim(), goal, deadline),
  );
  if (receipt) {
    $("create-form").reset();
    showPage("list", { reload: false }); // sendTx already refreshed the campaign list
  }
}

// Donating = pre-validate state & balance -> approve (only if needed) -> donate, locked to target id.
async function donate(event) {
  event.preventDefault();
  if (busy || !requireAccount()) return;

  const id = currentId; // capture campaign id so it cannot change between approve and donate
  let amount;
  try { amount = ethers.parseUnits($("donate-amount").value, 18); } catch { return showAlert("danger", "Enter a valid amount in CFT."); }
  if (amount <= 0n) return showAlert("danger", ERROR_TEXT.ZeroAmount);

  // Verify the campaign is still active and the user has enough CFT BEFORE sending an approve tx.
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
      const ok = await sendTx(`Approving ${fmt(needed)}`, () => token.approve(deployment.chainFund, needed), {
        manageBusy: false,
        refreshOnSuccess: false,
      });
      if (!ok) return;
    }

    const receipt = await sendTx("Donating", () => fund.donate(id, amount), { manageBusy: false });
    if (!receipt) return;
    $("donate-form").reset();

    // Show how much was actually accepted (it may have been capped at the goal).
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

// ---------- Start ----------
async function init() {
  $("alert-close").addEventListener("click", hideAlert);
  document.querySelectorAll("[data-page]").forEach((el) =>
    el.addEventListener("click", (e) => {
      e.preventDefault();
      if (busy) return;
      if (!stickyAlert) hideAlert();
      showPage(el.dataset.page);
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

  try {
    deployment = await (await fetch("deployment.json", { cache: "no-store" })).json();
  } catch {
    startupIssue = "deployment.json not found. Run `npm run deploy:local` first.";
    return showAlert("warning", startupIssue, true);
  }
  $("w-token").textContent = deployment.token;
  $("w-fund").textContent = deployment.chainFund;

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
      startupIssue = `Wrong network. Switch MetaMask to chain ID ${deployment.chainId} (Hardhat: http://127.0.0.1:8545).`;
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

  // Reconnect silently if MetaMask is on the target network and already authorized this site.
  if (walletReady) {
    const accounts = await walletProvider.send("eth_accounts", []);
    if (accounts.length) await useAccount();
  }
  await refresh();
}

init().catch((err) => showAlert("danger", readableError(err)));
