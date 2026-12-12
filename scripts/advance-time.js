// Demo helper: moves the local Hardhat chain forward so deadlines pass.
// Usage: DAYS=8 npm run advance   (default: 8 days)
const { ethers, network } = require("hardhat");

async function main() {
  const days = Number(process.env.DAYS || 8);
  await network.provider.send("evm_increaseTime", [days * 24 * 60 * 60]);
  await network.provider.send("evm_mine"); // time only moves when a block is mined

  const block = await ethers.provider.getBlock("latest");
  console.log(`Advanced ${days} day(s). Chain time: ${new Date(block.timestamp * 1000).toISOString()}`);
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});

