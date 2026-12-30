const REPOSITORY =
  /^[A-Za-z0-9][A-Za-z0-9-]{0,38}\/[A-Za-z0-9][A-Za-z0-9_.-]{0,99}$/;
const WORKFLOW_PATH = ".github/workflows/response-proposal.yml";
const SCRIPT_PATH = "scripts/propose-response.mjs";

function repositorySegments(repository) {
  if (typeof repository !== "string" || !REPOSITORY.test(repository)) {
    throw new Error("The indexed author repository name is invalid.");
  }
  const [owner, name] = repository.split("/");
  if (name.endsWith(".")) {
    throw new Error("The indexed author repository name is invalid.");
  }
  return [owner, name];
}

function decodeContent(content) {
  if (content.encoding !== "base64" || typeof content.content !== "string") {
    return null;
  }
  const binary = atob(content.content.replace(/\s/gu, ""));
  const bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

async function getRepositoryFile(repository, filePath, defaultBranch, fetchImpl) {
  const [owner, name] = repositorySegments(repository);
  const path = filePath.split("/").map(encodeURIComponent).join("/");
  const url = new URL(
    `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(name)}/contents/${path}`,
  );
  url.searchParams.set("ref", defaultBranch);
  const response = await fetchImpl(url, {
    headers: { Accept: "application/vnd.github+json" },
  });
  if (response.status === 404) return null;
  if (!response.ok) {
    throw new Error(
      `GitHub couldn't verify ${filePath} (HTTP ${response.status}).`,
    );
  }
  return decodeContent(await response.json());
}

export function repositoryActionsSettingsUrl(repository) {
  const [owner, name] = repositorySegments(repository);
  return `https://github.com/${encodeURIComponent(owner)}/${encodeURIComponent(name)}/settings/actions`;
}

export async function inspectResponseRepository(repository, fetchImpl = fetch) {
  const [owner, name] = repositorySegments(repository);
  const url = `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(name)}`;
  const response = await fetchImpl(url, {
    headers: { Accept: "application/vnd.github+json" },
  });
  if (response.status === 404) {
    throw new Error("GitHub couldn't find this public author repository.");
  }
  if (!response.ok) {
    throw new Error(
      `GitHub couldn't check this repository (HTTP ${response.status}).`,
    );
  }

  const metadata = await response.json();
  if (
    typeof metadata.full_name !== "string" ||
    metadata.full_name.toLowerCase() !== repository.toLowerCase() ||
    metadata.private ||
    metadata.archived
  ) {
    throw new Error("This public author repository is unavailable for proposals.");
  }
  if (
    typeof metadata.default_branch !== "string" ||
    metadata.default_branch.length === 0
  ) {
    throw new Error("GitHub couldn't identify the repository's default branch.");
  }

  const [workflow, script] = await Promise.all([
    getRepositoryFile(repository, WORKFLOW_PATH, metadata.default_branch, fetchImpl),
    getRepositoryFile(repository, SCRIPT_PATH, metadata.default_branch, fetchImpl),
  ]);
  const checks = [
    {
      label: "GitHub Issues are enabled",
      ready: metadata.has_issues === true,
      problem: "Enable Issues in Settings > General > Features.",
    },
    {
      label: "Pull requests are enabled",
      ready: metadata.has_pull_requests !== false,
      problem: "Enable pull requests in the repository's GitHub settings.",
    },
    {
      label: "The response proposal workflow is installed",
      ready:
        typeof workflow === "string" &&
        workflow.includes("name: Create response proposal pull request") &&
        workflow.includes("contents: write") &&
        workflow.includes("issues: write") &&
        workflow.includes("pull-requests: write"),
      problem:
        "Update this repository from the latest Respondo author template to install the proposal workflow.",
    },
    {
      label: "The workflow's proposal processor is installed",
      ready:
        typeof script === "string" &&
        script.includes("respondo-response-proposal:v1") &&
        script.includes("validateResponseProposal"),
      problem:
        "The proposal processor is missing or outdated; update this repository from the latest Respondo author template.",
    },
  ];

  return {
    checks,
    ready: checks.every((check) => check.ready),
    settingsUrl: repositoryActionsSettingsUrl(repository),
  };
}
