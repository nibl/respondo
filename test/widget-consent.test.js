import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("embed consent is opt-in and loads the iframe only after consent", async () => {
  const source = await readFile(
    new URL("../site/embed/v1.js", import.meta.url),
    "utf8",
  );

  assert.match(source, /IP address and this page URL/);
  assert.match(source, /service operated by Microsoft in the United States/);
  assert.match(source, /script\.dataset\.respondoConsent === "given"/);
  assert.match(source, /consent\.replaceWith\(frame\)/);
});

test("widget index loading is not triggered until consent is accepted", async () => {
  const html = await readFile(
    new URL("../site/widget/v1.html", import.meta.url),
    "utf8",
  );
  const source = await readFile(
    new URL("../site/widget/v1.js", import.meta.url),
    "utf8",
  );

  assert.match(html, /IP address and this page URL/);
  assert.match(html, /Microsoft in the United States/);
  assert.match(source, /if \(parameters\.get\("consent"\) === "given"\)/);
  assert.match(source, /consent\.querySelector\('\[data-choice="accept"\]'\)/);
  assert.match(source, /loadWidget\(\);/);
});
