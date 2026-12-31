import { ethers, network } from "hardhat";
import * as dotenv from "dotenv";
dotenv.config();

const TOKENS_BY_NETWORK: Record<string, { label: string; address: string }[]> = {
  baseSepolia: [
    { label: "USDT / USDC (Base Sepolia)", address: "0x036cbd53842c5426634e7929541ec2318f3dcf7e" },
  ],
  base: [
    { label: "USDT (Base Mainnet)", address: "0xfb9186570add009a657a436526c5210038df13ed" },
    { label: "USDC (Base Mainnet)", address: "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913" },
  ],
};

async function main() {
  const correctPlatformWallet = process.env.PLATFORM_FEE_ADDRESS;
  if (!correctPlatformWallet || !ethers.isAddress(correctPlatformWallet)) {
    throw new Error("Please set a valid PLATFORM_FEE_ADDRESS in your .env file");
  }

  // 1. Get the deployer's wallet signer explicitly
  const [deployer] = await ethers.getSigners();
  console.log(`Deploying contracts with the account: ${deployer.address}`);

  // 2. Pass the deployer signer directly into the contract factory
  const Gateway = await ethers.getContractFactory("PaynexaGateway", deployer);
  
  console.log("Deploying PaynexaGateway...");

  // 3. Deploy the contract
  const gateway = await Gateway.deploy(correctPlatformWallet);

  await gateway.waitForDeployment();

  const deployedAddress = await gateway.getAddress();

  // 4. Automatically whitelist USDC/USDT for the active network
  const tokensToWhitelist = TOKENS_BY_NETWORK[network.name] || [];
  for (const token of tokensToWhitelist) {
    console.log(`Whitelisting ${token.label} (${token.address})...`);
    const tx = await gateway.setSupportedToken(token.address, true);
    await tx.wait();
    console.log(`Whitelisted ${token.label}`);
  }
  
  console.log("-----------------------------------------------");
  console.log(`Paynexa Gateway deployed to: ${deployedAddress}`);
  console.log(`Platform Wallet set to: ${correctPlatformWallet}`);
  console.log("-----------------------------------------------");
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});