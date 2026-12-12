# ChainFund — ERC-20 Crowdfunding dApp

ChainFund is a university course project demonstrating how a custom **ERC-20 token (`CFT`)** powers a crowdfunding application on Ethereum. Users create campaigns with a funding goal and deadline, contribute `CFT` tokens using the standard ERC-20 `approve` + `transferFrom` flow, withdraw funds as the creator once the goal is reached, or claim refunds if the deadline passes without reaching the goal.

> **Disclaimer:** Educational course demonstration only. Uses test accounts and test tokens with no real monetary value.

---

## Tech Stack

- **Smart Contracts:** Solidity `0.8.24`, OpenZeppelin Contracts v5 (`ERC20`, `Ownable`, `ReentrancyGuard`, `SafeERC20`)
- **Development & Testing:** Hardhat 2 (`@nomicfoundation/hardhat-toolbox`), Chai, `solidity-coverage`
- **Frontend:** Plain HTML, CSS, JavaScript (ES Modules), Bootstrap 5 (CDN), and `ethers.js` v6 (CDN) — no frameworks or build step
- **Wallet & Network:** MetaMask connected to a local Hardhat node (`http://127.0.0.1:8545`, Chain ID `31337`), with optional Sepolia support

---

## Project Structure

```text
ChainFund/
├── contracts/
│   ├── ChainFundToken.sol               # ERC-20 token (CFT) with owner-only test minting
│   └── ChainFund.sol                    # Crowdfunding campaigns, capped donations, withdrawals, refunds
├── scripts/
│   ├── deploy.js                        # Deploys contracts, mints 5,000 CFT to test accounts, writes frontend/deployment.json
│   └── advance-time.js                  # Fast-forwards local Hardhat chain time for deadline/refund demos
├── test/
│   └── ChainFund.test.js                # 27 unit tests (valid, invalid, and exact-deadline boundary cases)
├── frontend/
│   ├── index.html                       # Single-page Bootstrap 5 UI (Campaigns, Create, Details, Wallet)
│   ├── app.js                           # MetaMask connection, contract reads/writes, custom error decoding
│   ├── abi.js                           # Human-readable contract ABIs
│   └── style.css                        # Minimal custom CSS
├── ChainFund_Project_Brief_Rewritten.md # Course project specification
├── hardhat.config.js                    # Hardhat 2 configuration
└── package.json                         # Dependencies and npm scripts
```

---

## Core Rules & Security

- **0-indexed campaign IDs:** Campaign IDs start at `0` (`0, 1, 2, ...`).
- **Donation window:** Donations are accepted only while `block.timestamp < deadline` and `totalRaised < goal`. Anyone with approved `CFT` may donate, including the campaign creator.
- **Overshoot capping:** If a donation exceeds the remaining amount needed to reach the goal, only `goal - totalRaised` is transferred from the donor; the excess stays in the donor's wallet. Once the goal is reached, further donations revert with `GoalAlreadyReached`.
- **Campaign status:** `Successful` as soon as `totalRaised >= goal`; `Failed` once `block.timestamp >= deadline` with `totalRaised < goal`; `Active` otherwise.
- **Withdrawal:** Only the campaign creator can call `withdrawFunds`, only when `Successful`, and only once.
- **Refunds:** Contributors can call `refund` only when `Failed`, only for their own recorded contribution, and only once (calling `refund` with no contribution or after already refunding reverts with `NothingToRefund`).
- **Security:** `ReentrancyGuard` (`nonReentrant`), `SafeERC20`, Checks-Effects-Interactions ordering, per-contributor accounting, and gas-efficient custom errors. Works with standard ERC-20 tokens (fee-on-transfer and rebasing tokens are out of scope).

---

## Setup, Compile & Test

Prerequisite: **Node.js 18+** (and **Python 3** or `npx serve` to host the static frontend).

```bash
# 1. Install dependencies
npm install

# 2. Compile smart contracts
npm run compile

# 3. Run all 27 automated tests
npm test

# 4. Run Solidity test coverage
npm run coverage
```

---

## Running the Local Application & Live Demo

### 1. Start the local blockchain (Terminal 1)

```bash
npm run node
```
Leave this terminal running. Hardhat starts a local node at `http://127.0.0.1:8545` (Chain ID `31337`) and prints 20 test accounts and private keys.

### 2. Deploy contracts & mint test tokens (Terminal 2)

```bash
npm run deploy:local
```
This deploys `ChainFundToken` and `ChainFund`, mints **5,000 CFT** each to Hardhat accounts `#0` (Admin), `#1` (Alice), `#2` (Bob), and `#3` (Charlie), and generates `frontend/deployment.json`.

### 3. Start the frontend web server (Terminal 3)

```bash
npm run frontend
```
Open `http://localhost:8000` in a browser with MetaMask installed. *(MetaMask requires `http://localhost`, not opening `index.html` via `file://`.)*

### 4. Configure MetaMask

1. Add a custom network in MetaMask:
   - **RPC URL:** `http://127.0.0.1:8545`
   - **Chain ID:** `31337`
   - **Currency Symbol:** `ETH`
2. Import Hardhat accounts `#1` (Alice), `#2` (Bob), and `#3` (Charlie) using the private keys printed in Terminal 1.
3. **Important after restarting `npm run node`:** Go to **MetaMask → Settings → Advanced → Clear activity tab data** so cached transaction nonces from an earlier local chain run do not cause a nonce error.

### 5. Demo Walkthrough

- **Flow A — Successful Campaign, Overshoot Cap & Creator Withdrawal:**
  1. Connect as **Alice** (`5,000 CFT`), click **Create**, and create Campaign `0` with a goal of `1000` CFT.
  2. Switch to **Bob** (`5,000 CFT`), open Campaign `0`, and contribute `900` CFT (`Bob` now has `4,100 CFT`).
  3. Switch to **Charlie** (`5,000 CFT`), enter `500` CFT, and click **Contribute**. The frontend approves only `100` CFT, the contract pulls only `100` CFT (`Charlie` keeps `4,900 CFT`), and the campaign becomes **Successful**.
  4. Switch back to **Alice** and click **Withdraw funds**. Alice receives the `1,000` CFT raised, bringing her balance from `5,000 CFT` to **`6,000 CFT`**.

- **Flow B — Failed Campaign & Contributor Refund:**
  1. As **Alice**, create Campaign `1` with a goal of `1000` CFT (the form automatically sets the minimum/default deadline from the current blockchain timestamp).
  2. Switch to **Bob** (`4,100 CFT`) and contribute `300` CFT (`Bob` now has `3,800 CFT`).
  3. In Terminal 2, advance the local blockchain clock past the 7-day deadline:
     ```bash
     DAYS=8 npm run advance
     ```
  4. Click **Campaigns** in the navbar — Campaign `1` now shows **Failed**. Open it as **Bob** and click **Refund my contribution** to recover the `300` CFT (`Bob` returns to `4,100 CFT`).

---

## Optional: Deploying to Sepolia

```bash
SEPOLIA_RPC_URL="https://..." PRIVATE_KEY="0x..." npx hardhat run scripts/deploy.js --network sepolia
```

