import { normalizeUrl } from "./normalize-url.js";
import {
  countWords,
  createResponseRecord,
  slugify,
  validateResponseDraft,
} from "./response-builder.js";

const lookupStatus = document.querySelector("#lookup-status");
const originalUrlInput = document.querySelector("#original-url");
const summary = document.querySelector("#original-summary");
const responseForm = document.querySelector("#response-form");
const result = document.querySelector("#result");
const formError = document.querySelector("#form-error");
const recordIdInput = document.querySelector("#record-id");
const authorNameInput = document.querySelector("#author-name");
const titleInput = document.querySelector("#response-title");
const excerptInput = document.querySelector("#excerpt");
const wordCount = document.querySelector("#word-count");
let index;
let originalPost;
let targetRepository;
let generatedRecord;
let recordIdWasEdited = false;

function setLookupStatus(message, isError = false) {
  lookupStatus.textContent = message;
  lookupStatus.classList.toggle("error", isError);
}

function updateSuggestedId() {
  if (recordIdWasEdited) {
    result.hidden = true;
    generatedRecord = null;
    return;
  }
  recordIdInput.value = slugify(
    `${authorNameInput.value} ${titleInput.value}`.trim(),
  );
  result.hidden = true;
  generatedRecord = null;
}

function updateWordCount() {
  const words = countWords(excerptInput.value);
  wordCount.textContent = `${words} of 100 words`;
  wordCount.classList.toggle("error", words > 100);
  result.hidden = true;
  generatedRecord = null;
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
    summary.hidden = true;
    responseForm.hidden = true;
    result.hidden = true;
    generatedRecord = null;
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
  responseForm.hidden = false;
  result.hidden = true;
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
    summary.hidden = true;
    responseForm.hidden = true;
    result.hidden = true;
    generatedRecord = null;
    setLookupStatus("Enter a valid HTTPS post URL.", true);
    return;
  }

  const entry = index.posts[key];
  if (!entry?.post) {
    originalPost = null;
    targetRepository = null;
    summary.hidden = true;
    responseForm.hidden = true;
    result.hidden = true;
    generatedRecord = null;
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
  generatedRecord = null;
  result.hidden = true;
  formError.textContent = errors.join(" ");
  formError.hidden = false;
}

function showRecord(record) {
  generatedRecord = record;
  formError.hidden = true;
  const filename = `${record.id}.json`;
  document.querySelector("#file-path").textContent =
    `records/responses/${filename}`;
  document.querySelector("#record-preview").textContent =
    JSON.stringify(record, null, 2);
  const status = document.querySelector("#result-status");
  status.textContent =
    `Ready for ${targetRepository}. If the repository reports a duplicate ID, change the ID and prepare the file again.`;
  status.classList.remove("error");
  const repositoryPath = targetRepository
    .split("/")
    .map(encodeURIComponent)
    .join("/");
  document.querySelector("#fork-repository").href =
    `https://github.com/${repositoryPath}/fork`;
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

recordIdInput.addEventListener("input", () => {
  recordIdWasEdited = true;
  result.hidden = true;
  generatedRecord = null;
});
authorNameInput.addEventListener("input", updateSuggestedId);
titleInput.addEventListener("input", updateSuggestedId);
excerptInput.addEventListener("input", updateWordCount);
for (const field of responseForm.elements) {
  field.addEventListener("input", () => {
    result.hidden = true;
    generatedRecord = null;
    formError.hidden = true;
  });
  field.addEventListener("change", () => {
    result.hidden = true;
    generatedRecord = null;
    formError.hidden = true;
  });
}

document.querySelector("#download-record").addEventListener("click", () => {
  if (!generatedRecord) return;
  const blob = new Blob([`${JSON.stringify(generatedRecord, null, 2)}\n`], {
    type: "application/json",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `${generatedRecord.id}.json`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});

document.querySelector("#copy-record").addEventListener("click", async () => {
  if (!generatedRecord) return;
  const status = document.querySelector("#result-status");
  try {
    await navigator.clipboard.writeText(
      JSON.stringify(generatedRecord, null, 2),
    );
    status.textContent = "JSON copied to clipboard.";
    status.classList.remove("error");
  } catch (error) {
    status.textContent = `Could not copy JSON: ${error.message}`;
    status.classList.add("error");
  }
});

loadIndex();
