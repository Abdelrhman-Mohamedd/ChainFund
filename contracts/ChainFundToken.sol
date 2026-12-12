// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";

/// @title ChainFund Token (CFT)
/// @notice Test ERC-20 token that users donate to ChainFund campaigns.
/// transfer, approve, transferFrom and balanceOf come from OpenZeppelin ERC20.
contract ChainFundToken is ERC20, Ownable {
    error ZeroAddress();
    error ZeroAmount();

    // The deployer becomes the owner (administrator).
    constructor() ERC20("ChainFund Token", "CFT") Ownable(msg.sender) {}

    /// @notice Only the administrator can create test tokens.
    function mint(address to, uint256 amount) external onlyOwner {
        if (to == address(0)) revert ZeroAddress();
        if (amount == 0) revert ZeroAmount();
        _mint(to, amount);
    }
}

