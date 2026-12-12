# ChainFund — Simple ERC-20 Crowdfunding Project

## 1. Project idea

**ChainFund** is a simple university project that demonstrates how an ERC-20 token can be used in a crowdfunding application.

Users can create campaigns with a funding goal and a deadline. Other users can contribute to campaigns using the project's ERC-20 token.

This is only a course demonstration. Use test accounts and test tokens; no real money is involved.

## 2. How the project works

The application has three basic actions:

1. **Create a campaign:** A user enters a campaign title, description, funding goal, and deadline.
2. **Contribute:** Other users choose a campaign and contribute some of the project's ERC-20 tokens.
3. **Finish the campaign:**
   - If the campaign reaches its goal before the deadline, the creator can withdraw the contributed tokens.
   - If the deadline passes without reaching the goal, contributors can get their tokens back.

The smart contract controls these rules.

### Campaign rules

- **Donation window:** Donations are accepted only while `block.timestamp < deadline` and the goal has not been reached.
- **Overshoot is capped:** If a donation would push the total above the goal, the contract accepts only the amount needed to reach the goal. Only that amount is transferred from the donor; the rest stays in the donor's wallet.
- **Donations blocked after goal:** Once the total reaches the goal, further donations are rejected.
- **Successful campaign:** Total confirmed donations are greater than or equal to the goal. The campaign is successful as soon as the goal is reached.
- **Failed campaign:** Total confirmed donations are below the goal at the exact deadline timestamp (`block.timestamp >= deadline`).
- **Refunds:** Allowed only for failed campaigns, only for the caller's own contribution, and only once. Because claiming a refund resets `contributions[campaignId][caller]` to zero, `refund()` reverts with `NothingToRefund` both when the user never contributed and when they already refunded.
- **Withdrawal:** Allowed only for the campaign creator, only when the goal is reached, and only once.
- **Creator donations:** A creator may donate to their own campaign.

## 3. Why ERC-20 is used

The project includes its own ERC-20 token, for example:

- Token name: ChainFund Token
- Token symbol: CFT

Contributors use CFT tokens when donating to campaigns. This makes the ERC-20 token an important part of the application, rather than simply deploying a token without using it.

For the demonstration, the administrator mints test tokens to the team members' wallets.

### Why ERC-20 instead of ETH?

- **Course requirement:** Integrates the assigned ERC-20 standard directly into the core crowdfunding lifecycle (donations, withdrawals, and refunds).
- **Standard token workflow:** Demonstrates the real-world ERC-20 `approve` + `transferFrom` pattern rather than plain native-currency transfers.
- **Standard ERC-20 compatibility:** `ChainFund` interacts through `IERC20`, so the same logic works with standard ERC-20 tokens (such as standard stablecoins that avoid ETH price volatility). Fee-on-transfer and rebasing tokens are not supported because `donate()` credits the accepted amount directly rather than measuring balance changes.

## 4. Main users and access control

- **Campaign creator:** Creates a campaign and is the only user who can withdraw its funds, and only if the campaign succeeds.
- **Contributor:** Donates tokens and can receive a refund of their own contribution if the campaign fails.
- **Administrator (token owner):** Deploys the contracts and is the only account allowed to mint test tokens.

| Function | Who can call it | Validation |
|---|---|---|
| `mint()` | Token owner only (`Ownable`, `onlyOwner`) | Non-zero address, non-zero amount |
| `createCampaign()` | Any user | Non-empty title, goal > 0, deadline in the future |
| `donate()` | Any user with approved CFT (including the creator) | Amount > 0, before deadline, goal not yet reached |
| `withdrawFunds()` | Campaign creator only | Goal reached, not already withdrawn |
| `refund()` | A contributor to that campaign | Campaign failed, caller has a contribution, not already refunded |

## 5. Smart contracts

The project uses two Solidity smart contracts, built on OpenZeppelin.

### `ChainFundToken.sol`

This contract creates the project's ERC-20 token and inherits OpenZeppelin `ERC20` and `Ownable`.

It supports the normal ERC-20 functions:

- `transfer`
- `approve`
- `transferFrom`
- `balanceOf`

It also includes a restricted `mint` function (`onlyOwner`) so the administrator can give test tokens to the team members.

### `ChainFund.sol`

This contract manages the campaigns.

It stores basic campaign information:

- Campaign ID (0-indexed: starts at `0` and increments via `campaignCount++`)
- Campaign creator
- Title and description
- Funding goal
- Deadline
- Total amount contributed
- `withdrawn` flag (prevents withdrawing twice)

It also keeps a per-contributor mapping, `contributions[campaignId][contributor]`, which the refund logic depends on.

Main functions:

- `createCampaign()` — creates a campaign.
- `donate()` — allows a user to contribute ERC-20 tokens (capped at the remaining amount to the goal).
- `withdrawFunds()` — allows the creator to withdraw tokens if the goal is reached.
- `refund()` — allows a contributor to get their tokens back if the campaign fails.
- `getCampaign()` — returns campaign information, including its status (Active, Successful, or Failed).

### Security measures

- **ReentrancyGuard:** `donate`, `withdrawFunds`, and `refund` are protected with `nonReentrant`.
- **SafeERC20:** All token transfers use OpenZeppelin `SafeERC20`.
- **Checks-effects-interactions:** In `withdrawFunds` the `withdrawn` flag is set before the token transfer; in `refund` the caller's contribution is set to zero before the token transfer; in `donate` state is updated before `transferFrom`.
- **Per-contributor accounting:** Each contributor's amount is tracked in a mapping, so a refund can never exceed what that user contributed.
- **Withdrawn flag:** Blocks double withdrawal.
- **Custom errors:** Clear, gas-efficient revert reasons (for example `NotCreator`, `GoalAlreadyReached`, `CampaignEnded`).

The contract must prevent users from donating after the deadline or after the goal is reached, withdrawing before a campaign succeeds, withdrawing twice, or claiming the same refund more than once.

## 6. How a contribution works

A contributor first gives the crowdfunding contract permission to use a certain amount of their CFT tokens. This is done using the ERC-20 `approve` function.

Then the contributor calls `donate()`. The crowdfunding contract uses `transferFrom()` to move the tokens from the contributor's wallet into the crowdfunding contract. If the donation would exceed the goal, only the amount needed to reach the goal is transferred.

In simple terms:

1. The user approves the token amount.
2. The user donates to a campaign.
3. The contract receives the (possibly capped) tokens and updates the campaign's total and the user's contribution.

## 7. Frontend

Create a simple website that allows users to interact with the smart contracts.

Suggested pages:

### Campaign list
- Display all campaigns.
- Show each campaign's title, goal, amount collected, and status.

### Create campaign
- A form to enter the campaign title, description, goal, and deadline.

### Campaign details
- Display the campaign information.
- Allow users to contribute tokens.
- Show the withdraw option to the creator when the campaign succeeds.
- Show the refund option to contributors when the campaign fails.

### Wallet and token information
- Show the connected wallet address.
- Show the user's CFT token balance.

A wallet such as MetaMask can be used to connect test accounts to the website and approve transactions. This is simply how the website interacts with the blockchain during the demonstration.

## 8. Suggested tools

These are suggested tools, not additional course requirements.

| Part | Suggested tool |
|---|---|
| Smart contracts | Solidity (0.8.24) |
| ERC-20 token | OpenZeppelin v5 (`ERC20`, `Ownable`, `ReentrancyGuard`, `SafeERC20`) |
| Contract development and testing | Hardhat 2 |
| Frontend | HTML, CSS, JavaScript, Bootstrap |
| Connect website to contracts | ethers.js (CDN) |
| Test wallet | MetaMask |
| Blockchain network | Local Hardhat network (primary); Sepolia testnet (optional) |

Hardhat 2 (CommonJS with `@nomicfoundation/hardhat-toolbox`) is used for compiling, testing, coverage, and local deployment. The team can use equivalent tools if preferred.

### Network choice

- **Primary (demo): local Hardhat network.** Run `npx hardhat node`, deploy to `localhost`, and connect MetaMask to `http://127.0.0.1:8545` (chain ID 31337). It is fast, free, needs no faucet, and does not depend on internet connectivity, so it is the safest option for a live demo.
- **Optional: Sepolia testnet.** Deploy as an extra step to show a public test network. Faucet limits and block delays can interrupt a live demo, so deploy and test in advance and keep the local network as the fallback.

## 9. Testing

Test that the main features work correctly.

### Testing the deadline

The deadline is tested with Hardhat 2's time-manipulation helpers from `@nomicfoundation/hardhat-toolbox/network-helpers` (`@nomicfoundation/hardhat-network-helpers`). Because `time.increaseTo(deadline)` mines a block at `deadline` (making the next transaction execute at `deadline + 1`), exact-boundary transaction tests use `time.setNextBlockTimestamp`:

- **Just before the deadline:** `time.setNextBlockTimestamp(deadline - 1)` — donating still succeeds, and `time.increaseTo(deadline - 1)` keeps the campaign status `Active`.
- **Exactly at the deadline:** `time.setNextBlockTimestamp(deadline)` — donating reverts with `CampaignEnded`, refunds already succeed if the goal was not met, and `time.increaseTo(deadline)` reports the status as `Failed`.
- **After the deadline:** `time.increaseTo(deadline + 1)` (or `time.increase(seconds)`) — donations revert and contributors can refund.

### Successful tests
- Create a campaign with valid information.
- Give a user test tokens (admin mint).
- Approve tokens for the crowdfunding contract.
- Contribute to a campaign.
- Check that the total amount collected increases and the contributor's recorded amount is correct.
- A donation that overshoots the goal is capped: only the needed amount is transferred.
- Reach the campaign goal.
- Allow the creator to withdraw the tokens.
- After the deadline, a failed campaign lets each contributor refund their own contribution.

### Invalid tests
- A non-owner tries to mint tokens.
- Create a campaign with a zero funding goal, an empty title, or a deadline in the past.
- Try to donate zero tokens.
- Try to donate without enough tokens or without approval.
- Try to donate after the deadline (including at the exact deadline timestamp).
- Try to donate after the goal has been reached.
- Try to withdraw before reaching the goal.
- Try to withdraw from another user's campaign.
- Try to withdraw twice.
- Try to claim a refund before the deadline, or when the campaign has succeeded.
- Try to claim a refund with no contribution (reverts with `NothingToRefund`).
- Try to claim the same refund twice (also reverts with `NothingToRefund`).

## 10. Example demonstration

Use three test accounts:

- **Alice:** Creates a campaign.
- **Bob:** Contributes 400 CFT.
- **Charlie:** Contributes 600 CFT.

Alice creates a campaign with a goal of 1,000 CFT.

Bob and Charlie contribute a total of 1,000 CFT. The campaign reaches its goal, so Alice can withdraw the tokens.

Overshoot example: if Bob has contributed 900 CFT and Charlie tries to donate 500 CFT, only 100 CFT is transferred from Charlie and the campaign is complete. Further donations are rejected.

For a second demonstration, create a campaign with a goal of 1,000 CFT but collect only 300 CFT. After the deadline passes (advance time on the local Hardhat network), Bob and Charlie can claim refunds for their contributions.

All tokens used in these examples are test tokens with no real monetary value.

## 11. Team task division

For a team of four, responsibilities could be divided like this:

| Team member | Main task |
|---|---|
| Member 1 | ERC-20 token contract |
| Member 2 | Crowdfunding smart contract |
| Member 3 | Frontend website |
| Member 4 | Contract integration, deployment, and testing |

For a team of three, combine some responsibilities.

Every team member should understand the overall project and be able to explain their own work.

## 12. What to demonstrate

At the presentation, show:

1. The ERC-20 token contract.
2. The crowdfunding contract.
3. The deployed contracts on the local Hardhat network (and Sepolia, if deployed).
4. Creating a campaign.
5. Contributing tokens from another account.
6. A capped donation and the rejection of donations after the goal is reached.
7. A successful campaign and creator withdrawal.
8. A failed campaign and contributor refunds (advancing time with Hardhat).
9. The frontend displaying campaign information and token balances.
10. Some successful and unsuccessful test cases, including access-control failures.

## 13. Course requirements covered

| Course requirement | How ChainFund demonstrates it |
|---|---|
| Smart contract development | Solidity ERC-20 and crowdfunding contracts with validation, access control, and security measures |
| Blockchain deployment and interaction | Deploy contracts on local Hardhat (optionally Sepolia) and interact with them |
| Frontend application | Website connected to the deployed contracts |
| Testing | Valid and invalid tests, including deadline tests with Hardhat time helpers |
| Presentation | Explain the idea and demonstrate the application |
| Individual understanding | Each member explains their contribution |

The course document states that the project deadline is **December 17, 2026**.

---

## Important scope

Keep this as a manageable university course project:

- Use test accounts and test tokens only.
- Do not involve real investors or real fundraising.
- Do not add unnecessary features.
- Focus on making the main functions work and explaining the code.
- The tools listed above are suggestions; follow the actual requirements given by the instructor.
