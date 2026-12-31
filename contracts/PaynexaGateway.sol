// SPDX-License-Identifier: MIT
pragma solidity >=0.8.20 <0.10.0;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "@openzeppelin/contracts/access/Ownable2Step.sol";

contract PaynexaGateway is Ownable2Step {
    using SafeERC20 for IERC20;

    address public platformWallet;

    uint256 public constant FEE_PERCENT = 15;
    uint256 public constant FEE_DENOMINATOR = 1000;

    mapping(address => bool) public supportedTokens;

    event PaymentProcessed(
        address indexed customer,
        address indexed merchant,
        address indexed token,
        uint256 totalAmount,
        uint256 fee,
        uint256 merchantAmount
    );

    event PlatformWalletUpdated(
        address indexed oldWallet,
        address indexed newWallet
    );

    event TokenSupportUpdated(
        address indexed token,
        bool supported
    );

    constructor(
        address initialPlatformWallet
    ) Ownable(msg.sender) {
        require(
            initialPlatformWallet != address(0),
            "Invalid platform wallet"
        );

        require(
            initialPlatformWallet != address(this),
            "Platform wallet cannot be gateway"
        );

        platformWallet = initialPlatformWallet;
    }

    // Prevent ownership from being permanently abandoned.
    // Ownership can still be transferred using Ownable2Step.
    function renounceOwnership() public override onlyOwner {
        revert("Ownership renunciation disabled");
    }

    function setPlatformWallet(
        address newWallet
    ) external onlyOwner {
        require(
            newWallet != address(0),
            "Invalid platform wallet"
        );

        require(
            newWallet != address(this),
            "Platform wallet cannot be gateway"
        );

        address oldWallet = platformWallet;
        platformWallet = newWallet;

        emit PlatformWalletUpdated(oldWallet, newWallet);
    }

    function setSupportedToken(
        address token,
        bool status
    ) external onlyOwner {
        require(token != address(0), "Invalid token");

        // Only allow addresses containing contract code
        // when enabling token support.
        if (status) {
            require(
                token.code.length > 0,
                "Token is not a contract"
            );
        }

        supportedTokens[token] = status;

        emit TokenSupportUpdated(token, status);
    }

    function payMerchant(
        address token,
        address merchant,
        uint256 amount
    ) external {
        require(token != address(0), "Invalid token");
        require(merchant != address(0), "Invalid merchant");
        require(merchant != address(this), "Invalid merchant");
        require(amount > 0, "Amount must be greater than zero");
        require(supportedTokens[token], "Unsupported token");

        uint256 fee = (amount * FEE_PERCENT) / FEE_DENOMINATOR;

        require(fee > 0, "Payment amount too small");

        uint256 merchantAmount = amount - fee;

        IERC20 paymentToken = IERC20(token);

        paymentToken.safeTransferFrom(
            msg.sender,
            platformWallet,
            fee
        );

        paymentToken.safeTransferFrom(
            msg.sender,
            merchant,
            merchantAmount
        );

        emit PaymentProcessed(
            msg.sender,
            merchant,
            token,
            amount,
            fee,
            merchantAmount
        );
    }
}