// ChainFund frontend: all website logic in one file.
import { ethers } from "https://cdn.jsdelivr.net/npm/ethers@6.13.4/dist/ethers.min.js";
import { TOKEN_ABI, CHAINFUND_ABI } from "./abi.js";

const STATUS = ["Active", "Successful", "Failed"];
const BADGE = ["text-bg-primary", "text-bg-success", "text-bg-danger"];

// Readable text for the contracts' custom errors.
const ERROR_TEXT = {
  EmptyTitle: "The title cannot be empty.",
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
  ERC20InsufficientBalance: "You do not have enough CFT.",
  ERC20InsufficientAllowance: "ChainFund is not approved to spend enough of your CFT.",
};

let deployment;  // contract addresses written by scripts/deploy.js
let provider;    // MetaMask connection
let account;     // connected address (undefined until connected)
let token;       // ChainFundToken contract
let fund;        // ChainFund contract
let currentId;   // campaign shown on the details page

// ---------- Small helpers ----------
const $ = (id) => document.getElementById(id);
const fmt = (v) => `${Number(ethers.formatUnits(v, 18)).toLocaleString(undefined, { maximumFractionDigits: 4 })} CFT`;
const short = (addr) => `${addr.slice(0, 6)}…${addr.slice(-4)}`;
const toDate = (ts) => new Date(Number(ts) * 1000).toLocaleString();
const percent = (c) => Number((c.totalRaised * 100n) / c.goal);
const escapeHtml = (s) =>
  s.replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]);

// <input type="datetime-local"> uses local time "YYYY-MM-DDTHH:MM".
function toInputValue(ts) {
  const d = new Date(ts * 1000);
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 16);
}
const toSeconds = (value) => Math.floor(new Date(value).getTime() / 1000);

function showAlert(type, text) {
  const el = $("alert");
  el.className = `alert alert-${type}`;
  el.textContent = text;
}

function requireAccount() {
  if (account) return true;
  showAlert("warning", "Connect MetaMask first.");
  return false;
}

// ---------- Error decoding ----------
// MetaMask nests the revert data in different places, so search for it.
function findRevertData(value, depth = 0) {
  if (value == null || depth > 6) return null;
  if (typeof value === "string") return /^0x[0-9a-fA-F]{8}/.test(value) ? value : null;
  if (typeof value !== "object") return null;
  for (const key of ["data", "error", "info", "cause"]) {
    const found = findRevertData(value[key], depth + 1);
    if (found) return found;
  }
  return null;
}

function readableError(err) {
  if (err?.code === "ACTION_REJECTED" || err?.info?.error?.code === 4001) return "You rejected the request in MetaMask.";

  let name = err?.revert?.name; // ethers decodes it when it can
  const data = findRevertData(err);
  for (const contract of [fund, token]) {
    if (name || !data || !contract) break;
    try { name = contract.interface.parseError(data)?.name; } catch { /* not this contract's error */ }
  }
  if (name) return `${name}: ${ERROR_TEXT[name] ?? "the contract rejected the transaction."}`;
  return err?.shortMessage || err?.message || String(err);
}

// ---------- Pages ----------
function showPage(name) {
  document.querySelectorAll(".page").forEach((s) => s.classList.toggle("d-none", s.id !== `page-${name}`));
  if (name === "list" && fund) loadCampaigns();
  if (name === "create") prepareCreateForm();
  if (name === "wallet" && account) updateWallet();
}

// ---------- Wallet ----------
async function connect() {
  if (!window.ethereum) return showAlert("warning", "MetaMask not detected. Install MetaMask to use ChainFund.");
  if (!provider || !token) {
    return showAlert("warning", `Wrong network. Switch MetaMask to chain ID ${deployment?.chainId ?? 31337} (Hardhat: http://127.0.0.1:8545).`);
  }
  try {
    await provider.send("eth_requestAccounts", []);
    await useAccount();
    await refresh();
  } catch (err) {
    showAlert("danger", readableError(err));
  }
}

async function useAccount() {
  const signer = await provider.getSigner();
  account = await signer.getAddress();
  token = token.connect(signer); // contracts can now send transactions
  fund = fund.connect(signer);
}

async function updateWallet() {
  if (!account) return;
  const balance = await token.balanceOf(account);
  $("connect-btn").textContent = `${short(account)} · ${fmt(balance)}`;
  $("w-address").textContent = account;
  $("w-balance").textContent = fmt(balance);
}

// ---------- Reading campaigns ----------
async function loadCampaigns() {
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
  showPage("details");
  await renderDetails();
}

async function renderDetails() {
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
  $("d-raised").textContent = fmt(c.totalRaised);
  $("d-deadline").textContent = toDate(c.deadline);
  $("d-mine").textContent = account ? fmt(mine) : "-";

  // Show only the actions this user can take right now.
  $("d-connect-hint").classList.toggle("d-none", !!account);
  $("donate-form").classList.toggle("d-none", !account || status !== 0);
  $("withdraw-btn").classList.toggle("d-none", !(isCreator && status === 1 && !c.withdrawn));
  $("refund-btn").classList.toggle("d-none", !(account && status === 2 && mine > 0n));
}

// Reload everything after each transaction.
async function refresh() {
  await updateWallet();
  await loadCampaigns();
  if (!$("page-details").classList.contains("d-none")) await renderDetails();
}

// ---------- Transactions ----------
// Sends one transaction, shows its progress, decodes errors, then reloads the data.
async function sendTx(label, send) {
  document.querySelectorAll("button").forEach((b) => (b.disabled = true));
  showAlert("info", `${label}: please confirm in MetaMask…`);
  try {
    const tx = await send();
    showAlert("info", `${label}: waiting for confirmation (tx ${short(tx.hash)})…`);
    const receipt = await tx.wait();
    showAlert("success", `${label}: done.`);
    return receipt;
  } catch (err) {
    showAlert("danger", `${label} failed. ${readableError(err)}`);
    return null;
  } finally {
    document.querySelectorAll("button").forEach((b) => (b.disabled = false));
    await refresh();
  }
}

// The default and minimum deadline come from blockchain time, not Date.now(),
// because the local chain can be ahead of the computer clock after advance-time.
async function prepareCreateForm() {
  if (!fund) return;
  const { timestamp } = await provider.getBlock("latest");
  const input = $("c-deadline");
  input.min = toInputValue(timestamp + 60);
  if (!input.value || toSeconds(input.value) <= timestamp) input.value = toInputValue(timestamp + 7 * 24 * 60 * 60);
  $("chain-time").textContent = toDate(timestamp);
}

async function createCampaign(event) {
  event.preventDefault();
  if (!requireAccount()) return;

  let goal;
  try { goal = ethers.parseUnits($("c-goal").value, 18); } catch { return showAlert("danger", "Enter a valid goal in CFT."); }
  if (goal < 0n) return showAlert("danger", ERROR_TEXT.ZeroGoal);
  const deadline = toSeconds($("c-deadline").value);
  const { timestamp } = await provider.getBlock("latest");
  if (deadline <= timestamp) return showAlert("danger", ERROR_TEXT.DeadlineInPast);

  const receipt = await sendTx("Creating campaign", () =>
    fund.createCampaign($("c-title").value.trim(), $("c-description").value.trim(), goal, deadline),
  );
  if (receipt) {
    $("create-form").reset();
    showPage("list");
  }
}

// Donating = approve (only if needed) + donate.
async function donate(event) {
  event.preventDefault();
  if (!requireAccount()) return;

  let amount;
  try { amount = ethers.parseUnits($("donate-amount").value, 18); } catch { return showAlert("danger", "Enter a valid amount in CFT."); }
  if (amount < 0n) return showAlert("danger", ERROR_TEXT.ZeroAmount);

  // The contract only takes what is missing to reach the goal, so approve only that much.
  const c = await fund.getCampaign(currentId);
  const remaining = c.goal - c.totalRaised;
  const needed = amount < remaining ? amount : remaining;
  const allowance = await token.allowance(account, deployment.chainFund);
  if (needed > 0n && allowance < needed) {
    const ok = await sendTx(`Approving ${fmt(needed)}`, () => token.approve(deployment.chainFund, needed));
    if (!ok) return;
  }

  const receipt = await sendTx("Donating", () => fund.donate(currentId, amount));
  if (!receipt) return;
  $("donate-form").reset();

  // Show how much was actually accepted (it may have been capped at the goal).
  const ev = receipt.logs.map((log) => fund.interface.parseLog(log)).find((e) => e?.name === "Donated");
  if (ev) {
    const capped = ev.args.accepted < ev.args.requested ? ` (requested ${fmt(ev.args.requested)}, capped at the goal)` : "";
    showAlert("success", `Donated ${fmt(ev.args.accepted)}${capped}.`);
  }
}

async function withdraw() {
  if (requireAccount()) await sendTx("Withdrawing funds", () => fund.withdrawFunds(currentId));
}

async function refund() {
  if (requireAccount()) await sendTx("Refunding", () => fund.refund(currentId));
}

// ---------- Start ----------
async function init() {
  document.querySelectorAll("[data-page]").forEach((el) =>
    el.addEventListener("click", (e) => {
      e.preventDefault();
      showPage(el.dataset.page);
    }),
  );
  $("campaign-list").addEventListener("click", (e) => {
    const card = e.target.closest(".campaign-card");
    if (card) showDetails(Number(card.dataset.id));
  });
  $("connect-btn").addEventListener("click", connect);
  $("create-form").addEventListener("submit", createCampaign);
  $("donate-form").addEventListener("submit", donate);
  $("withdraw-btn").addEventListener("click", withdraw);
  $("refund-btn").addEventListener("click", refund);

  if (!window.ethereum) return showAlert("warning", "MetaMask not detected. Install MetaMask to use ChainFund.");
  window.ethereum.on("accountsChanged", () => location.reload());
  window.ethereum.on("chainChanged", () => location.reload());

  try {
    deployment = await (await fetch("deployment.json", { cache: "no-store" })).json();
  } catch {
    return showAlert("warning", "deployment.json not found. Run `npm run deploy:local` first.");
  }
  $("w-token").textContent = deployment.token;
  $("w-fund").textContent = deployment.chainFund;

  provider = new ethers.BrowserProvider(window.ethereum);
  const { chainId } = await provider.getNetwork();
  $("w-chain").textContent = chainId.toString();
  if (Number(chainId) !== deployment.chainId) {
    return showAlert("warning", `Wrong network. Switch MetaMask to chain ID ${deployment.chainId} (Hardhat: http://127.0.0.1:8545).`);
  }

  token = new ethers.Contract(deployment.token, TOKEN_ABI, provider);
  fund = new ethers.Contract(deployment.chainFund, CHAINFUND_ABI, provider);

  // Reconnect silently if this site was already allowed in MetaMask.
  const accounts = await provider.send("eth_accounts", []);
  if (accounts.length) await useAccount();
  await refresh();
}

init().catch((err) => showAlert("danger", readableError(err)));

