import { ethers } from "hardhat";

async function main() {
  const correctPlatformWallet = "0x2cA46069dF9Fa13733C8ac1A0fCEFFf55ef37AF8"; 

  console.log("Deploying PaynexaGateway...");

  // Get the factory
  const Gateway = await ethers.getContractFactory("PaynexaGateway");
  
  // Deploy with the address
  // If TypeScript still complains, you can use: await Gateway.deploy(correctPlatformWallet as any);
  const gateway = await Gateway.deploy(correctPlatformWallet as any);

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