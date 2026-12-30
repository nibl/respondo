#!/usr/bin/env node
import { execFile } from "node:child_process";
import { mkdir, readdir } from "node:fs/promises";
import path from "node:path";
import process from "node:process";
import { promisify } from "node:util";
import { fileURLToPath } from "node:url";
import { readRegistry } from "./registry.js";

const execFileAsync = promisify(execFile);

function parseArguments(args) {
  const options = { registry: "registry.json", output: ".build/sources" };
  for (let index = 0; index < args.length; index += 1) {
    const key = args[index];
    if (key !== "--registry" && key !== "--output") {
      throw new Error(`Unknown option: ${key}`);
    }
    const value = args[index + 1];
    if (!value || value.startsWith("--")) {
      throw new Error(`Missing value for ${key}`);
    }
    options[key.slice(2)] = value;
    index += 1;
  }
  return options;
}

export async function fetchSources({ registry, output }) {
  const repositories = await readRegistry(registry);
  const outputPath = path.resolve(output);
  await mkdir(outputPath, { recursive: true });
  const existing = await readdir(outputPath);
  if (existing.length > 0) {
    throw new Error(`Source output directory must be empty: ${outputPath}`);
  }

  for (const { owner, name, fullName } of repositories.sort((a, b) =>
    a.fullName.localeCompare(b.fullName),
  )) {
    const destination = path.join(outputPath, owner, name);
    await mkdir(path.dirname(destination), { recursive: true });
    const remote = `https://github.com/${owner}/${name}.git`;
    try {
      await execFileAsync(
        "git",
        ["clone", "--depth=1", "--no-tags", "--", remote, destination],
        { maxBuffer: 1024 * 1024 },
      );
    } catch (error) {
      const details = error.stderr?.trim() || error.message;
      throw new Error(
        `Could not clone public repository ${fullName}: ${details}`,
      );
    }
    console.log(`Fetched ${fullName}`);
  }
}

if (
  process.argv[1] &&
  path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url))
) {
  let options;
  try {
    options = parseArguments(process.argv.slice(2));
    await fetchSources(options);
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
