import test from "node:test";
import assert from "node:assert/strict";
import {
  inspectResponseRepository,
  repositoryActionsSettingsUrl,
} from "../site/repository-readiness.js";

const repository = "alice/alice-responses";
const workflow = [
  "name: Create response proposal pull request",
  "permissions:",
  "  contents: write",
  "  issues: write",
  "  pull-requests: write",
].join("\n");
const script = [
  'const PROPOSAL_MARKER = "<!-- respondo-response-proposal:v1 -->";',
  "export async function validateResponseProposal() {}",
].join("\n");

function jsonResponse(body, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  };
}

function encodedFile(content) {
  return {
    type: "file",
    encoding: "base64",
    content: Buffer.from(content).toString("base64"),
  };
}

function createFetch({ hasIssues = true, workflowContent = workflow } = {}) {
  return async (input) => {
    const url = new URL(input);
    if (url.pathname === "/repos/alice/alice-responses") {
      return jsonResponse({
        full_name: repository,
        default_branch: "main",
        has_issues: hasIssues,
        has_pull_requests: true,
        archived: false,
        private: false,
      });
    }
    if (url.pathname.endsWith("/contents/.github/workflows/response-proposal.yml")) {
      return workflowContent
        ? jsonResponse(encodedFile(workflowContent))
        : jsonResponse({ message: "Not Found" }, 404);
    }
    if (url.pathname.endsWith("/contents/scripts/propose-response.mjs")) {
      return jsonResponse(encodedFile(script));
    }
    throw new Error(`Unexpected request: ${url.href}`);
  };
}

test("checks repository issues and the installed response automation", async () => {
  const readiness = await inspectResponseRepository(repository, createFetch());
  assert.equal(readiness.ready, true);
  assert.ok(readiness.checks.every((check) => check.ready));
  assert.equal(
    readiness.settingsUrl,
    "https://github.com/alice/alice-responses/settings/actions",
  );
  assert.equal(
    repositoryActionsSettingsUrl(repository),
    readiness.settingsUrl,
  );
});

test("reports disabled issues and missing or outdated workflow files", async () => {
  const issuesDisabled = await inspectResponseRepository(
    repository,
    createFetch({ hasIssues: false }),
  );
  assert.equal(issuesDisabled.ready, false);
  assert.match(issuesDisabled.checks[0].problem, /Enable Issues/);

  const workflowMissing = await inspectResponseRepository(
    repository,
    createFetch({ workflowContent: null }),
  );
  assert.equal(workflowMissing.ready, false);
  assert.equal(
    workflowMissing.checks.find((check) =>
      check.label.includes("proposal workflow"),
    ).ready,
    false,
  );
});
