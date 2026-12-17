// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

/// @title ChainFund
/// @notice Crowdfunding campaigns paid in an ERC-20 token (CFT).
contract ChainFund is ReentrancyGuard {
    using SafeERC20 for IERC20;

    enum Status { Active, Successful, Failed }

    struct Campaign {
        address creator;
        string title;
        string description;
        string imageUrl; // optional image URL/URI (never store raw image bytes on-chain)
        uint256 goal;
        uint256 deadline;
        uint256 totalRaised;
        bool withdrawn; // prevents withdrawing twice
    }

    IERC20 public immutable token;
    uint256 public campaignCount;
    mapping(uint256 => Campaign) private campaigns;
    // campaignId => contributor => amount. Refunds can never exceed this amount.
    mapping(uint256 => mapping(address => uint256)) public contributions;

    event CampaignCreated(uint256 indexed id, address indexed creator, string title, uint256 goal, uint256 deadline);
    event Donated(uint256 indexed id, address indexed donor, uint256 accepted, uint256 requested);
    event Withdrawn(uint256 indexed id, address indexed creator, uint256 amount);
    event Refunded(uint256 indexed id, address indexed contributor, uint256 amount);

    error InvalidToken();
    error EmptyTitle();
    error ZeroGoal();
    error DeadlineInPast();
    error CampaignNotFound();
    error ZeroAmount();
    error CampaignEnded();
    error GoalAlreadyReached();
    error NotCreator();
    error GoalNotReached();
    error AlreadyWithdrawn();
    error CampaignNotFailed();
    error NothingToRefund();

    constructor(IERC20 _token) {
        if (address(_token).code.length == 0) revert InvalidToken(); // rejects address(0) and wallet addresses
        token = _token;
    }

    modifier exists(uint256 id) {
        if (id >= campaignCount) revert CampaignNotFound();
        _;
    }

    function createCampaign(
        string calldata title,
        string calldata description,
        string calldata imageUrl,
        uint256 goal,
        uint256 deadline
    ) external returns (uint256 id) {
        if (!_hasText(title)) revert EmptyTitle();
        if (goal == 0) revert ZeroGoal();
        if (deadline <= block.timestamp) revert DeadlineInPast();

        id = campaignCount++;
        campaigns[id] = Campaign(msg.sender, title, description, imageUrl, goal, deadline, 0, false);
        emit CampaignCreated(id, msg.sender, title, goal, deadline);
    }

    /// @notice Donate CFT. The caller must first approve this contract.
    /// If `amount` would overshoot the goal, only the missing part is taken.
    /// Anyone may donate, including the campaign creator.
    function donate(uint256 id, uint256 amount) external nonReentrant exists(id) returns (uint256 accepted) {
        Campaign storage c = campaigns[id];
        // Checks
        if (amount == 0) revert ZeroAmount();
        if (c.totalRaised >= c.goal) revert GoalAlreadyReached();
        if (block.timestamp >= c.deadline) revert CampaignEnded();

        uint256 remaining = c.goal - c.totalRaised;
        accepted = amount > remaining ? remaining : amount;

        // Effects (state is updated before the external token call)
        c.totalRaised += accepted;
        contributions[id][msg.sender] += accepted;
        emit Donated(id, msg.sender, accepted, amount);

        // Interaction
        token.safeTransferFrom(msg.sender, address(this), accepted);
    }

    /// @notice The creator withdraws everything once the goal is reached (even before the deadline).
    function withdrawFunds(uint256 id) external nonReentrant exists(id) {
        Campaign storage c = campaigns[id];
        if (msg.sender != c.creator) revert NotCreator();
        if (c.totalRaised < c.goal) revert GoalNotReached();
        if (c.withdrawn) revert AlreadyWithdrawn();

        c.withdrawn = true; // set before transfer to block double withdrawal
        emit Withdrawn(id, msg.sender, c.totalRaised);

        token.safeTransfer(msg.sender, c.totalRaised);
    }

    /// @notice A contributor gets back their own contribution if the campaign failed.
    /// Reverts with NothingToRefund if the caller never contributed or already refunded.
    function refund(uint256 id) external nonReentrant exists(id) {
        if (_status(campaigns[id]) != Status.Failed) revert CampaignNotFailed();
        uint256 amount = contributions[id][msg.sender];
        if (amount == 0) revert NothingToRefund();

        contributions[id][msg.sender] = 0; // zeroed before transfer, so it can only be claimed once
        emit Refunded(id, msg.sender, amount);

        token.safeTransfer(msg.sender, amount);
    }

    /// @notice All campaign data plus its current status.
    /// totalRaised is kept after refunds as a record of what was collected.
    function getCampaign(uint256 id)
        external
        view
        exists(id)
        returns (
            address creator,
            string memory title,
            string memory description,
            string memory imageUrl,
            uint256 goal,
            uint256 deadline,
            uint256 totalRaised,
            bool withdrawn,
            Status status
        )
    {
        Campaign storage c = campaigns[id];
        return (
            c.creator,
            c.title,
            c.description,
            c.imageUrl,
            c.goal,
            c.deadline,
            c.totalRaised,
            c.withdrawn,
            _status(c)
        );
    }

    // Successful as soon as the goal is reached; Failed once the deadline passes without it.
    function _status(Campaign storage c) private view returns (Status) {
        if (c.totalRaised >= c.goal) return Status.Successful;
        if (block.timestamp >= c.deadline) return Status.Failed;
        return Status.Active;
    }

    // True if `s` contains at least one visible (non-whitespace) character.
    function _hasText(string calldata s) private pure returns (bool) {
        bytes calldata b = bytes(s);
        for (uint256 i = 0; i < b.length; i++) {
            if (b[i] > 0x20) return true;
        }
        return false;
    }
}

