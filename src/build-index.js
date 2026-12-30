#!/usr/bin/env node
import {
  lstat,
  mkdir,
  readFile,
  readdir,
  stat,
  writeFile,
} from "node:fs/promises";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";
import { normalizeUrl } from "./normalize-url.js";
import { readRegistry } from "./registry.js";
import { validateRecord } from "./validate-record.js";

function parseArguments(args) {
  const options = {
    registry: "registry.json",
    sources: ".build/sources",
    output: "site/data/index.json",
  };
  for (let index = 0; index < args.length; index += 1) {
    const key = args[index];
    if (!["--registry", "--sources", "--output"].includes(key)) {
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

function compareText(left, right) {
  return left < right ? -1 : left > right ? 1 : 0;
}

async function collectJsonFiles(directory) {
  let entries;
  try {
    entries = await readdir(directory, { withFileTypes: true });
  } catch (error) {
    if (error.code === "ENOENT") return [];
    throw error;
  }

  const files = [];
  for (const entry of entries) {
    const entryPath = path.join(directory, entry.name);
    if (entry.isSymbolicLink()) {
      throw new Error(`symbolic links are not allowed in records: ${entryPath}`);
    }
    if (entry.isDirectory()) {
      files.push(...(await collectJsonFiles(entryPath)));
    } else if (entry.isFile() && entry.name.endsWith(".json")) {
      files.push(entryPath);
    }
  }
  return files.sort(compareText);
}

function toPostMetadata(post) {
  return {
    url: post.url,
    title: post.title,
    author: {
      name: post.author.name,
      url: post.author.url,
    },
    contentType: post.contentType,
  };
}

function toResponseMetadata(post) {
  return {
    ...toPostMetadata(post),
    excerpt: post.excerpt,
  };
}

function metadataSignature(post) {
  return JSON.stringify([
    post.title,
    post.author.name,
    normalizeUrl(post.author.url),
    post.contentType,
  ]);
}

export async function generateIndex(repositories, sourcesDirectory) {
  const errors = [];
  const postEntries = new Map();
  const relationships = [];
  const relationshipKeys = new Set();

  function addPost(post, source, repository = null) {
    const key = normalizeUrl(post.url);
    const metadata = toPostMetadata(post);
    const existing = postEntries.get(key);
    if (existing) {
      if (existing.signature !== metadataSignature(post)) {
        errors.push(
          `${source}: conflicting metadata for normalized post URL ${key}`,
        );
        return key;
      }
      if (metadata.url < existing.post.url) existing.post.url = metadata.url;
      if (metadata.author.url < existing.post.author.url) {
        existing.post.author.url = metadata.author.url;
      }
      if (repository && existing.repository && existing.repository !== repository) {
        errors.push(
          `${source}: post URL ${key} is registered in multiple author repositories`,
        );
      } else if (repository) {
        existing.repository = repository;
      }
    } else {
      postEntries.set(key, {
        post: metadata,
        signature: metadataSignature(post),
        repository,
        relationships: [],
      });
    }
    return key;
  }

  for (const { owner, name, fullName } of [...repositories].sort((a, b) =>
    compareText(a.fullName, b.fullName),
  )) {
    const repositoryDirectory = path.join(sourcesDirectory, owner, name);
    try {
      const details = await stat(repositoryDirectory);
      if (!details.isDirectory()) {
        errors.push(`${fullName}: source path is not a directory`);
        continue;
      }
    } catch (error) {
      errors.push(`${fullName}: source checkout is missing (${error.message})`);
      continue;
    }

    const recordsDirectory = path.join(repositoryDirectory, "records");
    let files;
    try {
      const recordsDetails = await lstat(recordsDirectory);
      if (!recordsDetails.isDirectory()) {
        errors.push(`${fullName}: records must be a regular directory`);
        continue;
      }
      files = await collectJsonFiles(recordsDirectory);
    } catch (error) {
      if (error.code === "ENOENT") {
        continue;
      }
      errors.push(
        `${fullName}: could not read records directory (${error.message})`,
      );
      continue;
    }
    const recordIds = new Set();
    for (const file of files) {
      const relativePath = path.relative(recordsDirectory, file);
      let record;
      try {
        record = JSON.parse(await readFile(file, "utf8"));
      } catch (error) {
        errors.push(
          `${fullName}/${relativePath}: could not read valid JSON (${error.message})`,
        );
        continue;
      }

      const expectedFolder =
        record?.type === "post"
          ? "posts"
          : record?.type === "response"
            ? "responses"
            : null;
      const pathParts = relativePath.split(path.sep);
      if (
        expectedFolder === null ||
        pathParts.length !== 2 ||
        pathParts[0] !== expectedFolder
      ) {
        errors.push(
          `${fullName}/${relativePath}: record must be stored directly under records/posts or records/responses to match its type`,
        );
        continue;
      }
      if (
        typeof record.id === "string" &&
        path.basename(file) !== `${record.id}.json`
      ) {
        errors.push(
          `${fullName}/${relativePath}: filename must match the record ID ("${record.id}.json")`,
        );
        continue;
      }

      const validation = validateRecord(record, {
        recordIds,
        relationships: relationshipKeys,
      });
      if (validation.errors.length > 0) {
        errors.push(
          ...validation.errors.map(
            (error) => `${fullName}/${relativePath}: ${error}`,
          ),
        );
        continue;
      }

      recordIds.add(record.id);
      if (validation.relationshipKey) {
        relationshipKeys.add(validation.relationshipKey);
      }

      if (record.type === "post") {
        addPost(record.post, `${fullName}/${relativePath}`, fullName);
        continue;
      }

      const originalKey = addPost(
        record.originalPost,
        `${fullName}/${relativePath}`,
        fullName,
      );
      const responseKey = addPost(
        record.responsePost,
        `${fullName}/${relativePath}`,
      );
      const relationshipId = `${fullName}:${record.id}`;
      const originalPost = toPostMetadata(record.originalPost);
      const responsePost = toResponseMetadata(record.responsePost);
      const relationship = {
        id: relationshipId,
        repository: fullName,
        updatedAt: record.updatedAt,
        originalPost,
        responsePost,
      };

      relationships.push({
        originalKey,
        responseKey,
        value: relationship,
      });
      postEntries.get(originalKey)?.relationships.push({
        id: relationshipId,
        direction: "original",
        counterpart: responsePost,
        counterpartKey: responseKey,
      });
      postEntries.get(responseKey)?.relationships.push({
        id: relationshipId,
        direction: "response",
        counterpart: originalPost,
        counterpartKey: originalKey,
      });
    }
  }

  if (errors.length > 0) {
    throw new Error(`Index build rejected invalid source data:\n${errors.join("\n")}`);
  }

  relationships.sort(
    (left, right) =>
      compareText(left.originalKey, right.originalKey) ||
      compareText(left.responseKey, right.responseKey) ||
      compareText(left.value.id, right.value.id),
  );

  const posts = {};
  for (const key of [...postEntries.keys()].sort(compareText)) {
    const entry = postEntries.get(key);
    entry.relationships.sort(
      (left, right) =>
        compareText(left.counterpartKey, right.counterpartKey) ||
        compareText(left.id, right.id),
    );
    posts[key] = {
      post: entry.post,
      relationships: entry.relationships.map(
        ({ id, direction, counterpart }) => ({ id, direction, counterpart }),
      ),
    };
    if (entry.repository) posts[key].repository = entry.repository;
  }

  return {
    schemaVersion: 1,
    relationships: relationships.map(({ value }) => value),
    posts,
  };
}

export async function buildIndex({ registry, sources, output }) {
  const repositories = await readRegistry(registry);
  const index = await generateIndex(repositories, sources);
  await mkdir(path.dirname(path.resolve(output)), { recursive: true });
  await writeFile(output, `${JSON.stringify(index, null, 2)}\n`);
  return index;
}

if (
  process.argv[1] &&
  path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url))
) {
  try {
    const options = parseArguments(process.argv.slice(2));
    const index = await buildIndex(options);
    console.log(
      `Built index with ${index.relationships.length} relationship${index.relationships.length === 1 ? "" : "s"} and ${Object.keys(index.posts).length} post${Object.keys(index.posts).length === 1 ? "" : "s"}.`,
    );
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
