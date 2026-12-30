#!/usr/bin/env node
import process from "node:process";
import { readRegistry } from "./registry.js";

async function main() {
  const [registryPath = "registry.json", ...extraArgs] = process.argv.slice(2);
  if (extraArgs.length > 0) {
    console.error("Usage: node src/validate-registry.js [registry.json]");
    process.exitCode = 2;
    return;
  }

  try {
    const repositories = await readRegistry(registryPath);
    console.log(
      `Validated registry with ${repositories.length} ${repositories.length === 1 ? "repository" : "repositories"}.`,
    );
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}

main();
