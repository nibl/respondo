import test from "node:test";
import assert from "node:assert/strict";
import {
  countWords,
  createProposalIssueUrl,
  createResponseRecord,
  slugify,
  validateResponseDraft,
} from "../site/response-builder.js";
import { validateRecord } from "../src/validate-record.js";

const originalPost = {
  url: "https://alice.example/posts/hello",
  title: "Hello from Alice",
  author: {
    name: "Alice",
    url: "https://alice.example/about",
  },
  contentType: "article",
};

const draft = {
  id: "bob-my-response",
  repository: "alice/alice-responses",
  responseUrl: "https://bob.example/posts/reply",
  title: "A response",
  authorName: "Bob",
  authorUrl: "https://bob.example/about",
  contentType: "blog",
  excerpt: "Bob's short response.",
};

test("suggests stable lowercase record IDs and counts words", () => {
  assert.equal(slugify("Bob Reader: A Response!"), "bob-reader-a-response");
  assert.equal(countWords(" one \n two\tthree "), 3);
  assert.equal(countWords("  "), 0);
});

test("validates response drafts and detects duplicate URLs and IDs", () => {
  assert.deepEqual(validateResponseDraft(draft, originalPost), []);

  const duplicate = {
    id: "alice/alice-responses:bob-my-response",
    repository: "alice/alice-responses",
    originalPost,
    responsePost: { url: "https://bob.example/posts/reply" },
  };
  assert.ok(
    validateResponseDraft(draft, originalPost, [duplicate]).some((error) =>
      error.includes("already in the public index"),
    ),
  );
  assert.ok(
    validateResponseDraft(draft, originalPost, [duplicate]).some((error) =>
      error.includes("ID is already used"),
    ),
  );
});

test("rejects unsafe URLs and excerpts over 100 words", () => {
  const invalid = {
    ...draft,
    responseUrl: "javascript:alert(1)",
    excerpt: Array.from({ length: 101 }, () => "word").join(" "),
  };
  const errors = validateResponseDraft(invalid, originalPost);
  assert.ok(errors.some((error) => error.includes("HTTPS URL")));
  assert.ok(errors.some((error) => error.includes("100 words")));
});

test("builds the version 1 relationship record with matching timestamps", () => {
  const now = new Date("2026-12-30T12:00:00Z");
  const record = createResponseRecord(draft, originalPost, now);
  assert.equal(record.id, draft.id);
  assert.equal(record.type, "response");
  assert.equal(record.createdAt, now.toISOString());
  assert.equal(record.updatedAt, now.toISOString());
  assert.equal(record.originalPost.url, originalPost.url);
  assert.equal(record.responsePost.excerpt, draft.excerpt);
  assert.deepEqual(validateRecord(record).errors, []);
});

test("creates a prefilled issue URL carrying the response record", () => {
  const record = createResponseRecord(draft, originalPost);
  const issueUrl = new URL(
    createProposalIssueUrl("alice/alice-responses", record),
  );
  assert.equal(
    issueUrl.pathname,
    "/alice/alice-responses/issues/new",
  );
  assert.equal(
    issueUrl.searchParams.get("title"),
    `Respondo response proposal: ${record.id}`,
  );
  const [marker, json] = issueUrl.searchParams.get("body").split("\n", 2);
  assert.equal(marker, "<!-- respondo-response-proposal:v1 -->");
  assert.deepEqual(JSON.parse(json), record);
});
