import { loadFixture } from "@nomicfoundation/hardhat-toolbox/network-helpers";
import { expect } from "chai";
import hre from "hardhat";
import type { PaynexaGateway } from "../typechain-types";

// =====================================================
// PAYNEXA GATEWAY TEST SUITE
// =====================================================

describe("PaynexaGateway", function () {

  // =====================================================
  // REUSABLE FIXTURES
  // =====================================================

  async function deployGatewayFixture() {
    const [
      owner,
      customer,
      merchant,
      platformWallet,
      otherAccount,
      newOwner
    ] = await hre.ethers.getSigners();

    const Gateway = await hre.ethers.getContractFactory(
      "PaynexaGateway",
      owner
    );

    const gateway: any = await Gateway.deploy(platformWallet.address);
    await gateway.waitForDeployment();

    const Token = await hre.ethers.getContractFactory(
      "MockERC20",
      owner
    );

    const token: any = await Token.deploy(
      "Paynexa Test Token",
      "PTT"
    );

    await token.waitForDeployment();

    await gateway.setSupportedToken(await token.getAddress(), true);

    await token.mint(customer.address, 1000000n);

    await token.connect(customer).approve(
      await gateway.getAddress(),
      1000000n
    );

    return {
      gateway,
      token,
      owner,
      customer,
      merchant,
      platformWallet,
      otherAccount,
      newOwner
    };
  }

  // Deploys a gateway and one of the special test tokens.
  async function deployVariantFixture(tokenContractName: string) {
    const [
      owner,
      customer,
      merchant,
      platformWallet,
      otherAccount
    ] = await hre.ethers.getSigners();

    const Gateway = await hre.ethers.getContractFactory(
      "PaynexaGateway",
      owner
    );

    const gateway: any = await Gateway.deploy(platformWallet.address);
    await gateway.waitForDeployment();

    const Token = await hre.ethers.getContractFactory(
      tokenContractName,
      owner
    );

    const token: any = await Token.deploy();
    await token.waitForDeployment();

    await gateway.setSupportedToken(await token.getAddress(), true);

    await token.mint(customer.address, 1000000n);

    await token.connect(customer).approve(
      await gateway.getAddress(),
      1000000n
    );

    return {
      gateway,
      token,
      owner,
      customer,
      merchant,
      platformWallet,
      otherAccount
    };
  }

  // Named fixtures are required by Hardhat's loadFixture().
  async function revertingTokenFixture() {
    return deployVariantFixture("RevertingERC20");
  }

  async function falseReturnTokenFixture() {
    return deployVariantFixture("FalseReturnERC20");
  }

  async function pausableTokenFixture() {
    return deployVariantFixture("PausableMockERC20");
  }

  async function feeOnTransferTokenFixture() {
    return deployVariantFixture("FeeOnTransferERC20");
  }

  // =====================================================
  // 1. DEPLOYMENT VALIDATION
  // =====================================================

  describe("Deployment", function () {

    it("Should reject deployment with a zero platform wallet", async function () {
      const Gateway = await hre.ethers.getContractFactory("PaynexaGateway");

      await expect(
        Gateway.deploy(hre.ethers.ZeroAddress)
      ).to.be.revertedWith("Invalid platform wallet");
    });

    it("Should allow deployment with a valid platform wallet", async function () {
      const { gateway, platformWallet } =
        await loadFixture(deployGatewayFixture);

      expect(await gateway.platformWallet()).to.equal(platformWallet.address);
    });

    it("Should assign ownership to the deployer", async function () {
      const { gateway, owner } =
        await loadFixture(deployGatewayFixture);

      expect(await gateway.owner()).to.equal(owner.address);
    });

  });

  // =====================================================
  // 2. PLATFORM WALLET UPDATE VALIDATION
  // =====================================================

  describe("Platform Wallet Updates", function () {

    it("Should reject changing the platform wallet to a zero address", async function () {
      const { gateway } = await loadFixture(deployGatewayFixture);

      await expect(
        gateway.setPlatformWallet(hre.ethers.ZeroAddress)
      ).to.be.revertedWith("Invalid platform wallet");
    });

    it("Should reject changing the platform wallet to the gateway address", async function () {
      const { gateway } = await loadFixture(deployGatewayFixture);

      await expect(
        gateway.setPlatformWallet(await gateway.getAddress())
      ).to.be.revertedWith("Platform wallet cannot be gateway");
    });

    it("Should allow changing the platform wallet to another valid address", async function () {
      const { gateway, otherAccount } =
        await loadFixture(deployGatewayFixture);

      await gateway.setPlatformWallet(otherAccount.address);

      expect(await gateway.platformWallet()).to.equal(otherAccount.address);
    });

    it("Should emit PlatformWalletUpdated when the wallet changes", async function () {
      const { gateway, platformWallet, otherAccount } =
        await loadFixture(deployGatewayFixture);

      await expect(
        gateway.setPlatformWallet(otherAccount.address)
      )
        .to.emit(gateway, "PlatformWalletUpdated")
        .withArgs(platformWallet.address, otherAccount.address);
    });

    it("Should retain the original wallet after a rejected zero-address update", async function () {
      const { gateway, platformWallet } =
        await loadFixture(deployGatewayFixture);

      await expect(
        gateway.setPlatformWallet(hre.ethers.ZeroAddress)
      ).to.be.revertedWith("Invalid platform wallet");

      expect(await gateway.platformWallet()).to.equal(platformWallet.address);
    });

  });

  // =====================================================
  // 3. ACCESS CONTROL
  // =====================================================

  describe("Access Control", function () {

    it("Should prevent non-owners from changing the platform wallet", async function () {
      const { gateway, otherAccount } =
        await loadFixture(deployGatewayFixture);

      await expect(
        gateway.connect(otherAccount).setPlatformWallet(otherAccount.address)
      )
        .to.be.revertedWithCustomError(gateway, "OwnableUnauthorizedAccount")
        .withArgs(otherAccount.address);
    });

    it("Should prevent non-owners from changing supported tokens", async function () {
      const { gateway, token, otherAccount } =
        await loadFixture(deployGatewayFixture);

      await expect(
        gateway.connect(otherAccount).setSupportedToken(
          await token.getAddress(),
          false
        )
      )
        .to.be.revertedWithCustomError(gateway, "OwnableUnauthorizedAccount")
        .withArgs(otherAccount.address);
    });

  });

  // =====================================================
  // 4. TOKEN SUPPORT
  // =====================================================

  describe("Token Support", function () {

    it("Should allow the owner to enable token support", async function () {
      const { gateway, owner } =
        await loadFixture(deployGatewayFixture);

      const Token = await hre.ethers.getContractFactory(
        "MockERC20",
        owner
      );

      const newToken = await Token.deploy(
        "New Test Token",
        "NTT"
      );

      await newToken.waitForDeployment();
      const tokenAddress = await newToken.getAddress();

      await gateway.setSupportedToken(tokenAddress, true);

      expect(
        await gateway.supportedTokens(tokenAddress)
      ).to.equal(true);
    });

    it("Should allow the owner to disable token support", async function () {
      const { gateway, token } =
        await loadFixture(deployGatewayFixture);

      const tokenAddress = await token.getAddress();

      await gateway.setSupportedToken(tokenAddress, false);

      expect(await gateway.supportedTokens(tokenAddress)).to.equal(false);
    });

    it("Should reject adding the zero address as a token", async function () {
      const { gateway } = await loadFixture(deployGatewayFixture);

      await expect(
        gateway.setSupportedToken(hre.ethers.ZeroAddress, true)
      ).to.be.revertedWith("Invalid token");
    });

    it("Should emit TokenSupportUpdated when token support changes", async function () {
      const { gateway, token } =
        await loadFixture(deployGatewayFixture);

      const tokenAddress = await token.getAddress();

      await expect(
        gateway.setSupportedToken(tokenAddress, false)
      )
        .to.emit(gateway, "TokenSupportUpdated")
        .withArgs(tokenAddress, false);
    });

    it("Should reject payments using unsupported tokens", async function () {
      const { gateway, customer, merchant, otherAccount } =
        await loadFixture(deployGatewayFixture);

      await expect(
        gateway.connect(customer).payMerchant(
          otherAccount.address,
          merchant.address,
          10000n
        )
      ).to.be.revertedWith("Unsupported token");
    });

  });

  // =====================================================
  // 5. PAYMENT VALIDATION
  // =====================================================

  describe("Payment Validation", function () {

    it("Should reject a zero token address", async function () {
      const { gateway, customer, merchant } =
        await loadFixture(deployGatewayFixture);

      await expect(
        gateway.connect(customer).payMerchant(
          hre.ethers.ZeroAddress,
          merchant.address,
          10000n
        )
      ).to.be.revertedWith("Invalid token");
    });

    it("Should reject a zero merchant address", async function () {
      const { gateway, token, customer } =
        await loadFixture(deployGatewayFixture);

      await expect(
        gateway.connect(customer).payMerchant(
          await token.getAddress(),
          hre.ethers.ZeroAddress,
          10000n
        )
      ).to.be.revertedWith("Invalid merchant");
    });

    it("Should reject the gateway contract as the merchant", async function () {
      const { gateway, token, customer } =
        await loadFixture(deployGatewayFixture);

      await expect(
        gateway.connect(customer).payMerchant(
          await token.getAddress(),
          await gateway.getAddress(),
          10000n
        )
      ).to.be.revertedWith("Invalid merchant");
    });

    it("Should reject a payment amount of zero", async function () {
      const { gateway, token, customer, merchant } =
        await loadFixture(deployGatewayFixture);

      await expect(
        gateway.connect(customer).payMerchant(
          await token.getAddress(),
          merchant.address,
          0n
        )
      ).to.be.revertedWith("Amount must be greater than zero");
    });

    it("Should reject payments where the calculated fee is zero", async function () {
      const { gateway, token, customer, merchant } =
        await loadFixture(deployGatewayFixture);

      await expect(
        gateway.connect(customer).payMerchant(
          await token.getAddress(),
          merchant.address,
          66n
        )
      ).to.be.revertedWith("Payment amount too small");
    });

  });

  // =====================================================
  // 6. PAYMENT PROCESSING
  // =====================================================

  describe("Payment Processing", function () {

    it("Should transfer the platform fee to the platform wallet", async function () {
      const { gateway, token, customer, merchant, platformWallet } =
        await loadFixture(deployGatewayFixture);

      const before = await token.balanceOf(platformWallet.address);

      await gateway.connect(customer).payMerchant(
        await token.getAddress(),
        merchant.address,
        10000n
      );

      const after = await token.balanceOf(platformWallet.address);

      expect(after - before).to.equal(150n);
    });

    it("Should transfer the remaining payment to the merchant", async function () {
      const { gateway, token, customer, merchant } =
        await loadFixture(deployGatewayFixture);

      const before = await token.balanceOf(merchant.address);

      await gateway.connect(customer).payMerchant(
        await token.getAddress(),
        merchant.address,
        10000n
      );

      const after = await token.balanceOf(merchant.address);

      expect(after - before).to.equal(9850n);
    });

    it("Should transfer the full payment amount out of the customer's balance", async function () {
      const { gateway, token, customer, merchant } =
        await loadFixture(deployGatewayFixture);

      const before = await token.balanceOf(customer.address);

      await gateway.connect(customer).payMerchant(
        await token.getAddress(),
        merchant.address,
        10000n
      );

      const after = await token.balanceOf(customer.address);

      expect(before - after).to.equal(10000n);
    });

    it("Should not retain payment tokens in the gateway contract", async function () {
      const { gateway, token, customer, merchant } =
        await loadFixture(deployGatewayFixture);

      await gateway.connect(customer).payMerchant(
        await token.getAddress(),
        merchant.address,
        10000n
      );

      expect(
        await token.balanceOf(await gateway.getAddress())
      ).to.equal(0n);
    });

  });

  // =====================================================
  // 7. FEE CALCULATION
  // =====================================================

  describe("Fee Calculation", function () {

    it("Should calculate the platform fee at exactly 1.5%", async function () {
      const { gateway, token, customer, merchant, platformWallet } =
        await loadFixture(deployGatewayFixture);

      const before = await token.balanceOf(platformWallet.address);

      await gateway.connect(customer).payMerchant(
        await token.getAddress(),
        merchant.address,
        10000n
      );

      const after = await token.balanceOf(platformWallet.address);

      expect(after - before).to.equal(150n);
    });

    it("Should correctly calculate fees for a different payment amount", async function () {
      const { gateway, token, customer, merchant, platformWallet } =
        await loadFixture(deployGatewayFixture);

      const before = await token.balanceOf(platformWallet.address);

      await gateway.connect(customer).payMerchant(
        await token.getAddress(),
        merchant.address,
        20000n
      );

      const after = await token.balanceOf(platformWallet.address);

      expect(after - before).to.equal(300n);
    });

    it("Should allow a payment when the calculated fee is one token unit", async function () {
      const { gateway, token, customer, merchant, platformWallet } =
        await loadFixture(deployGatewayFixture);

      const before = await token.balanceOf(platformWallet.address);

      await gateway.connect(customer).payMerchant(
        await token.getAddress(),
        merchant.address,
        67n
      );

      const after = await token.balanceOf(platformWallet.address);

      expect(after - before).to.equal(1n);
    });

  });

  // =====================================================
  // 8. PAYMENT EVENTS
  // =====================================================

  describe("Payment Events", function () {

    it("Should emit PaymentProcessed with the correct payment details", async function () {
      const { gateway, token, customer, merchant } =
        await loadFixture(deployGatewayFixture);

      await expect(
        gateway.connect(customer).payMerchant(
          await token.getAddress(),
          merchant.address,
          10000n
        )
      )
        .to.emit(gateway, "PaymentProcessed")
        .withArgs(
          customer.address,
          merchant.address,
          await token.getAddress(),
          10000n,
          150n,
          9850n
        );
    });

  });

  // =====================================================
  // 9. OWNERSHIP TRANSFER
  // =====================================================

  describe("Ownership Transfer", function () {

    it("Should prevent the owner from renouncing ownership", async function () {
      const { gateway, owner } =
        await loadFixture(deployGatewayFixture);

      await expect(
        gateway.renounceOwnership()
      ).to.be.revertedWith("Ownership renunciation disabled");

      expect(await gateway.owner()).to.equal(owner.address);
    });

    it("Should allow the owner to initiate ownership transfer", async function () {
      const { gateway, newOwner } =
        await loadFixture(deployGatewayFixture);

      await gateway.transferOwnership(newOwner.address);

      expect(await gateway.pendingOwner()).to.equal(newOwner.address);
      expect(await gateway.owner()).not.to.equal(newOwner.address);
    });

    it("Should prevent a non-owner from initiating ownership transfer", async function () {
      const { gateway, otherAccount, newOwner } =
        await loadFixture(deployGatewayFixture);

      await expect(
        gateway.connect(otherAccount).transferOwnership(newOwner.address)
      )
        .to.be.revertedWithCustomError(gateway, "OwnableUnauthorizedAccount")
        .withArgs(otherAccount.address);
    });

    it("Should allow the pending owner to accept ownership", async function () {
      const { gateway, owner, newOwner } =
        await loadFixture(deployGatewayFixture);

      await gateway.transferOwnership(newOwner.address);
      await gateway.connect(newOwner).acceptOwnership();

      expect(await gateway.owner()).to.equal(newOwner.address);
      expect(await gateway.pendingOwner()).to.equal(hre.ethers.ZeroAddress);
      expect(await owner.getAddress()).not.to.equal(await gateway.owner());
    });

    it("Should prevent an account that is not the pending owner from accepting ownership", async function () {
      const { gateway, otherAccount, newOwner } =
        await loadFixture(deployGatewayFixture);

      await gateway.transferOwnership(newOwner.address);

      await expect(
        gateway.connect(otherAccount).acceptOwnership()
      )
        .to.be.revertedWithCustomError(gateway, "OwnableUnauthorizedAccount")
        .withArgs(otherAccount.address);
    });

    it("Should allow the owner to cancel a pending ownership transfer", async function () {
      const { gateway, newOwner } =
        await loadFixture(deployGatewayFixture);

      await gateway.transferOwnership(newOwner.address);
      await gateway.transferOwnership(hre.ethers.ZeroAddress);

      expect(await gateway.pendingOwner()).to.equal(hre.ethers.ZeroAddress);
      expect(await gateway.owner()).not.to.equal(newOwner.address);
    });

  });

  // =====================================================
  // 10. STAGE 2 — EDGE CASES AND ADVERSARIAL TESTS
  // =====================================================

  describe("Stage 2: Edge Cases and Adversarial Tests", function () {

    // -------------------------------------------------
    // 10.1 INSUFFICIENT BALANCE
    // -------------------------------------------------

    describe("Insufficient Balance", function () {

      it("Should reject payments when the customer has insufficient tokens", async function () {
        const { gateway, token, otherAccount, merchant } =
          await loadFixture(deployGatewayFixture);

        await token.connect(otherAccount).approve(
          await gateway.getAddress(),
          10000n
        );

        await expect(
          gateway.connect(otherAccount).payMerchant(
            await token.getAddress(),
            merchant.address,
            10000n
          )
        ).to.be.reverted;
      });

    });

    // -------------------------------------------------
    // 10.2 INSUFFICIENT ALLOWANCE
    // -------------------------------------------------

    describe("Insufficient Allowance", function () {

      it("Should reject payments when the customer has not approved enough tokens", async function () {
        const { gateway, token, customer, merchant } =
          await loadFixture(deployGatewayFixture);

        await token.connect(customer).approve(
          await gateway.getAddress(),
          100n
        );

        await expect(
          gateway.connect(customer).payMerchant(
            await token.getAddress(),
            merchant.address,
            10000n
          )
        ).to.be.reverted;
      });

    });

    // -------------------------------------------------
    // 10.3 TOKEN TRANSFER FAILURE
    // -------------------------------------------------

    describe("Token Transfer Failure", function () {

      it("Should reject payments when the token transfer reverts", async function () {
        const { gateway, token, customer, merchant } =
          await loadFixture(revertingTokenFixture);

        await expect(
          gateway.connect(customer).payMerchant(
            await token.getAddress(),
            merchant.address,
            10000n
          )
        ).to.be.revertedWith("Mock transfer failure");
      });

      it("Should reject a token that returns false from transferFrom", async function () {
        const { gateway, token, customer, merchant } =
          await loadFixture(falseReturnTokenFixture);

        await expect(
          gateway.connect(customer).payMerchant(
            await token.getAddress(),
            merchant.address,
            10000n
          )
        ).to.be.reverted;
      });

    });

    // -------------------------------------------------
    // 10.4 FEE ROUNDING BOUNDARIES
    // -------------------------------------------------

    describe("Fee Rounding Boundaries", function () {

      it("Should reject an amount of 66 because the fee rounds to zero", async function () {
        const { gateway, token, customer, merchant } =
          await loadFixture(deployGatewayFixture);

        await expect(
          gateway.connect(customer).payMerchant(
            await token.getAddress(),
            merchant.address,
            66n
          )
        ).to.be.revertedWith("Payment amount too small");
      });

      it("Should accept an amount of 67 with a fee of one token unit", async function () {
        const { gateway, token, customer, merchant, platformWallet } =
          await loadFixture(deployGatewayFixture);

        const before = await token.balanceOf(platformWallet.address);

        await gateway.connect(customer).payMerchant(
          await token.getAddress(),
          merchant.address,
          67n
        );

        const after = await token.balanceOf(platformWallet.address);

        expect(after - before).to.equal(1n);
      });

      it("Should correctly calculate the fee for an amount of 134", async function () {
        const { gateway, token, customer, merchant, platformWallet } =
          await loadFixture(deployGatewayFixture);

        const before = await token.balanceOf(platformWallet.address);

        await gateway.connect(customer).payMerchant(
          await token.getAddress(),
          merchant.address,
          134n
        );

        const after = await token.balanceOf(platformWallet.address);

        expect(after - before).to.equal(2n);
      });

    });

    // -------------------------------------------------
    // 10.5 REPEATED PAYMENTS
    // -------------------------------------------------

    describe("Repeated Payments", function () {

      it("Should correctly process multiple payments from the same customer", async function () {
        const { gateway, token, customer, merchant, platformWallet } =
          await loadFixture(deployGatewayFixture);

        await gateway.connect(customer).payMerchant(
          await token.getAddress(),
          merchant.address,
          10000n
        );

        await gateway.connect(customer).payMerchant(
          await token.getAddress(),
          merchant.address,
          10000n
        );

        expect(
          await token.balanceOf(platformWallet.address)
        ).to.equal(300n);

        expect(
          await token.balanceOf(merchant.address)
        ).to.equal(19700n);

        expect(
          await token.balanceOf(customer.address)
        ).to.equal(980000n);
      });

    });

    // -------------------------------------------------
    // 10.6 PLATFORM WALLET CHANGES
    // -------------------------------------------------

    describe("Platform Wallet Changes During Payments", function () {

      it("Should send fees to the new platform wallet after an update", async function () {
        const { gateway, token, customer, merchant, platformWallet, otherAccount } =
          await loadFixture(deployGatewayFixture);

        await gateway.setPlatformWallet(otherAccount.address);

        await gateway.connect(customer).payMerchant(
          await token.getAddress(),
          merchant.address,
          10000n
        );

        expect(
          await token.balanceOf(platformWallet.address)
        ).to.equal(0n);

        expect(
          await token.balanceOf(otherAccount.address)
        ).to.equal(150n);
      });

      it("Should preserve fees already received by the old wallet after an update", async function () {
        const { gateway, token, customer, merchant, platformWallet, otherAccount } =
          await loadFixture(deployGatewayFixture);

        await gateway.connect(customer).payMerchant(
          await token.getAddress(),
          merchant.address,
          10000n
        );

        await gateway.setPlatformWallet(otherAccount.address);

        await gateway.connect(customer).payMerchant(
          await token.getAddress(),
          merchant.address,
          10000n
        );

        expect(
          await token.balanceOf(platformWallet.address)
        ).to.equal(150n);

        expect(
          await token.balanceOf(otherAccount.address)
        ).to.equal(150n);
      });

    });

    // -------------------------------------------------
    // 10.7 NON-STANDARD AND ADVERSARIAL TOKENS
    // -------------------------------------------------

    describe("Non-standard and Adversarial Tokens", function () {

      it("Should reject an address with no token contract code", async function () {
        const { gateway, otherAccount } =
          await loadFixture(deployGatewayFixture);

        await expect(
          gateway.setSupportedToken(otherAccount.address, true)
        ).to.be.revertedWith("Token is not a contract");

        expect(
          await gateway.supportedTokens(otherAccount.address)
        ).to.equal(false);
      });

      it("Should reject transfers when the token is paused", async function () {
        const { gateway, token, customer, merchant } =
          await loadFixture(pausableTokenFixture);

        await token.setPaused(true);

        await expect(
          gateway.connect(customer).payMerchant(
            await token.getAddress(),
            merchant.address,
            10000n
          )
        ).to.be.revertedWith("Token transfers paused");
      });

      it("Should demonstrate that fee-on-transfer tokens deliver less than nominal payment amounts", async function () {
        const { gateway, token, customer, merchant, platformWallet } =
          await loadFixture(feeOnTransferTokenFixture);

        await gateway.connect(customer).payMerchant(
          await token.getAddress(),
          merchant.address,
          10000n
        );

        // 150 nominal fee less 1% (rounded down to 1) = 149.
        expect(
          await token.balanceOf(platformWallet.address)
        ).to.equal(149n);

        // 9850 nominal merchant amount less 1% (98) = 9752.
        expect(
          await token.balanceOf(merchant.address)
        ).to.equal(9752n);
      });

    });

    // -------------------------------------------------
    // 10.8 LARGE PAYMENT AMOUNTS
    // -------------------------------------------------

    describe("Large Payment Amounts", function () {

      it("Should revert safely if fee multiplication overflows", async function () {
        const { gateway, token, customer, merchant } =
          await loadFixture(deployGatewayFixture);

        await expect(
          gateway.connect(customer).payMerchant(
            await token.getAddress(),
            merchant.address,
            hre.ethers.MaxUint256
          )
        ).to.be.revertedWithPanic(0x11);
      });

    });

    // -------------------------------------------------
    // 10.9 MULTIPLE MERCHANTS
    // -------------------------------------------------

    describe("Multiple Merchants", function () {

      it("Should send payments to the correct merchants independently", async function () {
        const { gateway, token, customer, merchant, otherAccount } =
          await loadFixture(deployGatewayFixture);

        await gateway.connect(customer).payMerchant(
          await token.getAddress(),
          merchant.address,
          10000n
        );

        await gateway.connect(customer).payMerchant(
          await token.getAddress(),
          otherAccount.address,
          20000n
        );

        expect(
          await token.balanceOf(merchant.address)
        ).to.equal(9850n);

        expect(
          await token.balanceOf(otherAccount.address)
        ).to.equal(19700n);
      });

    });

    // -------------------------------------------------
    // 10.10 MULTIPLE SUPPORTED TOKENS
    // -------------------------------------------------

    describe("Multiple Supported Tokens", function () {

      it("Should process payments independently across multiple tokens", async function () {
        const { gateway, token, owner, customer, merchant } =
          await loadFixture(deployGatewayFixture);

        const Token = await hre.ethers.getContractFactory(
          "MockERC20",
          owner
        );

        const secondToken: any = await Token.deploy(
          "Second Test Token",
          "STT"
        );

        await secondToken.waitForDeployment();

        await gateway.setSupportedToken(
          await secondToken.getAddress(),
          true
        );

        await secondToken.mint(customer.address, 20000n);

        await secondToken.connect(customer).approve(
          await gateway.getAddress(),
          20000n
        );

        await gateway.connect(customer).payMerchant(
          await secondToken.getAddress(),
          merchant.address,
          10000n
        );

        expect(
          await secondToken.balanceOf(merchant.address)
        ).to.equal(9850n);

        // The original token remains independent.
        expect(
          await token.balanceOf(merchant.address)
        ).to.equal(0n);
      });

    });

    // -------------------------------------------------
    // 10.11 TOKEN SUPPORT REVOCATION
    // -------------------------------------------------

    describe("Token Support Revocation", function () {

      it("Should reject payments after token support is revoked", async function () {
        const { gateway, token, customer, merchant } =
          await loadFixture(deployGatewayFixture);

        await gateway.setSupportedToken(
          await token.getAddress(),
          false
        );

        await expect(
          gateway.connect(customer).payMerchant(
            await token.getAddress(),
            merchant.address,
            10000n
          )
        ).to.be.revertedWith("Unsupported token");
      });

    });

    // -------------------------------------------------
    // 10.12 PLATFORM WALLET EQUALS MERCHANT
    // -------------------------------------------------

    describe("Platform Wallet Equals Merchant", function () {

      it("Should send both the platform fee and merchant amount to the same address", async function () {
        const { gateway, token, customer, platformWallet } =
          await loadFixture(deployGatewayFixture);

        await gateway.connect(customer).payMerchant(
          await token.getAddress(),
          platformWallet.address,
          10000n
        );

        expect(
          await token.balanceOf(platformWallet.address)
        ).to.equal(10000n);
      });

    });

  });

  // =====================================================
  // STAGE 3.2: REENTRANCY AND EXTERNAL-CALL TESTS
  // =====================================================

  describe("Stage 3.2: Reentrancy and External-Call Tests", function () {

    async function deployReentrantFixture() {
      const [, platformWallet, customer, merchant, attacker] =
        await hre.ethers.getSigners();

      const Gateway = await hre.ethers.getContractFactory("PaynexaGateway");

      const gateway = (await Gateway.deploy(
        platformWallet.address
      )) as unknown as PaynexaGateway;

      await gateway.waitForDeployment();

      const ReentrantToken = await hre.ethers.getContractFactory(
        "ReentrantERC20"
      );

      // Use any here because TypeChain has not generated an exported
      // ReentrantERC20 type in this project.
      const token: any = await ReentrantToken.deploy();

      await token.waitForDeployment();

      const tokenAddress = await token.getAddress();
      const gatewayAddress = await gateway.getAddress();

      await gateway.setSupportedToken(tokenAddress, true);

      const amount = hre.ethers.parseUnits("10000", 18);

      // Fund the customer for the normal payment.
      await token.mint(customer.address, amount);

      await token.connect(customer).approve(
        gatewayAddress,
        amount
      );

      // Fund the token contract so it can attempt its own nested payment.
      await token.mint(tokenAddress, amount);

      return {
        platformWallet,
        customer,
        merchant,
        attacker,
        gateway,
        token,
        amount,
      };
    }

    it("Should detect and execute reentrancy during the first transferFrom", async function () {
      const {
        platformWallet,
        customer,
        merchant,
        attacker,
        gateway,
        token,
        amount,
      } = await deployReentrantFixture();

      await token.configureAttack(
        await gateway.getAddress(),
        attacker.address,
        amount,
        1
      );

      await gateway.connect(customer).payMerchant(
        await token.getAddress(),
        merchant.address,
        amount
      );

      const fee = amount * 15n / 1000n;
      const merchantAmount = amount - fee;

      expect(await token.attackAttempted()).to.equal(true);
      expect(await token.reentrySucceeded()).to.equal(true);

      // The normal customer payment was completed.
      expect(await token.balanceOf(merchant.address)).to.equal(merchantAmount);

      // The nested payment was made from the token contract's own balance.
      expect(await token.balanceOf(attacker.address)).to.equal(merchantAmount);

      // Both payments paid the platform fee.
      expect(await token.balanceOf(platformWallet.address)).to.equal(fee * 2n);

      // The token contract's funded balance was spent by the nested payment.
      expect(await token.balanceOf(await token.getAddress())).to.equal(0n);
    });

    it("Should detect and execute reentrancy during the second transferFrom", async function () {
      const {
        platformWallet,
        customer,
        merchant,
        attacker,
        gateway,
        token,
        amount,
      } = await deployReentrantFixture();

      await token.configureAttack(
        await gateway.getAddress(),
        attacker.address,
        amount,
        2
      );

      await gateway.connect(customer).payMerchant(
        await token.getAddress(),
        merchant.address,
        amount
      );

      const fee = amount * 15n / 1000n;
      const merchantAmount = amount - fee;

      expect(await token.attackAttempted()).to.equal(true);
      expect(await token.reentrySucceeded()).to.equal(true);

      expect(await token.balanceOf(merchant.address)).to.equal(merchantAmount);
      expect(await token.balanceOf(attacker.address)).to.equal(merchantAmount);
      expect(await token.balanceOf(platformWallet.address)).to.equal(fee * 2n);
      expect(await token.balanceOf(await token.getAddress())).to.equal(0n);
    });

    it("Should not allow a failed nested payment to prevent the original payment", async function () {
      const {
        customer,
        merchant,
        gateway,
        token,
        amount,
      } = await deployReentrantFixture();

      // Configure the attack to trigger on the first transfer.
      await token.configureAttack(
        await gateway.getAddress(),
        merchant.address,
        amount * 2n,
        1
      );

      // The token contract only has enough funds for a smaller nested payment.
      // This nested payment should fail, while the outer payment should succeed.
      await gateway.connect(customer).payMerchant(
        await token.getAddress(),
        merchant.address,
        amount
      );

      expect(await token.attackAttempted()).to.equal(true);
      expect(await token.reentrySucceeded()).to.equal(false);

      expect(await token.balanceOf(merchant.address)).to.equal(
        amount - (amount * 15n / 1000n)
      );
    });

    it("Should revert the entire payment if the second transferFrom fails", async function () {
      const {
        platformWallet,
        customer,
        merchant,
        gateway,
        token,
        amount,
      } = await deployReentrantFixture();

      // The first transferFrom succeeds.
      // The second transferFrom deliberately reverts.
      await token.setFailOnCall(2);

      const customerBalanceBefore = await token.balanceOf(customer.address);
      const platformBalanceBefore = await token.balanceOf(platformWallet.address);
      const merchantBalanceBefore = await token.balanceOf(merchant.address);

      await expect(
        gateway.connect(customer).payMerchant(
          await token.getAddress(),
          merchant.address,
          amount
        )
      ).to.be.revertedWith("Mock second transfer failure");

      // The first transfer must also be rolled back.
      expect(await token.balanceOf(customer.address)).to.equal(customerBalanceBefore);
      expect(await token.balanceOf(platformWallet.address)).to.equal(platformBalanceBefore);
      expect(await token.balanceOf(merchant.address)).to.equal(merchantBalanceBefore);

      // The first transfer's allowance consumption must also be rolled back.
      expect(
        await token.allowance(customer.address, await gateway.getAddress())
      ).to.equal(amount);
    });

  });


  // =====================================================
  // STAGE 3.3: ACCESS CONTROL AND OWNERSHIP ATTACK TESTS
  // =====================================================

  describe("Stage 3.3: Access Control and Ownership Attack Tests", function () {

    describe("Non-owner Administrative Access", function () {

      it("Should prevent a non-owner from enabling a new supported token", async function () {
        const { gateway, owner, otherAccount } =
          await loadFixture(deployGatewayFixture);

        const Token = await hre.ethers.getContractFactory(
          "MockERC20",
          owner
        );

        const newToken = await Token.deploy(
          "Unauthorized Token",
          "UTK"
        );

        await newToken.waitForDeployment();

        const tokenAddress = await newToken.getAddress();

        await expect(
          gateway.connect(otherAccount).setSupportedToken(
            tokenAddress,
            true
          )
        )
          .to.be.revertedWithCustomError(
            gateway,
            "OwnableUnauthorizedAccount"
          )
          .withArgs(otherAccount.address);

        expect(
          await gateway.supportedTokens(tokenAddress)
        ).to.equal(false);
      });

      it("Should prevent a non-owner from disabling an already supported token", async function () {
        const { gateway, token, otherAccount } =
          await loadFixture(deployGatewayFixture);

        const tokenAddress = await token.getAddress();

        expect(
          await gateway.supportedTokens(tokenAddress)
        ).to.equal(true);

        await expect(
          gateway.connect(otherAccount).setSupportedToken(
            tokenAddress,
            false
          )
        )
          .to.be.revertedWithCustomError(
            gateway,
            "OwnableUnauthorizedAccount"
          )
          .withArgs(otherAccount.address);

        expect(
          await gateway.supportedTokens(tokenAddress)
        ).to.equal(true);
      });

    });

    describe("Pending Ownership Security", function () {

      it("Should keep the current owner in control until ownership is accepted", async function () {
        const {
          gateway,
          owner,
          newOwner,
          otherAccount
        } = await loadFixture(deployGatewayFixture);

        await gateway.transferOwnership(newOwner.address);

        expect(await gateway.owner()).to.equal(owner.address);
        expect(await gateway.pendingOwner()).to.equal(newOwner.address);

        // The current owner must retain administrative privileges.
        await gateway.setPlatformWallet(otherAccount.address);

        expect(
          await gateway.platformWallet()
        ).to.equal(otherAccount.address);

        // The pending owner must not have administrative privileges yet.
        await expect(
          gateway.connect(newOwner).setPlatformWallet(
            newOwner.address
          )
        )
          .to.be.revertedWithCustomError(
            gateway,
            "OwnableUnauthorizedAccount"
          )
          .withArgs(newOwner.address);
      });

      it("Should prevent an attacker from replacing the pending owner", async function () {
        const {
          gateway,
          newOwner,
          otherAccount
        } = await loadFixture(deployGatewayFixture);

        await gateway.transferOwnership(newOwner.address);

        await expect(
          gateway.connect(otherAccount).transferOwnership(
            otherAccount.address
          )
        )
          .to.be.revertedWithCustomError(
            gateway,
            "OwnableUnauthorizedAccount"
          )
          .withArgs(otherAccount.address);

        expect(
          await gateway.pendingOwner()
        ).to.equal(newOwner.address);
      });

      it("Should prevent a cancelled pending owner from accepting ownership", async function () {
        const {
          gateway,
          owner,
          newOwner
        } = await loadFixture(deployGatewayFixture);

        await gateway.transferOwnership(newOwner.address);

        // The current owner cancels the pending transfer.
        await gateway.transferOwnership(hre.ethers.ZeroAddress);

        expect(
          await gateway.pendingOwner()
        ).to.equal(hre.ethers.ZeroAddress);

        // The former pending owner must no longer be able to accept.
        await expect(
          gateway.connect(newOwner).acceptOwnership()
        )
          .to.be.revertedWithCustomError(
            gateway,
            "OwnableUnauthorizedAccount"
          )
          .withArgs(newOwner.address);

        expect(await gateway.owner()).to.equal(owner.address);
      });

    });

    describe("Ownership Transfer Privileges", function () {

      it("Should revoke all administrative privileges from the old owner after ownership transfer", async function () {
        const {
          gateway,
          owner,
          newOwner,
          token,
          otherAccount
        } = await loadFixture(deployGatewayFixture);

        const tokenAddress = await token.getAddress();

        // Transfer ownership completely.
        await gateway.transferOwnership(newOwner.address);
        await gateway.connect(newOwner).acceptOwnership();

        expect(await gateway.owner()).to.equal(newOwner.address);

        // The former owner must not change the platform wallet.
        await expect(
          gateway.connect(owner).setPlatformWallet(
            otherAccount.address
          )
        )
          .to.be.revertedWithCustomError(
            gateway,
            "OwnableUnauthorizedAccount"
          )
          .withArgs(owner.address);

        // The former owner must not disable supported tokens.
        await expect(
          gateway.connect(owner).setSupportedToken(
            tokenAddress,
            false
          )
        )
          .to.be.revertedWithCustomError(
            gateway,
            "OwnableUnauthorizedAccount"
          )
          .withArgs(owner.address);

        // Administrative state must remain unchanged.
        expect(
          await gateway.platformWallet()
        ).not.to.equal(otherAccount.address);

        expect(
          await gateway.supportedTokens(tokenAddress)
        ).to.equal(true);
      });

      it("Should grant administrative privileges to the new owner after ownership transfer", async function () {
        const {
          gateway,
          newOwner,
          otherAccount,
          token
        } = await loadFixture(deployGatewayFixture);

        await gateway.transferOwnership(newOwner.address);
        await gateway.connect(newOwner).acceptOwnership();

        // New owner changes the platform wallet.
        await gateway.connect(newOwner).setPlatformWallet(
          otherAccount.address
        );

        expect(
          await gateway.platformWallet()
        ).to.equal(otherAccount.address);

        // New owner disables a supported token.
        await gateway.connect(newOwner).setSupportedToken(
          await token.getAddress(),
          false
        );

        expect(
          await gateway.supportedTokens(await token.getAddress())
        ).to.equal(false);
      });

    });

  });


});