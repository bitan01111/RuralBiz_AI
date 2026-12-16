const { expect } = require("chai");

describe("DocumentRegistry", function () {
  it("registers a SHA-256 hash without PII and restricts verification to authorized verifiers", async function () {
    const [owner, entrepreneur, outsider] = await ethers.getSigners();
    const Registry = await ethers.getContractFactory("DocumentRegistry");
    const registry = await Registry.deploy();

    const sampleHash = ethers.keccak256(ethers.toUtf8Bytes("udyam-cert-no-pii"));
    await registry.connect(entrepreneur).registerDocument(sampleHash, "Business Registration");

    const before = await registry.verifyHash(sampleHash);
    expect(before.exists).to.equal(true);
    expect(before.status).to.equal(1n); // Pending

    await expect(
      registry.connect(outsider).updateVerificationStatus(sampleHash, 2, "Unauthorized")
    ).to.be.revertedWith("Not an authorized verifier");

    await registry.connect(owner).updateVerificationStatus(sampleHash, 2, "Verified by Nodal Officer");
    const after = await registry.verifyHash(sampleHash);
    expect(after.status).to.equal(2n); // Verified
  });
});
