import { HardhatUserConfig } from "hardhat/config";
import "@nomicfoundation/hardhat-toolbox";
import * as dotenv from "dotenv";

dotenv.config();

const privateKey = process.env.PRIVATE_KEY ? [process.env.PRIVATE_KEY] : [];

const config: HardhatUserConfig = {
  solidity: {
    version: "0.8.20",
    settings: {
      optimizer: {
        enabled: true,
        runs: 200,
      },
    },
  },
  networks: {
    baseSepolia: {
      url: process.env.ALCHEMY_BASE_SEPOLIA_URL || "https://base-sepolia.g.alchemy.com/v2/gTPHmnRlbwxMJphpGkSPJ",
      accounts: privateKey,
    },
    baseMainnet: {
      url: process.env.ALCHEMY_BASE_MAINNET_URL || "",
      accounts: privateKey,
    },
  },
  etherscan: {
    apiKey: {
      // Blockscout doesn't require a real API key, but Hardhat's plugin 
      // still expects a non-empty string here to trigger validation.
      baseSepolia: "BLOCKSCOUT_NO_KEY_REQUIRED", 
    },
    customChains: [
      {
        network: "baseSepolia",
        chainId: 84532,
        urls: {
          apiURL: "https://base-sepolia.blockscout.com/api",
          browserURL: "https://base-sepolia.blockscout.com",
        },
      },
    ],
  },
};

export default config;