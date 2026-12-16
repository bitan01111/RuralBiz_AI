const fs = require("fs");
const path = require("path");

async function main() {
  const [deployer] = await hre.ethers.getSigners();
  console.log("Deploying RuralBiz DocumentRegistry with account:", deployer.address);

  const Registry = await hre.ethers.getContractFactory("DocumentRegistry");
  const registry = await Registry.deploy();
  await registry.waitForDeployment();

  const address = await registry.getAddress();
  console.log("DocumentRegistry deployed at:", address);

  const outPath = path.join(__dirname, "..", "deployed-address.json");
  fs.writeFileSync(
    outPath,
    JSON.stringify({ contract: "DocumentRegistry", address, network: hre.network.name }, null, 2)
  );
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
