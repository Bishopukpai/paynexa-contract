
// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/token/ERC20/ERC20.sol";

// =====================================================
// 1. TOKEN THAT REVERTS DURING TRANSFER
// =====================================================

contract RevertingERC20 is ERC20 {
    constructor() ERC20("Reverting Token", "RVT") {}

    function mint(address to, uint256 amount) external {
        _mint(to, amount);
    }

    function transferFrom(
        address,
        address,
        uint256
    ) public pure override returns (bool) {
        revert("Mock transfer failure");
    }
}

// =====================================================
// 2. FEE-ON-TRANSFER TOKEN
// Deducts 1% from every transfer.
// =====================================================

contract FeeOnTransferERC20 is ERC20 {
    uint256 public constant TRANSFER_FEE_BPS = 100;

    constructor() ERC20("Fee Token", "FEE") {}

    function mint(address to, uint256 amount) external {
        _mint(to, amount);
    }

    function _update(
        address from,
        address to,
        uint256 value
    ) internal override {
        if (from != address(0) && to != address(0)) {
            uint256 fee = (value * TRANSFER_FEE_BPS) / 10000;
            uint256 received = value - fee;

            super._update(from, to, received);

            if (fee > 0) {
                super._update(from, address(0), fee);
            }
        } else {
            super._update(from, to, value);
        }
    }
}

// =====================================================
// 3. PAUSABLE TOKEN
// =====================================================

contract PausableMockERC20 is ERC20 {
    bool public paused;

    constructor() ERC20("Pausable Token", "PAUSE") {}

    function mint(address to, uint256 amount) external {
        _mint(to, amount);
    }

    function setPaused(bool status) external {
        paused = status;
    }

    function _update(
        address from,
        address to,
        uint256 value
    ) internal override {
        if (from != address(0) && to != address(0)) {
            require(!paused, "Token transfers paused");
        }

        super._update(from, to, value);
    }
}

// =====================================================
// 4. TOKEN THAT RETURNS FALSE FROM TRANSFERFROM
// =====================================================

contract FalseReturnERC20 is ERC20 {
    constructor() ERC20("False Return Token", "FALSE") {}

    function mint(address to, uint256 amount) external {
        _mint(to, amount);
    }

    function transferFrom(
        address,
        address,
        uint256
    ) public pure override returns (bool) {
        return false;
    }
}
