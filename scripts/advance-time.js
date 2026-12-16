// Demo helper: moves the local Hardhat chain forward so deadlines pass.
// Usage: DAYS=8 npm run advance   (default: 8 days)
const { ethers, network } = require("hardhat");

async function main() {
  const raw = process.env.DAYS;
  const days = raw === undefined || raw === "" ? 8 : Number(raw);
  if (!Number.isFinite(days) || days < 0) {
    throw new Error(`Invalid DAYS="${raw}". Provide a non-negative number (e.g. DAYS=8).`);
  }

  const seconds = Math.round(days * 24 * 60 * 60);
  await network.provider.send("evm_increaseTime", [seconds]);
  await network.provider.send("evm_mine"); // time only moves when a block is mined

  const block = await ethers.provider.getBlock("latest");
  console.log(`Advanced ${days} day(s) (${seconds}s). Chain time: ${new Date(block.timestamp * 1000).toISOString()}`);
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
