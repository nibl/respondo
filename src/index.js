#!/usr/bin/env node
import { readdir, readFile, stat } from "node:fs/promises";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";
import { validateRecord } from "./validate-record.js";

async function collectJsonFiles(inputPath) {
  const details = await stat(inputPath);
  if (details.isFile()) {
    return inputPath.endsWith(".json") ? [inputPath] : [];
  }
  if (!details.isDirectory()) {
    throw new Error(`Input is not a file or directory: ${inputPath}`);
  }

  const entries = await readdir(inputPath, { withFileTypes: true });
  const nested = await Promise.all(
    entries
      .filter((entry) => !entry.name.startsWith("."))
      .map((entry) => collectJsonFiles(path.join(inputPath, entry.name))),
  );
  return nested.flat().sort();
}

async function main() {
  const inputs = process.argv.slice(2);
  if (inputs.length === 0) {
    inputs.push(fileURLToPath(new URL("../examples/", import.meta.url)));
  }

  let files;
  try {
    const collected = await Promise.all(inputs.map(collectJsonFiles));
    files = [...new Set(collected.flat())].sort();
  } catch (error) {
    console.error(`Input error: ${error.message}`);
    return 2;
  }

  if (files.length === 0) {
    console.error("No JSON record files found in the provided input.");
    return 2;
  }

  const recordIds = new Set();
  const relationships = new Set();
  const failures = [];

  for (const file of files) {
    let record;
    try {
      record = JSON.parse(await readFile(file, "utf8"));
    } catch (error) {
      failures.push(`${file}: could not read valid JSON (${error.message})`);
      continue;
    }

    if (
      record &&
      typeof record.id === "string" &&
      path.basename(file) !== `${record.id}.json`
    ) {
      failures.push(
        `${file}: filename must match the record ID ("${record.id}.json")`,
      );
      continue;
    }

    const { errors, relationshipKey } = validateRecord(record, {
      recordIds,
      relationships,
    });
    if (errors.length > 0) {
      failures.push(...errors.map((error) => `${file}: ${error}`));
      continue;
    }

    recordIds.add(record.id);
    if (relationshipKey) relationships.add(relationshipKey);
  }

  if (failures.length > 0) {
    console.error(failures.join("\n"));
    return 1;
  }

  console.log(`Validated ${files.length} record${files.length === 1 ? "" : "s"}.`);
  return 0;
}

main()
  .then((exitCode) => {
    process.exitCode = exitCode;
  })
  .catch((error) => {
    console.error(`Validation failed: ${error.message}`);
    process.exitCode = 1;
  });
