import test from "node:test";
import assert from "node:assert/strict";
import { normalizeUrl } from "../src/normalize-url.js";

test("removes trailing slashes from non-root paths", () => {
  assert.equal(
    normalizeUrl("https://example.com/posts/one///"),
    "https://example.com/posts/one",
  );
  assert.equal(normalizeUrl("https://example.com/"), "https://example.com/");
});

test("removes tracking parameters and preserves other query parameters", () => {
  assert.equal(
    normalizeUrl(
      "https://example.com/post?keep=1&utm_source=test&FBCLID=abc&keep=2",
    ),
    "https://example.com/post?keep=1&keep=2",
  );
});

test("preserves www, meaningful query parameters, and fragments", () => {
  assert.equal(
    normalizeUrl("https://www.example.com/post?id=1#comments"),
    "https://www.example.com/post?id=1#comments",
  );
  assert.notEqual(
    normalizeUrl("https://www.example.com/post"),
    normalizeUrl("https://example.com/post"),
  );
  assert.notEqual(
    normalizeUrl("https://example.com/post?id=1"),
    normalizeUrl("https://example.com/post?id=2"),
  );
});

test("rejects unsafe, malformed, or credentialed URLs", () => {
  for (const value of [
    "http://example.com/post",
    "javascript:alert(1)",
    "not a URL",
    "https://user:pass@example.com/post",
  ]) {
    assert.throws(() => normalizeUrl(value), TypeError);
  }
});
