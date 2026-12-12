// Deploys ChainFundToken and ChainFund, mints test CFT, and writes the
// contract addresses to frontend/deployment.json for the website.
const fs = require("fs");
const path = require("path");
const { ethers, network } = require("hardhat");

const MINT_PER_ACCOUNT = ethers.parseUnits("5000", 18);

async function main() {
  const signers = await ethers.getSigners();
  const admin = signers[0];

  const token = await ethers.deployContract("ChainFundToken");
  await token.waitForDeployment();
  const fund = await ethers.deployContract("ChainFund", [await token.getAddress()]);
  await fund.waitForDeployment();

  console.log(`Network:        ${network.name}`);
  console.log(`Admin:          ${admin.address}`);
  console.log(`ChainFundToken: ${await token.getAddress()}`);
  console.log(`ChainFund:      ${await fund.getAddress()}`);

  // Locally: admin + Alice, Bob, Charlie (Hardhat accounts #0-#3). On Sepolia: just the admin.
  for (const s of signers.slice(0, 4)) {
    await (await token.mint(s.address, MINT_PER_ACCOUNT)).wait();
    console.log(`Minted 5000 CFT to ${s.address}`);
  }

  const { chainId } = await ethers.provider.getNetwork();
  const deployment = {
    network: network.name,
    chainId: Number(chainId),
    token: await token.getAddress(),
    chainFund: await fund.getAddress(),
  };
  const file = path.join(__dirname, "..", "frontend", "deployment.json");
  fs.writeFileSync(file, JSON.stringify(deployment, null, 2) + "\n");
  console.log(`Wrote ${path.relative(process.cwd(), file)}`);
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});

