const { expect } = require("chai");
const { ethers } = require("hardhat");
const { loadFixture, time } = require("@nomicfoundation/hardhat-toolbox/network-helpers");

const cft = (n) => ethers.parseUnits(String(n), 18);
const GOAL = cft(1000);
const WEEK = 7 * 24 * 60 * 60;
const Status = { Active: 0n, Successful: 1n, Failed: 2n };

// Admin deploys both contracts, mints 2,000 CFT to Alice, Bob and Charlie,
// and they approve ChainFund. Alice creates campaign 0 with a 1,000 CFT goal.
// Dave has no tokens and no approval.
async function deployFixture() {
  const [admin, alice, bob, charlie, dave] = await ethers.getSigners();
  const token = await ethers.deployContract("ChainFundToken");
  const fund = await ethers.deployContract("ChainFund", [token]);

  for (const user of [alice, bob, charlie]) {
    await token.mint(user, cft(2000));
    await token.connect(user).approve(fund, ethers.MaxUint256);
  }

  const deadline = (await time.latest()) + WEEK;
  await fund.connect(alice).createCampaign("Solar Panels", "Panels for the lab", "https://example.com/solar.jpg", GOAL, deadline);

  return { token, fund, admin, alice, bob, charlie, dave, deadline };
}

describe("ChainFundToken", function () {
  it("has the right name, symbol and owner", async function () {
    const { token, admin } = await loadFixture(deployFixture);
    expect(await token.name()).to.equal("ChainFund Token");
    expect(await token.symbol()).to.equal("CFT");
    expect(await token.owner()).to.equal(admin.address);
  });

  it("lets the owner mint", async function () {
    const { token, dave } = await loadFixture(deployFixture);
    await token.mint(dave, cft(5));
    expect(await token.balanceOf(dave)).to.equal(cft(5));
  });

  it("rejects mint from a non-owner", async function () {
    const { token, bob } = await loadFixture(deployFixture);
    await expect(token.connect(bob).mint(bob, cft(1)))
      .to.be.revertedWithCustomError(token, "OwnableUnauthorizedAccount")
      .withArgs(bob.address);
  });

  it("rejects mint to the zero address or of zero tokens", async function () {
    const { token, bob } = await loadFixture(deployFixture);
    await expect(token.mint(ethers.ZeroAddress, cft(1))).to.be.revertedWithCustomError(token, "ZeroAddress");
    await expect(token.mint(bob, 0)).to.be.revertedWithCustomError(token, "ZeroAmount");
  });
});

describe("ChainFund", function () {
  describe("deployment", function () {
    it("rejects address(0) or a non-contract address as the token", async function () {
      const [, alice] = await ethers.getSigners();
      const ChainFund = await ethers.getContractFactory("ChainFund");
      await expect(ChainFund.deploy(ethers.ZeroAddress)).to.be.revertedWithCustomError(ChainFund, "InvalidToken");
      await expect(ChainFund.deploy(alice.address)).to.be.revertedWithCustomError(ChainFund, "InvalidToken");
    });
  });

  describe("createCampaign", function () {
    it("creates a campaign with valid data", async function () {
      const { fund, alice, deadline } = await loadFixture(deployFixture);
      const nextDeadline = deadline + 1;
      const img = "https://example.com/books.png";
      await expect(fund.connect(alice).createCampaign("Books", "Library books", img, GOAL, nextDeadline))
        .to.emit(fund, "CampaignCreated")
        .withArgs(1, alice.address, "Books", GOAL, nextDeadline);

      const c = await fund.getCampaign(1);
      expect(c.creator).to.equal(alice.address);
      expect(c.title).to.equal("Books");
      expect(c.description).to.equal("Library books");
      expect(c.imageUrl).to.equal(img);
      expect(c.goal).to.equal(GOAL);
      expect(c.deadline).to.equal(nextDeadline);
      expect(c.totalRaised).to.equal(0);
      expect(c.withdrawn).to.equal(false);
      expect(c.status).to.equal(Status.Active);
      expect(await fund.campaignCount()).to.equal(2);
    });

    it("rejects an empty or whitespace-only title, a zero goal and a past deadline", async function () {
      const { fund, deadline } = await loadFixture(deployFixture);
      const now = await time.latest();
      await expect(fund.createCampaign("", "d", "", GOAL, deadline)).to.be.revertedWithCustomError(fund, "EmptyTitle");
      await expect(fund.createCampaign("   \t\n ", "d", "", GOAL, deadline)).to.be.revertedWithCustomError(fund, "EmptyTitle");
      await expect(fund.createCampaign("t", "d", "", 0, deadline)).to.be.revertedWithCustomError(fund, "ZeroGoal");
      await expect(fund.createCampaign("t", "d", "", GOAL, now)).to.be.revertedWithCustomError(fund, "DeadlineInPast");
    });

    it("rejects an unknown campaign id", async function () {
      const { fund, bob } = await loadFixture(deployFixture);
      await expect(fund.getCampaign(99)).to.be.revertedWithCustomError(fund, "CampaignNotFound");
      await expect(fund.connect(bob).donate(99, cft(1))).to.be.revertedWithCustomError(fund, "CampaignNotFound");
      await expect(fund.connect(bob).withdrawFunds(99)).to.be.revertedWithCustomError(fund, "CampaignNotFound");
      await expect(fund.connect(bob).refund(99)).to.be.revertedWithCustomError(fund, "CampaignNotFound");
    });
  });

  describe("donate", function () {
    it("records a donation and moves the tokens", async function () {
      const { token, fund, bob } = await loadFixture(deployFixture);
      await expect(fund.connect(bob).donate(0, cft(400)))
        .to.emit(fund, "Donated")
        .withArgs(0, bob.address, cft(400), cft(400));

      expect((await fund.getCampaign(0)).totalRaised).to.equal(cft(400));
      expect(await fund.contributions(0, bob)).to.equal(cft(400));
      expect(await token.balanceOf(fund)).to.equal(cft(400));
      expect(await token.balanceOf(bob)).to.equal(cft(1600));
    });

    it("lets the creator donate to their own campaign", async function () {
      const { fund, alice } = await loadFixture(deployFixture);
      await fund.connect(alice).donate(0, cft(10));
      expect(await fund.contributions(0, alice)).to.equal(cft(10));
    });

    it("caps an overshooting donation at the amount needed", async function () {
      const { token, fund, bob, charlie } = await loadFixture(deployFixture);
      await fund.connect(bob).donate(0, cft(900));

      await expect(fund.connect(charlie).donate(0, cft(500)))
        .to.emit(fund, "Donated")
        .withArgs(0, charlie.address, cft(100), cft(500));

      expect(await token.balanceOf(charlie)).to.equal(cft(1900)); // only 100 left the wallet
      expect(await fund.contributions(0, charlie)).to.equal(cft(100));
      const c = await fund.getCampaign(0);
      expect(c.totalRaised).to.equal(GOAL);
      expect(c.status).to.equal(Status.Successful);
    });

    it("rejects donations after the goal is reached", async function () {
      const { fund, bob, charlie } = await loadFixture(deployFixture);
      await fund.connect(bob).donate(0, GOAL);
      await expect(fund.connect(charlie).donate(0, cft(1))).to.be.revertedWithCustomError(fund, "GoalAlreadyReached");
    });

    it("rejects a zero donation", async function () {
      const { fund, bob } = await loadFixture(deployFixture);
      await expect(fund.connect(bob).donate(0, 0)).to.be.revertedWithCustomError(fund, "ZeroAmount");
    });

    it("rejects a donation without approval or without enough tokens", async function () {
      const { token, fund, dave } = await loadFixture(deployFixture);
      await token.mint(dave, cft(50)); // has tokens, no approval
      await expect(fund.connect(dave).donate(0, cft(10))).to.be.revertedWithCustomError(token, "ERC20InsufficientAllowance");

      await token.connect(dave).approve(fund, cft(500)); // approved, but only 50 CFT
      await expect(fund.connect(dave).donate(0, cft(100))).to.be.revertedWithCustomError(token, "ERC20InsufficientBalance");
    });

    it("rejects a donation after the deadline", async function () {
      const { fund, bob, deadline } = await loadFixture(deployFixture);
      await time.increaseTo(deadline + 60);
      await expect(fund.connect(bob).donate(0, cft(1))).to.be.revertedWithCustomError(fund, "CampaignEnded");
    });
  });

  describe("exact deadline", function () {
    it("accepts a donation at deadline - 1", async function () {
      const { fund, bob, deadline } = await loadFixture(deployFixture);
      await time.setNextBlockTimestamp(deadline - 1);
      await expect(fund.connect(bob).donate(0, cft(1))).to.emit(fund, "Donated");
    });

    it("rejects a donation exactly at the deadline", async function () {
      const { fund, bob, deadline } = await loadFixture(deployFixture);
      await time.setNextBlockTimestamp(deadline);
      await expect(fund.connect(bob).donate(0, cft(1))).to.be.revertedWithCustomError(fund, "CampaignEnded");
    });

    it("is Active at deadline - 1 and Failed exactly at the deadline", async function () {
      const { fund, bob, deadline } = await loadFixture(deployFixture);
      await fund.connect(bob).donate(0, cft(300));

      await time.increaseTo(deadline - 1); // latest block is at deadline - 1
      expect((await fund.getCampaign(0)).status).to.equal(Status.Active);

      await time.increaseTo(deadline); // latest block is exactly at the deadline
      expect((await fund.getCampaign(0)).status).to.equal(Status.Failed);
    });

    it("allows a refund exactly at the deadline", async function () {
      const { fund, bob, deadline } = await loadFixture(deployFixture);
      await fund.connect(bob).donate(0, cft(300));
      await time.setNextBlockTimestamp(deadline);
      await expect(fund.connect(bob).refund(0)).to.emit(fund, "Refunded").withArgs(0, bob.address, cft(300));
    });
  });

  describe("withdrawFunds", function () {
    it("lets the creator withdraw once the goal is reached", async function () {
      const { token, fund, alice, bob, charlie } = await loadFixture(deployFixture);
      await fund.connect(bob).donate(0, cft(400));
      await fund.connect(charlie).donate(0, cft(600));

      await expect(fund.connect(alice).withdrawFunds(0))
        .to.emit(fund, "Withdrawn")
        .withArgs(0, alice.address, GOAL);

      expect(await token.balanceOf(alice)).to.equal(cft(3000));
      expect(await token.balanceOf(fund)).to.equal(0);
      expect((await fund.getCampaign(0)).withdrawn).to.equal(true);
    });

    it("rejects withdrawal before the goal is reached", async function () {
      const { fund, alice, bob } = await loadFixture(deployFixture);
      await fund.connect(bob).donate(0, cft(999));
      await expect(fund.connect(alice).withdrawFunds(0)).to.be.revertedWithCustomError(fund, "GoalNotReached");
    });

    it("rejects withdrawal by someone other than the creator", async function () {
      const { fund, bob } = await loadFixture(deployFixture);
      await fund.connect(bob).donate(0, GOAL);
      await expect(fund.connect(bob).withdrawFunds(0)).to.be.revertedWithCustomError(fund, "NotCreator");
    });

    it("rejects a second withdrawal", async function () {
      const { fund, alice, bob } = await loadFixture(deployFixture);
      await fund.connect(bob).donate(0, GOAL);
      await fund.connect(alice).withdrawFunds(0);
      await expect(fund.connect(alice).withdrawFunds(0)).to.be.revertedWithCustomError(fund, "AlreadyWithdrawn");
    });
  });

  describe("refund", function () {
    it("refunds each contributor their own amount after a failed campaign", async function () {
      const { token, fund, bob, charlie, deadline } = await loadFixture(deployFixture);
      await fund.connect(bob).donate(0, cft(100));
      await fund.connect(charlie).donate(0, cft(200));
      await time.increaseTo(deadline + 1);

      await expect(fund.connect(bob).refund(0)).to.emit(fund, "Refunded").withArgs(0, bob.address, cft(100));
      await expect(fund.connect(charlie).refund(0)).to.emit(fund, "Refunded").withArgs(0, charlie.address, cft(200));

      expect(await token.balanceOf(bob)).to.equal(cft(2000));
      expect(await token.balanceOf(charlie)).to.equal(cft(2000));
      expect(await fund.contributions(0, bob)).to.equal(0);
      expect(await token.balanceOf(fund)).to.equal(0);
    });

    it("rejects a refund before the deadline", async function () {
      const { fund, bob } = await loadFixture(deployFixture);
      await fund.connect(bob).donate(0, cft(100));
      await expect(fund.connect(bob).refund(0)).to.be.revertedWithCustomError(fund, "CampaignNotFailed");
    });

    it("rejects a refund when the campaign succeeded", async function () {
      const { fund, bob, deadline } = await loadFixture(deployFixture);
      await fund.connect(bob).donate(0, GOAL);
      await time.increaseTo(deadline + 1);
      await expect(fund.connect(bob).refund(0)).to.be.revertedWithCustomError(fund, "CampaignNotFailed");
    });

    it("rejects a refund with no contribution", async function () {
      const { fund, dave, deadline } = await loadFixture(deployFixture);
      await time.increaseTo(deadline + 1);
      await expect(fund.connect(dave).refund(0)).to.be.revertedWithCustomError(fund, "NothingToRefund");
    });

    it("rejects claiming the same refund twice", async function () {
      const { fund, bob, deadline } = await loadFixture(deployFixture);
      await fund.connect(bob).donate(0, cft(100));
      await time.increaseTo(deadline + 1);
      await fund.connect(bob).refund(0);
      await expect(fund.connect(bob).refund(0)).to.be.revertedWithCustomError(fund, "NothingToRefund");
    });
  });
});
