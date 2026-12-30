import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { generateIndex } from "../src/build-index.js";
import { validateRegistry } from "../src/registry.js";

async function writeRecord(root, folder, fileName, record) {
  const directory = path.join(root, "records", folder);
  await mkdir(directory, { recursive: true });
  await writeFile(path.join(directory, fileName), JSON.stringify(record));
}

test("registry rejects duplicate and malformed repository identifiers", () => {
  const { errors } = validateRegistry({
    schemaVersion: 1,
    repositories: ["owner/records", "OWNER/RECORDS", "../unsafe"],
  });
  assert.equal(errors.length, 2);
  assert.ok(errors.some((error) => error.includes("duplicate repository")));
  assert.ok(errors.some((error) => error.includes("invalid GitHub repository")));
});

test("builds stable lookups for both sides of each merged relationship", async (t) => {
  const directory = await mkdtemp(path.join(tmpdir(), "respondo-index-"));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const sources = path.join(directory, "sources");
  const repositoryPath = path.join(sources, "owner", "records");
  await mkdir(repositoryPath, { recursive: true });

  const originalPost = {
    url: "https://writer.example.com/posts/open-web/",
    title: "Notes on the open web",
    author: {
      name: "Alex Writer",
      url: "https://writer.example.com/about",
    },
    contentType: "article",
  };
  const responsePost = {
    url: "https://reader.example.net/why-links-matter?utm_source=feed",
    title: "Why links still matter",
    author: {
      name: "Sam Reader",
      url: "https://reader.example.net/about",
    },
    contentType: "blog",
    excerpt: "A direct response to the original post.",
  };

  await writeRecord(repositoryPath, "posts", "open-web.json", {
    schemaVersion: 1,
    id: "open-web",
    type: "post",
    createdAt: "2026-01-15T10:00:00Z",
    updatedAt: "2026-01-15T10:00:00Z",
    post: { ...originalPost, url: "https://writer.example.com/posts/open-web" },
  });
  await writeRecord(repositoryPath, "responses", "why-links.json", {
    schemaVersion: 1,
    id: "why-links",
    type: "response",
    createdAt: "2026-02-01T14:30:00Z",
    updatedAt: "2026-02-01T14:30:00Z",
    originalPost,
    responsePost,
  });

  const repositories = [
    { owner: "owner", name: "records", fullName: "owner/records" },
  ];
  const first = await generateIndex(repositories, sources);
  const second = await generateIndex(repositories, sources);
  const originalKey = "https://writer.example.com/posts/open-web";
  const responseKey = "https://reader.example.net/why-links-matter";

  assert.deepEqual(first, second);
  assert.equal(first.relationships.length, 1);
  assert.equal(first.relationships[0].repository, "owner/records");
  assert.equal(first.posts[originalKey].repository, "owner/records");
  assert.equal(first.posts[originalKey].relationships[0].direction, "original");
  assert.equal(
    first.posts[originalKey].relationships[0].counterpart.excerpt,
    responsePost.excerpt,
  );
  assert.equal(first.posts[responseKey].relationships[0].direction, "response");
  assert.equal(
    first.posts[responseKey].relationships[0].counterpart.title,
    originalPost.title,
  );
});

test("rejects malformed or misplaced records rather than emitting a partial index", async (t) => {
  const directory = await mkdtemp(path.join(tmpdir(), "respondo-invalid-"));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const sources = path.join(directory, "sources");
  const repositoryPath = path.join(sources, "owner", "records");
  await mkdir(path.join(repositoryPath, "records", "unexpected"), {
    recursive: true,
  });
  await writeFile(
    path.join(repositoryPath, "records", "unexpected", "bad.json"),
    JSON.stringify({ schemaVersion: 1, id: "bad", type: "post" }),
  );

  await assert.rejects(
    generateIndex(
      [{ owner: "owner", name: "records", fullName: "owner/records" }],
      sources,
    ),
    /Index build rejected invalid source data/,
  );
});

test("rejects a post URL assigned to more than one author repository", async (t) => {
  const directory = await mkdtemp(path.join(tmpdir(), "respondo-owner-conflict-"));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const sources = path.join(directory, "sources");
  const post = {
    url: "https://example.com/one-post",
    title: "One post",
    author: { name: "Author", url: "https://example.com/about" },
    contentType: "article",
  };
  const record = (id) => ({
    schemaVersion: 1,
    id,
    type: "post",
    createdAt: "2026-01-01T00:00:00Z",
    updatedAt: "2026-01-01T00:00:00Z",
    post,
  });
  await writeRecord(
    path.join(sources, "owner-a", "records"),
    "posts",
    "one-post.json",
    record("one-post"),
  );
  await writeRecord(
    path.join(sources, "owner-b", "records"),
    "posts",
    "one-post.json",
    record("one-post"),
  );

  await assert.rejects(
    generateIndex(
      [
        { owner: "owner-a", name: "records", fullName: "owner-a/records" },
        { owner: "owner-b", name: "records", fullName: "owner-b/records" },
      ],
      sources,
    ),
    /multiple author repositories/,
  );
});
