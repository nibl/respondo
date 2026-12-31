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
  assert.match(source, /sessionStorage\.getItem\(consentKey\)/);
  assert.match(source, /sessionStorage\.setItem\(consentKey, "granted"\)/);
  assert.match(source, /Allow and load for this browsing session/);
  assert.match(source, /Allow and load only once/);
  assert.match(source, /script\.dataset\.respondoConsent === "given"/);
  assert.match(source, /consent\.replaceWith\(loadFrame\(\)\)/);
  assert.doesNotMatch(source, /data-respondo-consent="decline"/);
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
  assert.match(html, /Allow and load for this browsing session/);
  assert.match(html, /Allow and load only once/);
  assert.match(source, /sessionStorage\.setItem\(consentKey, "granted"\)/);
  assert.match(
    source,
    /if \(parameters\.get\("consent"\) === "given" \|\| hasSessionConsent\(\)\)/,
  );
  assert.match(source, /consent\.querySelector\('\[data-choice="session"\]'\)/);
  assert.match(source, /consent\.querySelector\('\[data-choice="once"\]'\)/);
  assert.match(source, /loadWidget\(\);/);
});

test("documented embed remembers session consent before loading GitHub", async () => {
  const readme = await readFile(new URL("../README.md", import.meta.url), "utf8");

  assert.match(readme, /id="respondo-load-session"/);
  assert.match(readme, /id="respondo-load-once"/);
  assert.match(readme, /sessionStorage\.setItem\(consentKey, "granted"\)/);
  assert.match(readme, /if \(sessionStorage\.getItem\(consentKey\) === "granted"\)/);
  assert.match(readme, /script\.src = "https:\/\/nibl\.github\.io\/respondo\/embed\/v1\.js"/);
});
