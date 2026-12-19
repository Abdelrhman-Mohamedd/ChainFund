// Human-readable ABIs covering all functions, events, and 25 custom errors of both contracts.

export const TOKEN_ABI = [
  "function owner() view returns (address)",
  "function symbol() view returns (string)",
  "function balanceOf(address account) view returns (uint256)",
  "function allowance(address owner, address spender) view returns (uint256)",
  "function approve(address spender, uint256 amount) returns (bool)",
  "function mint(address to, uint256 amount)",

  "error ERC20InsufficientBalance(address sender, uint256 balance, uint256 needed)",
  "error ERC20InsufficientAllowance(address spender, uint256 allowance, uint256 needed)",
  "error ERC20InvalidApprover(address approver)",
  "error ERC20InvalidReceiver(address receiver)",
  "error ERC20InvalidSender(address sender)",
  "error ERC20InvalidSpender(address spender)",
  "error OwnableInvalidOwner(address owner)",
  "error OwnableUnauthorizedAccount(address account)",
  "error ZeroAddress()",
  "error ZeroAmount()",
];

export const CHAINFUND_ABI = [
  "function campaignCount() view returns (uint256)",
  "function contributions(uint256 id, address contributor) view returns (uint256)",
  "function getCampaign(uint256 id) view returns (address creator, string title, string description, string imageUrl, uint256 goal, uint256 deadline, uint256 totalRaised, bool withdrawn, uint8 status)",
  "function createCampaign(string title, string description, string imageUrl, uint256 goal, uint256 deadline) returns (uint256)",
  "function donate(uint256 id, uint256 amount) returns (uint256)",
  "function withdrawFunds(uint256 id)",
  "function refund(uint256 id)",

  "event CampaignCreated(uint256 indexed id, address indexed creator, string title, uint256 goal, uint256 deadline)",
  "event Donated(uint256 indexed id, address indexed donor, uint256 accepted, uint256 requested)",
  "event Withdrawn(uint256 indexed id, address indexed creator, uint256 amount)",
  "event Refunded(uint256 indexed id, address indexed contributor, uint256 amount)",

  "error InvalidToken()",
  "error EmptyTitle()",
  "error ZeroGoal()",
  "error DeadlineInPast()",
  "error CampaignNotFound()",
  "error ZeroAmount()",
  "error CampaignEnded()",
  "error GoalAlreadyReached()",
  "error NotCreator()",
  "error GoalNotReached()",
  "error AlreadyWithdrawn()",
  "error CampaignNotFailed()",
  "error NothingToRefund()",
  "error ReentrancyGuardReentrantCall()",
  "error SafeERC20FailedOperation(address token)",
];

