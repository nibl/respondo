import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { validateRecord } from "../src/validate-record.js";

const post = {
  schemaVersion: 1,
  id: "original-post",
  type: "post",
  createdAt: "2026-01-15T10:00:00Z",
  updatedAt: "2026-01-15T10:00:00Z",
  post: {
    url: "https://writer.example.com/posts/open-web",
    title: "Notes on the open web",
    author: {
      name: "Alex Writer",
      url: "https://writer.example.com/about",
    },
    contentType: "article",
  },
};

const response = {
  schemaVersion: 1,
  id: "direct-response",
  type: "response",
  createdAt: "2026-02-01T14:30:00Z",
  updatedAt: "2026-02-01T14:30:00Z",
  originalPost: structuredClone(post.post),
  responsePost: {
    url: "https://reader.example.net/why-links-matter",
    title: "Why links still matter",
    author: {
      name: "Sam Reader",
      url: "https://reader.example.net/about",
    },
    contentType: "blog",
    excerpt: "A direct response to the original post.",
  },
};

test("accepts the checked-in example records", async () => {
  for (const file of [
    new URL("../examples/original-post.json", import.meta.url),
    new URL("../examples/direct-response.json", import.meta.url),
  ]) {
    const record = JSON.parse(await readFile(file, "utf8"));
    assert.deepEqual(validateRecord(record).errors, []);
  }
});

test("rejects invalid metadata, URL protocols, and unsupported properties", () => {
  const invalid = structuredClone(post);
  invalid.schemaVersion = 2;
  invalid.unexpected = true;
  invalid.post.url = "javascript:alert(1)";

  const { errors } = validateRecord(invalid);
  assert.ok(errors.some((error) => error.includes("schemaVersion")));
  assert.ok(errors.some((error) => error.includes("unexpected property")));
  assert.ok(errors.some((error) => error.includes("must use HTTPS")));
});

test("rejects impossible calendar dates", () => {
  const invalid = structuredClone(post);
  invalid.createdAt = "2026-02-30T10:00:00Z";
  assert.ok(
    validateRecord(invalid).errors.some((error) =>
      error.includes("createdAt: must be an ISO 8601 date-time"),
    ),
  );
});

test("limits the response excerpt to 100 words", () => {
  const invalid = structuredClone(response);
  invalid.responsePost.excerpt = Array.from({ length: 101 }, () => "word").join(
    " ",
  );

  assert.ok(
    validateRecord(invalid).errors.some((error) =>
      error.includes("at most 100 words"),
    ),
  );
});

test("detects duplicate IDs and normalized response relationships", () => {
  const relationshipKey = JSON.stringify([
    "https://writer.example.com/posts/open-web",
    "https://reader.example.net/why-links-matter",
  ]);
  const duplicate = structuredClone(response);
  duplicate.id = "different-id";
  duplicate.originalPost.url += "/";
  duplicate.responsePost.url += "?utm_source=example";

  assert.ok(
    validateRecord(post, { recordIds: new Set(["original-post"]) }).errors.some(
      (error) => error.includes("duplicate record ID"),
    ),
  );
  assert.ok(
    validateRecord(duplicate, {
      relationships: new Set([relationshipKey]),
    }).errors.some((error) => error.includes("duplicate original and response")),
  );
});

test("rejects a response pointing to its own URL", () => {
  const invalid = structuredClone(response);
  invalid.responsePost.url = invalid.originalPost.url;
  assert.ok(
    validateRecord(invalid).errors.some((error) =>
      error.includes("must differ from originalPost.url"),
    ),
  );
});
