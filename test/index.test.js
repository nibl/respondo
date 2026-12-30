import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";

const cliPath = new URL("../src/index.js", import.meta.url);

test("CLI accepts a valid record file and reports invalid JSON with a failure code", async (t) => {
  const directory = await mkdtemp(path.join(tmpdir(), "respondo-test-"));
  t.after(() => rm(directory, { recursive: true, force: true }));

  const validFile = path.join(directory, "valid-post.json");
  await writeFile(
    validFile,
    JSON.stringify({
      schemaVersion: 1,
      id: "valid-post",
      type: "post",
      createdAt: "2026-01-15T10:00:00Z",
      updatedAt: "2026-01-15T10:00:00Z",
      post: {
        url: "https://example.com/post",
        title: "Example",
        author: { name: "Author", url: "https://example.com/about" },
        contentType: "article",
      },
    }),
  );

  const validResult = spawnSync(process.execPath, [cliPath.pathname, validFile], {
    encoding: "utf8",
  });
  assert.equal(validResult.status, 0, validResult.stderr);
  assert.match(validResult.stdout, /Validated 1 record/);

  const invalidFile = path.join(directory, "invalid.json");
  await writeFile(invalidFile, "{");
  const invalidResult = spawnSync(
    process.execPath,
    [cliPath.pathname, invalidFile],
    { encoding: "utf8" },
  );
  assert.equal(invalidResult.status, 1);
  assert.match(invalidResult.stderr, /could not read valid JSON/);
});
