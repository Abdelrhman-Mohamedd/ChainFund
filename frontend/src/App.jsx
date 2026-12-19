import React, { useCallback, useEffect, useRef, useState } from "react";
import { ethers } from "ethers";
import { motion, AnimatePresence } from "framer-motion";
import {
  AlertTriangle,
  CheckCircle2,
  Film,
  Loader2,
  RefreshCw,
  X,
} from "lucide-react";
import { TOKEN_ABI, CHAINFUND_ABI } from "./lib/abi.js";
import {
  ERROR_TEXT,
  fmt,
  shortAddr,
  readableError,
  switchToDeploymentChain,
  fireCelebration,
} from "./lib/chain.js";
import Navbar from "./components/Navbar.jsx";
import SpatialBackdrop from "./components/SpatialBackdrop.jsx";
import ExploreView from "./components/ExploreView.jsx";
import CreateView from "./components/CreateView.jsx";
import DetailsView from "./components/DetailsView.jsx";
import WalletView from "./components/WalletView.jsx";

const PAGE_VARIANTS = {
  initial: { opacity: 0, y: 18, scale: 0.975, filter: "blur(6px)" },
  animate: {
    opacity: 1,
    y: 0,
    scale: 1,
    filter: "blur(0px)",
    transition: { duration: 0.42, ease: [0.22, 1, 0.36, 1] },
  },
  exit: {
    opacity: 0,
    y: -12,
    scale: 0.985,
    filter: "blur(4px)",
    transition: { duration: 0.2 },
  },
};

function normalizeCampaign(id, raw) {
  return {
    id,
    status: Number(raw.status),
    c: {
      creator: raw.creator,
      title: raw.title,
      description: raw.description,
      imageUrl: raw.imageUrl,
      goal: BigInt(raw.goal),
      deadline: BigInt(raw.deadline),
      totalRaised: BigInt(raw.totalRaised),
      withdrawn: Boolean(raw.withdrawn),
    },
  };
}

export default function App() {
  // Navigation
  const [page, setPage] = useState("list");
  const [selectedId, setSelectedId] = useState(null);

  // Blockchain & contract state
  const [deployment, setDeployment] = useState(null);
  const [provider, setProvider] = useState(null);
  const [token, setToken] = useState(null);
  const [fund, setFund] = useState(null);
  const [account, setAccount] = useState(null);
  const [balance, setBalance] = useState(0n);
  const [isOwner, setIsOwner] = useState(false);
  const [walletReady, setWalletReady] = useState(false);
  const [wrongNetwork, setWrongNetwork] = useState(false);
  const [chainId, setChainId] = useState(null);
  const [chainTime, setChainTime] = useState(0);
  const [campaigns, setCampaigns] = useState([]);
  const [myContributions, setMyContributions] = useState({});

  // UI feedback & transaction locking
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [videoEnabled, setVideoEnabled] = useState(true);
  const [startupIssue, setStartupIssue] = useState("");
  const [toast, setToast] = useState(null); // { type: "info"|"success"|"danger", text: string }
  const [txStep, setTxStep] = useState({ approve: "", donate: "" });

  // Refs for stable async access without stale closures
  const busyRef = useRef(false);
  const providerRef = useRef(null);
  const tokenRef = useRef(null);
  const fundRef = useRef(null);
  const accountRef = useRef(null);
  const deploymentRef = useRef(null);
  const toastTimerRef = useRef(null);

  const notify = useCallback((type, text, autoHideMs = 6000) => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToast({ type, text });
    if (type !== "info" && autoHideMs > 0) {
      toastTimerRef.current = setTimeout(() => {
        setToast((curr) => (curr && curr.text === text ? null : curr));
      }, autoHideMs);
    }
  }, []);

  const setBusyLock = useCallback((val) => {
    busyRef.current = val;
    setBusy(val);
  }, []);

  const refreshAll = useCallback(async (overrides = {}) => {
    const prov = overrides.provider ?? providerRef.current;
    const tok = overrides.token ?? tokenRef.current;
    const fnd = overrides.fund ?? fundRef.current;
    const acc = overrides.account !== undefined ? overrides.account : accountRef.current;
    if (!prov || !tok || !fnd) return;

    setRefreshing(true);
    try {
      const [block, countRaw] = await Promise.all([
        prov.getBlock("latest"),
        fnd.campaignCount(),
      ]);
      const count = Number(countRaw);
      setChainTime(block ? Number(block.timestamp) : 0);

      const ids = Array.from({ length: count }, (_, idx) => count - 1 - idx);
      const rawCampaigns = await Promise.all(ids.map((id) => fnd.getCampaign(id)));
      const loaded = ids.map((id, i) => normalizeCampaign(id, rawCampaigns[i]));
      setCampaigns(loaded);

      if (acc) {
        const [bal, ownerAddr, ...contribs] = await Promise.all([
          tok.balanceOf(acc),
          tok.owner().catch(() => null),
          ...ids.map((id) => fnd.contributions(id, acc)),
        ]);
        setBalance(BigInt(bal));
        setIsOwner(Boolean(ownerAddr && ownerAddr.toLowerCase() === acc.toLowerCase()));
        const contribMap = {};
        ids.forEach((id, i) => {
          contribMap[id] = BigInt(contribs[i]);
        });
        setMyContributions(contribMap);
      } else {
        setBalance(0n);
        setIsOwner(false);
        setMyContributions({});
      }
    } catch (err) {
      notify("danger", readableError(err, fnd, tok));
    } finally {
      setRefreshing(false);
    }
  }, [notify]);

  // Initial load: fetch deployment.json, connect MetaMask or local RPC fallback, verify bytecode
  useEffect(() => {
    let active = true;

    const handleReload = () => window.location.reload();
    if (window.ethereum) {
      window.ethereum.on("accountsChanged", handleReload);
      window.ethereum.on("chainChanged", handleReload);
    }

    async function init() {
      setLoading(true);
      try {
        const res = await fetch("/deployment.json", { cache: "no-store" });
        if (!res.ok) throw new Error("Missing frontend/deployment.json. Run `npm run deploy:local` first.");
        const dep = await res.json();
        if (!active) return;

        deploymentRef.current = dep;
        setDeployment(dep);

        let prov = null;
        let ready = false;
        let issue = "";
        let isWrongNet = false;

        if (window.ethereum) {
          const browserProv = new ethers.BrowserProvider(window.ethereum);
          const net = await browserProv.getNetwork();
          const currentChain = Number(net.chainId);
          setChainId(currentChain);

          if (currentChain === dep.chainId) {
            prov = browserProv;
            ready = true;
          } else {
            isWrongNet = true;
            issue = `MetaMask is on chain ID ${currentChain}. Switch to chain ID ${dep.chainId} (${dep.network === "localhost" ? "Hardhat Localhost: http://127.0.0.1:8545" : dep.network}) to send transactions.`;
          }
        } else {
          issue = "MetaMask was not detected in this browser. Viewing live on-chain campaigns in read-only mode.";
        }

        // Fall back to local Hardhat JSON-RPC for read-only viewing when MetaMask is missing or on another chain
        if (!prov && dep.chainId === 31337) {
          try {
            const rpcProv = new ethers.JsonRpcProvider("http://127.0.0.1:8545");
            const net = await rpcProv.getNetwork();
            prov = rpcProv;
            setChainId(Number(net.chainId));
          } catch {
            issue = "Cannot reach local Hardhat node at http://127.0.0.1:8545. Start it with `npm run node` and deploy with `npm run deploy:local`.";
          }
        }

        if (!active) return;
        setWalletReady(ready);
        setWrongNetwork(isWrongNet);
        setStartupIssue(issue);

        if (!prov) {
          setLoading(false);
          return;
        }

        // Verify deployed contract bytecode before invoking view functions (prevents BAD_DATA after node restart)
        const [tokenCode, fundCode] = await Promise.all([
          prov.getCode(dep.token),
          prov.getCode(dep.chainFund),
        ]);
        if (!active) return;

        if (tokenCode === "0x" || fundCode === "0x") {
          setStartupIssue(
            "No deployed ChainFund contracts found on this chain (the local Hardhat node may have restarted). Run `npm run deploy:local` and refresh."
          );
          setLoading(false);
          return;
        }

        let runner = prov;
        let connectedAddr = null;

        if (ready && window.ethereum) {
          const existingAccounts = await window.ethereum.request({ method: "eth_accounts" });
          if (existingAccounts && existingAccounts.length > 0) {
            const signer = await prov.getSigner();
            runner = signer;
            connectedAddr = await signer.getAddress();
          }
        }

        if (!active) return;
        const tokContract = new ethers.Contract(dep.token, TOKEN_ABI, runner);
        const fndContract = new ethers.Contract(dep.chainFund, CHAINFUND_ABI, runner);

        providerRef.current = prov;
        tokenRef.current = tokContract;
        fundRef.current = fndContract;
        accountRef.current = connectedAddr;

        setProvider(prov);
        setToken(tokContract);
        setFund(fndContract);
        setAccount(connectedAddr);

        await refreshAll({ provider: prov, token: tokContract, fund: fndContract, account: connectedAddr });
      } catch (err) {
        if (active) setStartupIssue(err?.message || String(err));
      } finally {
        if (active) setLoading(false);
      }
    }

    init();

    return () => {
      active = false;
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      if (window.ethereum) {
        window.ethereum.removeListener("accountsChanged", handleReload);
        window.ethereum.removeListener("chainChanged", handleReload);
      }
    };
  }, [refreshAll]);

  // Unified transaction helper with MetaMask prompt feedback, on-chain confirmation & custom error decoding
  const sendTx = useCallback(
    async (label, sendFn, { manageBusy = true, refreshOnSuccess = true } = {}) => {
      if (manageBusy) {
        if (busyRef.current) return { ok: false, receipt: null };
        setBusyLock(true);
      }
      try {
        notify("info", `Waiting for MetaMask: ${label}…`, 0);
        const tx = await sendFn();
        notify("info", `Confirming ${label} on-chain…`, 0);
        const receipt = await tx.wait();
        if (refreshOnSuccess) await refreshAll();
        return { ok: true, receipt };
      } catch (err) {
        notify("danger", readableError(err, fundRef.current, tokenRef.current));
        return { ok: false, receipt: null };
      } finally {
        if (manageBusy) setBusyLock(false);
      }
    },
    [notify, refreshAll, setBusyLock]
  );

  // Connect MetaMask or trigger 1-click Hardhat Localhost (31337) switch/add
  async function handleConnect() {
    if (!window.ethereum) {
      notify("danger", "MetaMask is not installed. Install MetaMask in your browser to interact with ChainFund.");
      return;
    }
    const dep = deploymentRef.current;
    if (dep && !walletReady) {
      try {
        notify("info", `Switching MetaMask to chain ID ${dep.chainId}…`, 0);
        await switchToDeploymentChain(dep);
        window.location.reload();
      } catch (err) {
        notify("danger", readableError(err, fundRef.current, tokenRef.current));
      }
      return;
    }

    if (!providerRef.current || !dep) {
      notify("danger", startupIssue || "Contracts are not loaded yet. Deploy locally and refresh.");
      return;
    }

    try {
      await window.ethereum.request({ method: "eth_requestAccounts" });
      const signer = await providerRef.current.getSigner();
      const addr = await signer.getAddress();
      const tok = new ethers.Contract(dep.token, TOKEN_ABI, signer);
      const fnd = new ethers.Contract(dep.chainFund, CHAINFUND_ABI, signer);

      tokenRef.current = tok;
      fundRef.current = fnd;
      accountRef.current = addr;

      setToken(tok);
      setFund(fnd);
      setAccount(addr);

      await refreshAll({ token: tok, fund: fnd, account: addr });
      notify("success", `Connected wallet ${shortAddr(addr)}.`);
    } catch (err) {
      notify("danger", readableError(err, fundRef.current, tokenRef.current));
    }
  }

  function requireWallet() {
    if (!accountRef.current || !walletReady) {
      notify("danger", "Connect MetaMask on the deployed network first.");
      return false;
    }
    return true;
  }

  async function handleCreate({ title, description, imageUrl, goal, deadline }) {
    if (!requireWallet()) return false;
    const { ok } = await sendTx("Create Campaign", () =>
      fundRef.current.createCampaign(title, description, imageUrl, goal, deadline)
    );
    if (ok) {
      fireCelebration();
      notify("success", `Campaign "${title}" launched on-chain!`);
      setPage("list");
    }
    return ok;
  }

  // Two-step ERC-20 donation: pre-validates state & balance before approve, caps approval to min(amount, remaining), locks UI continuously
  async function handleDonate(targetId, amountStr) {
    if (!requireWallet() || busyRef.current) return false;
    let amount;
    try {
      amount = ethers.parseUnits(amountStr, 18);
    } catch {
      notify("danger", "Enter a valid CFT amount.");
      return false;
    }
    if (amount <= 0n) {
      notify("danger", ERROR_TEXT.ZeroAmount);
      return false;
    }

    setBusyLock(true);
    setTxStep({ approve: "", donate: "" });

    try {
      const fnd = fundRef.current;
      const tok = tokenRef.current;
      const prov = providerRef.current;
      const acc = accountRef.current;
      const dep = deploymentRef.current;

      // Pre-validate campaign status, deadline & user CFT balance BEFORE spending gas on approve()
      const [fresh, latestBlock, bal] = await Promise.all([
        fnd.getCampaign(targetId),
        prov.getBlock("latest"),
        tok.balanceOf(acc),
      ]);

      const raised = BigInt(fresh.totalRaised);
      const goal = BigInt(fresh.goal);
      const deadline = BigInt(fresh.deadline);
      const status = Number(fresh.status);

      if (raised >= goal) {
        notify("danger", `GoalAlreadyReached: ${ERROR_TEXT.GoalAlreadyReached}`);
        await refreshAll();
        return false;
      }
      if (status !== 0 || BigInt(latestBlock.timestamp) >= deadline) {
        notify("danger", `CampaignEnded: ${ERROR_TEXT.CampaignEnded}`);
        await refreshAll();
        return false;
      }

      const remaining = goal - raised;
      const needed = amount < remaining ? amount : remaining;

      if (BigInt(bal) < needed) {
        notify(
          "danger",
          `ERC20InsufficientBalance: Need ${fmt(needed)} but your wallet only holds ${fmt(bal)}.`
        );
        return false;
      }

      // Step 1: Approve only the exact needed amount if current allowance is lower
      const currentAllowance = BigInt(await tok.allowance(acc, dep.chainFund));
      if (currentAllowance < needed) {
        setTxStep({ approve: "active", donate: "" });
        const approved = await sendTx(
          `Approve ${fmt(needed)}`,
          () => tok.approve(dep.chainFund, needed),
          { manageBusy: false, refreshOnSuccess: false }
        );
        if (!approved.ok) {
          setTxStep({ approve: "", donate: "" });
          return false;
        }
      }

      // Step 2: Execute donate() into ChainFund escrow
      setTxStep({ approve: "done", donate: "active" });
      const donated = await sendTx(
        "Donate CFT",
        () => fnd.donate(targetId, amount),
        { manageBusy: false, refreshOnSuccess: true }
      );
      if (!donated.ok) {
        setTxStep({ approve: "", donate: "" });
        return false;
      }

      setTxStep({ approve: "done", donate: "done" });

      // Parse Donated event to detect overshoot cap
      let msg = `Successfully contributed ${fmt(needed)}!`;
      for (const log of donated.receipt?.logs || []) {
        try {
          const parsed = fnd.interface.parseLog(log);
          if (parsed?.name === "Donated") {
            const accepted = BigInt(parsed.args.accepted);
            const requested = BigInt(parsed.args.requested);
            msg =
              accepted < requested
                ? `Contributed ${fmt(accepted)} (capped from ${fmt(requested)} — overshoot stayed in your wallet!).`
                : `Successfully contributed ${fmt(accepted)}!`;
            break;
          }
        } catch {
          /* ignore non-ChainFund logs such as ERC-20 Transfer */
        }
      }

      fireCelebration();
      notify("success", msg);
      setTimeout(() => setTxStep({ approve: "", donate: "" }), 1600);
      return true;
    } catch (err) {
      setTxStep({ approve: "", donate: "" });
      notify("danger", readableError(err, fundRef.current, tokenRef.current));
      return false;
    } finally {
      setBusyLock(false);
    }
  }

  async function handleWithdraw(id) {
    if (!requireWallet()) return;
    const { ok } = await sendTx("Withdraw Funds", () => fundRef.current.withdrawFunds(id));
    if (ok) {
      fireCelebration();
      notify("success", "Campaign funds withdrawn to creator wallet!");
    }
  }

  async function handleRefund(id) {
    if (!requireWallet()) return;
    const { ok } = await sendTx("Claim Refund", () => fundRef.current.refund(id));
    if (ok) {
      notify("success", "Your CFT contribution has been refunded.");
    }
  }

  async function handleMint(recipient, amountWei) {
    if (!requireWallet()) return false;
    const { ok } = await sendTx(`Mint ${fmt(amountWei)}`, () => tokenRef.current.mint(recipient, amountWei));
    if (ok) {
      fireCelebration();
      notify("success", `Minted ${fmt(amountWei)} to ${shortAddr(recipient)}!`);
    }
    return ok;
  }

  function handleNavigate(nextPage) {
    if (busyRef.current) return;
    setPage(nextPage);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function handleOpenDetails(id) {
    if (busyRef.current) return;
    setSelectedId(id);
    setPage("details");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  const selectedItem = campaigns.find((x) => x.id === selectedId) || null;

  return (
    <div className="relative flex min-h-screen flex-col">
      <SpatialBackdrop videoEnabled={videoEnabled} />
      <Navbar
        page={page}
        onNavigate={handleNavigate}
        account={account}
        balance={balance}
        isOwner={isOwner}
        walletReady={walletReady}
        busy={busy}
        onConnect={handleConnect}
      />

      {/* Floating Spatial Network Notice Pill */}
      <AnimatePresence>
        {startupIssue && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="mx-auto mt-3 w-full max-w-6xl px-4 sm:px-6"
          >
            <div className="spatial-chip flex flex-wrap items-center justify-between gap-3 rounded-2xl px-4 py-2.5 text-[12px] text-[#5C5E66]">
              <div className="flex items-center gap-2 font-medium">
                <span className="h-2 w-2 shrink-0 rounded-full bg-[#FF9F0A]" />
                <span>{startupIssue}</span>
              </div>
              {wrongNetwork && deployment && (
                <button
                  type="button"
                  onClick={handleConnect}
                  className="rounded-full bg-[#0071E3] px-3.5 py-1 text-[12px] font-semibold text-white transition hover:bg-[#0077ED]"
                >
                  Switch to Chain {deployment.chainId}
                </button>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Content Container */}
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 sm:py-10">
        {loading ? (
          <div className="flex flex-col items-center justify-center py-32 text-center">
            <Loader2 className="mb-3 h-7 w-7 animate-spin text-[#86868B]" />
            <div className="text-[16px] font-semibold text-[#1D1D1F]">Syncing ChainFund…</div>
          </div>
        ) : (
          <AnimatePresence mode="wait" initial={false}>
            {page === "list" && (
              <motion.div key="page-list" variants={PAGE_VARIANTS} initial="initial" animate="animate" exit="exit">
                <ExploreView
                  campaigns={campaigns}
                  deployment={deployment}
                  chainTime={chainTime}
                  onOpenDetails={handleOpenDetails}
                  onNavigate={handleNavigate}
                />
              </motion.div>
            )}

            {page === "create" && (
              <motion.div key="page-create" variants={PAGE_VARIANTS} initial="initial" animate="animate" exit="exit">
                <CreateView
                  provider={provider}
                  account={account}
                  busy={busy}
                  onCreate={handleCreate}
                  onNotify={notify}
                />
              </motion.div>
            )}

            {page === "details" && selectedItem && (
              <motion.div
                key={`page-details-${selectedItem.id}`}
                variants={PAGE_VARIANTS}
                initial="initial"
                animate="animate"
                exit="exit"
              >
                <DetailsView
                  item={selectedItem}
                  myContribution={myContributions[selectedItem.id] ?? 0n}
                  account={account}
                  walletReady={walletReady}
                  chainTime={chainTime}
                  fund={fund}
                  busy={busy}
                  txStep={txStep}
                  onBack={() => handleNavigate("list")}
                  onDonate={handleDonate}
                  onWithdraw={handleWithdraw}
                  onRefund={handleRefund}
                  onConnect={handleConnect}
                />
              </motion.div>
            )}

            {page === "wallet" && (
              <motion.div key="page-wallet" variants={PAGE_VARIANTS} initial="initial" animate="animate" exit="exit">
                <WalletView
                  account={account}
                  balance={balance}
                  chainId={chainId}
                  chainTime={chainTime}
                  deployment={deployment}
                  isOwner={isOwner}
                  campaigns={campaigns}
                  myContributions={myContributions}
                  busy={busy}
                  onMint={handleMint}
                  onOpenDetails={handleOpenDetails}
                  onNotify={notify}
                />
              </motion.div>
            )}
          </AnimatePresence>
        )}
      </main>

      {/* Floating Spatial Glass Footer */}
      <footer className="mt-auto px-4 pb-5 pt-4 sm:px-6">
        <div className="spatial-chip mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 rounded-full px-5 py-3 text-[12px] text-[#5C5E66]">
          <div className="flex flex-wrap items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-[#34C759]" />
            <span className="font-semibold text-[#1D1D1F]">ChainFund Spatial</span>
            <span>·</span>
            <span>Solidity 0.8.24 · OpenZeppelin v5</span>
          </div>
          <div className="flex items-center gap-3">
            {deployment && (
              <span className="font-mono-code hidden text-[11px] text-[#86868B] sm:inline">
                Escrow {shortAddr(deployment.chainFund)} · CFT {shortAddr(deployment.token)}
              </span>
            )}
            <button
              type="button"
              onClick={() => setVideoEnabled((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-[12px] font-semibold text-[#1D1D1F] shadow-2xs ring-1 ring-black/[0.06] transition hover:text-[#0071E3]"
              title="Toggle live video background"
            >
              <Film className={`h-3 w-3 ${videoEnabled ? "text-[#0071E3]" : "text-[#86868B]"}`} />
              Video {videoEnabled ? "On" : "Off"}
            </button>
            <button
              type="button"
              disabled={refreshing || busy}
              onClick={() => refreshAll()}
              className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-[12px] font-semibold text-[#1D1D1F] shadow-2xs ring-1 ring-black/[0.06] transition hover:text-[#0071E3] disabled:opacity-50"
            >
              <RefreshCw className={`h-3 w-3 ${refreshing ? "animate-spin text-[#0071E3]" : "text-[#0071E3]"}`} />
              Sync
            </button>
          </div>
        </div>
      </footer>

      {/* Apple Dynamic Island Morphing Notification Pill */}
      <AnimatePresence>
        {toast && (
          <motion.div
            key="floating-toast"
            initial={{ opacity: 0, y: 36, scale: 0.72 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 24, scale: 0.78 }}
            transition={{ type: "spring", stiffness: 440, damping: 28 }}
            className="fixed bottom-6 left-1/2 z-50 w-[calc(100vw-2rem)] max-w-md -translate-x-1/2"
          >
            <div className="flex items-center gap-3 rounded-full border border-white/15 bg-[#1D1D1F]/92 px-5 py-3.5 text-white shadow-[0_20px_50px_rgba(0,0,0,0.34)] backdrop-blur-2xl">
              <div className="relative flex h-6 w-6 shrink-0 items-center justify-center">
                {toast.type === "info" && (
                  <>
                    <span className="animate-pulse-ring absolute inset-0 rounded-full border border-[#38BDF8]" />
                    <Loader2 className="h-4 w-4 animate-spin text-[#5AC8FA]" />
                  </>
                )}
                {toast.type === "success" && (
                  <>
                    <span className="animate-pulse-ring absolute inset-0 rounded-full border border-[#34C759]" />
                    <CheckCircle2 className="h-4 w-4 text-[#34C759]" />
                  </>
                )}
                {toast.type === "danger" && <AlertTriangle className="h-4 w-4 text-[#FF453A]" />}
              </div>
              <div className="flex-1 text-[13px] font-medium leading-snug text-white/95">{toast.text}</div>
              {toast.type !== "info" && (
                <button
                  type="button"
                  onClick={() => setToast(null)}
                  className="rounded-full p-1 text-white/60 transition hover:bg-white/10 hover:text-white"
                  aria-label="Dismiss notification"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
