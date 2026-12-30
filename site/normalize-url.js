const TRACKING_PARAMETER = /^(utm_.*|fbclid)$/i;

export function normalizeUrl(value) {
  if (typeof value !== "string" || value.trim() === "") {
    throw new TypeError("URL must be a non-empty string");
  }

  let url;
  try {
    url = new URL(value);
  } catch {
    throw new TypeError(`Invalid URL: ${value}`);
  }

  if (url.protocol !== "https:") {
    throw new TypeError(`URL must use HTTPS: ${value}`);
  }
  if (url.username || url.password) {
    throw new TypeError(`URL must not contain credentials: ${value}`);
  }

  for (const key of [...url.searchParams.keys()]) {
    if (TRACKING_PARAMETER.test(key)) {
      url.searchParams.delete(key);
    }
  }

  if (url.pathname !== "/") {
    url.pathname = url.pathname.replace(/\/+$/, "") || "/";
  }

  return url.href;
}
