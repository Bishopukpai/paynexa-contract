// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/access/Ownable.sol";

contract PaynexaGateway is Ownable {
    // We now set this as a variable instead of a constant
    address public platformWallet;
    uint256 public constant FEE_PERCENT = 15; // 1.5%

    event PaymentProcessed(address indexed customer, address indexed merchant, uint256 totalAmount, uint256 fee);

    // The address is set when you deploy
    constructor(address _initialPlatformWallet) Ownable(msg.sender) {
        platformWallet = _initialPlatformWallet;
    }

    // This function lets you change the wallet later WITHOUT redeploying!
    function setPlatformWallet(address _newWallet) external onlyOwner {
        platformWallet = _newWallet;
    }

    function payMerchant(address _token, address _merchant, uint256 _amount) external {
        uint256 fee = (_amount * FEE_PERCENT) / 1000;
        uint256 merchantAmount = _amount - fee;

        require(IERC20(_token).transferFrom(msg.sender, platformWallet, fee), "Platform fee failed");
        require(IERC20(_token).transferFrom(msg.sender, _merchant, merchantAmount), "Merchant payment failed");

        emit PaymentProcessed(msg.sender, _merchant, _amount, fee);
    }
}