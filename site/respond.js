import { normalizeUrl } from "./normalize-url.js";
import {
  countWords,
  createProposalIssueUrl,
  createResponseRecord,
  slugify,
  validateResponseDraft,
} from "./response-builder.js";
import {
  inspectResponseRepository,
  repositoryActionsSettingsUrl,
} from "./repository-readiness.js";

const lookupStatus = document.querySelector("#lookup-status");
const originalUrlInput = document.querySelector("#original-url");
const summary = document.querySelector("#original-summary");
const responseForm = document.querySelector("#response-form");
const result = document.querySelector("#result");
const repositorySetup = document.querySelector("#repository-setup");
const setupStatus = document.querySelector("#setup-status");
const setupChecks = document.querySelector("#setup-checks");
const setupRetry = document.querySelector("#setup-retry");
const actionsSettingsLink = document.querySelector("#actions-settings-link");
const ownerGuidance = document.querySelector("#owner-guidance");
const actionsPermissionConfirmed = document.querySelector(
  "#actions-permission-confirmed",
);
const ownerConfirmation = document.querySelector("#owner-confirmation");
const formError = document.querySelector("#form-error");
const recordIdInput = document.querySelector("#record-id");
const authorNameInput = document.querySelector("#author-name");
const titleInput = document.querySelector("#response-title");
const excerptInput = document.querySelector("#excerpt");
const wordCount = document.querySelector("#word-count");
let index;
let originalPost;
let targetRepository;
let recordIdWasEdited = false;
let setupReady = false;
let setupRequest = 0;

function setLookupStatus(message, isError = false) {
  lookupStatus.textContent = message;
  lookupStatus.classList.toggle("error", isError);
}

function updateSuggestedId() {
  if (recordIdWasEdited) {
    result.hidden = true;
    return;
  }
  recordIdInput.value = slugify(
    `${authorNameInput.value} ${titleInput.value}`.trim(),
  );
  result.hidden = true;
}

function updateWordCount() {
  const words = countWords(excerptInput.value);
  wordCount.textContent = `${words} of 100 words`;
  wordCount.classList.toggle("error", words > 100);
  result.hidden = true;
}

function resetRepositorySetup() {
  setupRequest += 1;
  setupReady = false;
  repositorySetup.hidden = true;
  responseForm.hidden = true;
  result.hidden = true;
  setupChecks.replaceChildren();
  setupRetry.hidden = true;
  ownerConfirmation.hidden = true;
  ownerGuidance.hidden = true;
  actionsPermissionConfirmed.checked = false;
}

async function checkRepositorySetup(repository) {
  const request = ++setupRequest;
  repositorySetup.hidden = false;
  responseForm.hidden = true;
  result.hidden = true;
  setupStatus.textContent = "Checking the repository's public setup...";
  setupStatus.classList.remove("error");
  setupChecks.replaceChildren();
  ownerConfirmation.hidden = true;
  ownerGuidance.hidden = true;
  setupRetry.hidden = true;
  actionsPermissionConfirmed.checked = false;
  actionsSettingsLink.href = repositoryActionsSettingsUrl(repository);

  try {
    const readiness = await inspectResponseRepository(repository);
    if (request !== setupRequest) return;
    for (const check of readiness.checks) {
      const item = document.createElement("li");
      item.textContent = check.ready
        ? `Ready: ${check.label}.`
        : `Not ready: ${check.problem}`;
      setupChecks.append(item);
    }

    setupReady = readiness.ready;
    if (setupReady) {
      setupStatus.textContent =
        "The public setup checks passed. One repository setting needs the owner's confirmation.";
      ownerGuidance.hidden = false;
      ownerConfirmation.hidden = false;
    } else {
      setupStatus.textContent =
        "This repository isn't ready to accept response proposals yet.";
      setupStatus.classList.add("error");
      setupRetry.hidden = false;
    }
  } catch (error) {
    if (request !== setupRequest) return;
    setupReady = false;
    setupStatus.textContent = error.message;
    setupStatus.classList.add("error");
    setupRetry.hidden = false;
  }
}

function setOriginalPost(entry) {
  const repository = entry.repository;
  if (
    typeof repository !== "string" ||
    !/^[A-Za-z0-9][A-Za-z0-9-]{0,38}\/[A-Za-z0-9][A-Za-z0-9_.-]{0,99}$/.test(repository) ||
    repository.endsWith(".")
  ) {
    originalPost = null;
    targetRepository = null;
    resetRepositorySetup();
    summary.hidden = true;
    setLookupStatus(
      "This post has no registered author repository in the index yet.",
      true,
    );
    return;
  }

  originalPost = entry.post;
  targetRepository = repository;
  document.querySelector("#original-title").textContent = originalPost.title;
  document.querySelector("#original-byline").textContent =
    `${originalPost.author.name} | ${originalPost.contentType}`;
  const repositoryLink = document.querySelector("#target-repository");
  repositoryLink.href = `https://github.com/${repository
    .split("/")
    .map(encodeURIComponent)
    .join("/")}`;
  repositoryLink.textContent = repository;
  summary.hidden = false;
  checkRepositorySetup(repository);
  setLookupStatus("Original post found.");
  updateSuggestedId();
}

async function findOriginalPost() {
  if (!index) {
    setLookupStatus("The Respondo index is still loading.", true);
    return;
  }

  let key;
  try {
    key = normalizeUrl(originalUrlInput.value.trim());
  } catch {
    originalPost = null;
    targetRepository = null;
    resetRepositorySetup();
    summary.hidden = true;
    setLookupStatus("Enter a valid HTTPS post URL.", true);
    return;
  }

  const entry = index.posts[key];
  if (!entry?.post) {
    originalPost = null;
    targetRepository = null;
    resetRepositorySetup();
    summary.hidden = true;
    setLookupStatus("This post isn't in the published index yet.", true);
    return;
  }
  setOriginalPost(entry);
}

function readDraft() {
  return {
    id: recordIdInput.value,
    repository: targetRepository,
    responseUrl: document.querySelector("#response-url").value,
    title: titleInput.value,
    authorName: authorNameInput.value,
    authorUrl: document.querySelector("#author-url").value,
    contentType: document.querySelector("#content-type").value,
    excerpt: excerptInput.value,
  };
}

function showValidationErrors(errors) {
  result.hidden = true;
  formError.textContent = errors.join(" ");
  formError.hidden = false;
}

function showRecord(record) {
  formError.hidden = true;
  document.querySelector("#record-preview").textContent =
    JSON.stringify(record, null, 2);
  const status = document.querySelector("#result-status");
  status.textContent =
    `Review the proposal, then submit the prefilled issue to ${targetRepository}.`;
  status.classList.remove("error");
  document.querySelector("#submit-proposal").href = createProposalIssueUrl(
    targetRepository,
    record,
  );
  result.hidden = false;
}

async function loadIndex() {
  try {
    const response = await fetch(new URL("./data/index.json", import.meta.url), {
      cache: "no-cache",
    });
    if (!response.ok) {
      throw new Error(`Index request failed with HTTP ${response.status}`);
    }
    index = await response.json();
    if (
      index.schemaVersion !== 1 ||
      !index.posts ||
      typeof index.posts !== "object" ||
      Array.isArray(index.posts) ||
      !Array.isArray(index.relationships)
    ) {
      throw new Error("The published index has an unsupported format.");
    }

    const requestedUrl = new URLSearchParams(location.search).get("url");
    if (requestedUrl) {
      originalUrlInput.value = requestedUrl;
      await findOriginalPost();
    } else {
      setLookupStatus("Enter the URL of an indexed post to get started.");
    }
  } catch (error) {
    setLookupStatus(`Could not load the Respondo index: ${error.message}`, true);
  }
}

document.querySelector("#load-post").addEventListener("click", findOriginalPost);
document.querySelector("#response-form").addEventListener("submit", (event) => {
  event.preventDefault();
  if (!setupReady || !actionsPermissionConfirmed.checked) {
    setupStatus.textContent =
      "Confirm the repository's pull-request setting before preparing a response.";
    setupStatus.classList.add("error");
    return;
  }
  if (!originalPost || !targetRepository) {
    setLookupStatus("Find an indexed original post first.", true);
    return;
  }

  const draft = readDraft();
  const errors = validateResponseDraft(
    draft,
    originalPost,
    index.relationships,
  );
  if (errors.length > 0) {
    showValidationErrors(errors);
    return;
  }

  showRecord(createResponseRecord(draft, originalPost));
});

actionsPermissionConfirmed.addEventListener("change", () => {
  responseForm.hidden = !(setupReady && actionsPermissionConfirmed.checked);
  result.hidden = true;
  if (setupReady && actionsPermissionConfirmed.checked) {
    setLookupStatus("Repository setup confirmed. You can prepare your response.");
  }
});
setupRetry.addEventListener("click", () => {
  if (targetRepository) checkRepositorySetup(targetRepository);
});

recordIdInput.addEventListener("input", () => {
  recordIdWasEdited = true;
  result.hidden = true;
});
authorNameInput.addEventListener("input", updateSuggestedId);
titleInput.addEventListener("input", updateSuggestedId);
excerptInput.addEventListener("input", updateWordCount);
for (const field of responseForm.elements) {
  field.addEventListener("input", () => {
    result.hidden = true;
    formError.hidden = true;
  });
  field.addEventListener("change", () => {
    result.hidden = true;
    formError.hidden = true;
  });
}

loadIndex();
