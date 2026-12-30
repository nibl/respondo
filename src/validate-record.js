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
const ISO_DATE_TIME =
  /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.\d+)?(Z|[+-](\d{2}):(\d{2}))$/;

function isValidDateTime(value) {
  if (typeof value !== "string") return false;
  const match = ISO_DATE_TIME.exec(value);
  if (!match || Number.isNaN(Date.parse(value))) return false;

  const [, yearText, monthText, dayText, hourText, minuteText, secondText, , offsetHourText, offsetMinuteText] =
    match;
  const year = Number(yearText);
  const month = Number(monthText);
  const day = Number(dayText);
  const hour = Number(hourText);
  const minute = Number(minuteText);
  const second = Number(secondText);
  const offsetHour = offsetHourText === undefined ? 0 : Number(offsetHourText);
  const offsetMinute =
    offsetMinuteText === undefined ? 0 : Number(offsetMinuteText);
  const isLeapYear = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  const daysInMonth = [
    31,
    isLeapYear ? 29 : 28,
    31,
    30,
    31,
    30,
    31,
    31,
    30,
    31,
    30,
    31,
  ];

  return (
    month >= 1 &&
    month <= 12 &&
    day >= 1 &&
    day <= daysInMonth[month - 1] &&
    hour <= 23 &&
    minute <= 59 &&
    second <= 59 &&
    offsetHour <= 23 &&
    offsetMinute <= 59
  );
}

function isObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function checkKeys(value, allowed, path, errors) {
  for (const key of Object.keys(value)) {
    if (!allowed.has(key)) {
      errors.push(`${path}: unexpected property "${key}"`);
    }
  }
}

function requiredString(value, path, errors, { maxLength } = {}) {
  if (typeof value !== "string" || value.trim() === "") {
    errors.push(`${path}: must be a non-empty string`);
    return false;
  }
  if (maxLength !== undefined && value.length > maxLength) {
    errors.push(`${path}: must be at most ${maxLength} characters`);
    return false;
  }
  return true;
}

function validateHttpsUrl(value, path, errors) {
  if (!requiredString(value, path, errors)) return null;

  try {
    return normalizeUrl(value);
  } catch (error) {
    errors.push(`${path}: ${error.message}`);
    return null;
  }
}

function validatePost(post, path, errors, { requireExcerpt = false } = {}) {
  if (!isObject(post)) {
    errors.push(`${path}: must be an object`);
    return null;
  }

  const allowed = new Set(["url", "title", "author", "contentType", "excerpt"]);
  checkKeys(post, allowed, path, errors);
  const normalizedUrl = validateHttpsUrl(post.url, `${path}.url`, errors);
  requiredString(post.title, `${path}.title`, errors, { maxLength: 300 });

  if (!isObject(post.author)) {
    errors.push(`${path}.author: must be an object`);
  } else {
    checkKeys(post.author, new Set(["name", "url"]), `${path}.author`, errors);
    requiredString(post.author.name, `${path}.author.name`, errors, {
      maxLength: 120,
    });
    validateHttpsUrl(post.author.url, `${path}.author.url`, errors);
  }

  if (!CONTENT_TYPES.has(post.contentType)) {
    errors.push(
      `${path}.contentType: must be one of ${[...CONTENT_TYPES].join(", ")}`,
    );
  }

  if (requireExcerpt || Object.hasOwn(post, "excerpt")) {
    if (requiredString(post.excerpt, `${path}.excerpt`, errors)) {
      const words = post.excerpt.trim().split(/\s+/u).length;
      if (words > 100) {
        errors.push(`${path}.excerpt: must contain at most 100 words`);
      }
    }
  }

  return normalizedUrl;
}

export function validateRecord(record, { recordIds = new Set(), relationships = new Set() } = {}) {
  const errors = [];
  if (!isObject(record)) {
    return { errors: ["record: must be an object"], relationshipKey: null };
  }

  const common = new Set([
    "schemaVersion",
    "id",
    "type",
    "createdAt",
    "updatedAt",
  ]);
  const allowed =
    record.type === "post"
      ? new Set([...common, "post"])
      : record.type === "response"
        ? new Set([...common, "originalPost", "responsePost"])
        : common;
  checkKeys(record, allowed, "record", errors);

  if (record.schemaVersion !== 1) {
    errors.push("schemaVersion: must be 1");
  }
  if (typeof record.id !== "string" || !RECORD_ID.test(record.id)) {
    errors.push("id: must match ^[a-z0-9][a-z0-9-]{0,63}$");
  } else if (recordIds.has(record.id)) {
    errors.push(`id: duplicate record ID "${record.id}"`);
  }
  if (record.type !== "post" && record.type !== "response") {
    errors.push('type: must be "post" or "response"');
  }

  for (const field of ["createdAt", "updatedAt"]) {
    if (!isValidDateTime(record[field])) {
      errors.push(`${field}: must be an ISO 8601 date-time with a timezone`);
    }
  }

  let relationshipKey = null;
  if (record.type === "post") {
    validatePost(record.post, "post", errors);
  } else if (record.type === "response") {
    const originalUrl = validatePost(record.originalPost, "originalPost", errors);
    const responseUrl = validatePost(record.responsePost, "responsePost", errors, {
      requireExcerpt: true,
    });
    if (originalUrl && responseUrl) {
      relationshipKey = JSON.stringify([originalUrl, responseUrl]);
      if (originalUrl === responseUrl) {
        errors.push("responsePost.url: must differ from originalPost.url");
      }
      if (relationships.has(relationshipKey)) {
        errors.push("relationship: duplicate original and response URL pair");
      }
    }
  }

  return { errors, relationshipKey };
}
