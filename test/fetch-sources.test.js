import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fetchSources } from "../src/fetch-sources.js";

test("fetcher accepts an empty registry without requiring credentials", async (t) => {
  const directory = await mkdtemp(path.join(tmpdir(), "respondo-fetch-"));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const registry = path.join(directory, "registry.json");
  const output = path.join(directory, "sources");
  await writeFile(
    registry,
    JSON.stringify({ schemaVersion: 1, repositories: [] }),
  );

  await fetchSources({ registry, output });
  assert.deepEqual(await readdir(output), []);
});
