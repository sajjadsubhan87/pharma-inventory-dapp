const hre = require("hardhat");

async function main() {
  const PharmaInventory = await hre.ethers.getContractFactory("PharmaInventory");
  const pharmaInventory = await PharmaInventory.deploy();

  await pharmaInventory.waitForDeployment();

  console.log("PharmaInventory deployed to:", await pharmaInventory.getAddress());
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });