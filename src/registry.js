import { readFile } from "node:fs/promises";

const OWNER = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,37}[A-Za-z0-9])?$/;
const REPOSITORY = /^[A-Za-z0-9][A-Za-z0-9_.-]{0,99}$/;

export function validateRegistry(registry) {
  const errors = [];
  if (
    registry === null ||
    typeof registry !== "object" ||
    Array.isArray(registry)
  ) {
    return { errors: ["registry: must be an object"], repositories: [] };
  }

  for (const key of Object.keys(registry)) {
    if (key !== "schemaVersion" && key !== "repositories") {
      errors.push(`registry: unexpected property "${key}"`);
    }
  }
  if (registry.schemaVersion !== 1) {
    errors.push("schemaVersion: must be 1");
  }
  if (!Array.isArray(registry.repositories)) {
    errors.push("repositories: must be an array");
    return { errors, repositories: [] };
  }

  const seen = new Set();
  const repositories = [];
  for (const value of registry.repositories) {
    if (typeof value !== "string" || value.split("/").length !== 2) {
      errors.push(`repositories: invalid GitHub repository "${value}"`);
      continue;
    }
    const [owner, name] = value.split("/");
    if (
      !OWNER.test(owner) ||
      !REPOSITORY.test(name) ||
      name === "." ||
      name === ".." ||
      name.endsWith(".")
    ) {
      errors.push(`repositories: invalid GitHub repository "${value}"`);
      continue;
    }

    const key = value.toLowerCase();
    if (seen.has(key)) {
      errors.push(`repositories: duplicate repository "${value}"`);
      continue;
    }
    seen.add(key);
    repositories.push({ owner, name, fullName: value });
  }

  return { errors, repositories };
}

export async function readRegistry(filePath) {
  let contents;
  try {
    contents = await readFile(filePath, "utf8");
  } catch (error) {
    throw new Error(`Could not read registry ${filePath}: ${error.message}`);
  }

  let registry;
  try {
    registry = JSON.parse(contents);
  } catch (error) {
    throw new Error(`Registry ${filePath} is not valid JSON: ${error.message}`);
  }

  const { errors, repositories } = validateRegistry(registry);
  if (errors.length > 0) {
    throw new Error(`Invalid registry ${filePath}:\n${errors.join("\n")}`);
  }
  return repositories;
}
