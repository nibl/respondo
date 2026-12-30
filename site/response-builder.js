import { normalizeUrl } from "./normalize-url.js";

const CONTENT_TYPES = new Set([
  "article",
  "blog",
  "social",
  "video",
  "podcast",
  "other",
]);
const RECORD_ID = /^[a-z0-9][a-z0-9-]{0,63}$/;

export function countWords(value) {
  const trimmed = value.trim();
  return trimmed ? trimmed.split(/\s+/u).length : 0;
}

export function slugify(value, maxLength = 56) {
  const slug = value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/gu, "-")
    .replace(/^-+|-+$/gu, "")
    .slice(0, maxLength)
    .replace(/-+$/gu, "");
  return slug || "response";
}

function normalizedUrl(value) {
  try {
    return normalizeUrl(value);
  } catch {
    return null;
  }
}

export function validateResponseDraft(draft, originalPost, relationships = []) {
  const errors = [];
  const id = draft.id.trim();
  const responseUrl = draft.responseUrl.trim();
  const title = draft.title.trim();
  const authorName = draft.authorName.trim();
  const authorUrl = draft.authorUrl.trim();
  const excerpt = draft.excerpt.trim();

  if (!RECORD_ID.test(id)) {
    errors.push("Record ID must use lowercase letters, digits, and hyphens.");
  }
  if (!title || title.length > 300) {
    errors.push("Response title must be between 1 and 300 characters.");
  }
  if (!authorName || authorName.length > 120) {
    errors.push("Author name must be between 1 and 120 characters.");
  }
  if (!CONTENT_TYPES.has(draft.contentType)) {
    errors.push("Choose a supported content type.");
  }
  if (!excerpt) {
    errors.push("Add a short excerpt or description.");
  } else if (countWords(excerpt) > 100) {
    errors.push("Excerpt must contain no more than 100 words.");
  }

  const originalKey = originalPost ? normalizedUrl(originalPost.url) : null;
  const responseKey = normalizedUrl(responseUrl);
  if (!originalKey) {
    errors.push("The original post URL is invalid.");
  }
  if (!responseKey) {
    errors.push("Response URL must be a credential-free HTTPS URL.");
  } else if (responseKey === originalKey) {
    errors.push("The response URL must differ from the original post URL.");
  }
  if (!normalizedUrl(authorUrl)) {
    errors.push("Author profile URL must be a credential-free HTTPS URL.");
  }

  if (originalKey && responseKey) {
    for (const relationship of relationships) {
      if (
        normalizedUrl(relationship.originalPost?.url) === originalKey &&
        normalizedUrl(relationship.responsePost?.url) === responseKey
      ) {
        errors.push("This response relationship is already in the public index.");
        break;
      }
    }
  }
  if (
    relationships.some(
      (relationship) =>
        relationship.repository === draft.repository &&
        relationship.id?.endsWith(`:${id}`),
    )
  ) {
    errors.push("This record ID is already used by an indexed response.");
  }

  return errors;
}

export function createResponseRecord(draft, originalPost, now = new Date()) {
  const timestamp = now.toISOString();
  return {
    schemaVersion: 1,
    id: draft.id.trim(),
    type: "response",
    createdAt: timestamp,
    updatedAt: timestamp,
    originalPost: {
      url: originalPost.url,
      title: originalPost.title,
      author: {
        name: originalPost.author.name,
        url: originalPost.author.url,
      },
      contentType: originalPost.contentType,
    },
    responsePost: {
      url: draft.responseUrl.trim(),
      title: draft.title.trim(),
      author: {
        name: draft.authorName.trim(),
        url: draft.authorUrl.trim(),
      },
      contentType: draft.contentType,
      excerpt: draft.excerpt.trim(),
    },
  };
}

export function createProposalIssueUrl(repository, record) {
  const [owner, name] = repository.split("/");
  const url = new URL(
    `https://github.com/${encodeURIComponent(owner)}/${encodeURIComponent(name)}/issues/new`,
  );
  url.searchParams.set("title", `Respondo response proposal: ${record.id}`);
  url.searchParams.set(
    "body",
    `<!-- respondo-response-proposal:v1 -->\n${JSON.stringify(record)}`,
  );
  return url.href;
}
