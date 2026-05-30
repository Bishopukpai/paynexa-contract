import { ethers } from "hardhat";
import * as dotenv from "dotenv";
dotenv.config();

async function main() {
  const correctPlatformWallet = "0x2cA46069dF9Fa13733C8ac1A0fCEFFf55ef37AF8"; 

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
  
  console.log("-----------------------------------------------");
  console.log(`Paynexa Gateway deployed to: ${deployedAddress}`);
  console.log(`Platform Wallet set to: ${correctPlatformWallet}`);
  console.log("-----------------------------------------------");
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});