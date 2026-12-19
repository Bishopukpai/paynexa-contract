import { ethers } from "hardhat";

async function main() {
  const [wallet] = await ethers.getSigners();

  console.log("Deployment wallet address:", wallet.address);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});