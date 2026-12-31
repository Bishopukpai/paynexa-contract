// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/token/ERC20/ERC20.sol";

interface IPaynexaGateway {
    function payMerchant(
        address token,
        address merchant,
        uint256 amount
    ) external;
}

contract ReentrantERC20 is ERC20 {
    address public gateway;
    address public attackMerchant;

    uint256 public attackAmount;
    uint256 public triggerCall;
    uint256 public transferFromCalls;
    uint256 public failOnCall;

    bool public attackEnabled;
    bool public attackAttempted;
    bool public reentrySucceeded;

    constructor() ERC20("Reentrant Token", "REENT") {}

    function mint(address to, uint256 amount) external {
        _mint(to, amount);
    }

    function configureAttack(
        address gatewayAddress,
        address merchantAddress,
        uint256 amount,
        uint256 triggerOnCall
    ) external {
        require(gatewayAddress != address(0), "Invalid gateway");
        require(merchantAddress != address(0), "Invalid merchant");

        gateway = gatewayAddress;
        attackMerchant = merchantAddress;
        attackAmount = amount;
        triggerCall = triggerOnCall;

        attackEnabled = true;
        attackAttempted = false;
        reentrySucceeded = false;

        // The token contract approves the gateway to spend its own tokens.
        this.approve(gatewayAddress, type(uint256).max);
    }

    function setFailOnCall(uint256 callNumber) external {
        failOnCall = callNumber;
    }

    function transferFrom(
        address from,
        address to,
        uint256 amount
    ) public override returns (bool) {
        transferFromCalls++;

        // Simulate a token that fails on a selected transferFrom call.
        if (
            failOnCall != 0 &&
            transferFromCalls == failOnCall
        ) {
            revert("Mock second transfer failure");
        }

        // Attempt reentrancy only once, at the selected call.
        if (
            attackEnabled &&
            !attackAttempted &&
            transferFromCalls == triggerCall
        ) {
            attackAttempted = true;

            try IPaynexaGateway(gateway).payMerchant(
                address(this),
                attackMerchant,
                attackAmount
            ) {
                reentrySucceeded = true;
            } catch {
                reentrySucceeded = false;
            }
        }

        return super.transferFrom(from, to, amount);
    }
}