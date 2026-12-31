import { normalizeUrl } from "../normalize-url.js";

const parameters = new URLSearchParams(window.location.search);
const content = document.querySelector("#content");
const consent = document.querySelector("#consent");
const consentKey = "respondo-widget-consent-v1";

function hasSessionConsent() {
  try {
    return window.sessionStorage.getItem(consentKey) === "granted";
  } catch (error) {
    console.warn("Respondo could not read session consent from browser storage.", error);
    return false;
  }
}

function rememberSessionConsent() {
  try {
    window.sessionStorage.setItem(consentKey, "granted");
  } catch (error) {
    console.warn("Respondo could not save session consent in browser storage.", error);
  }
}

function resizeFrame() {
  window.parent.postMessage(
    {
      respondoWidget: "resize",
      height: document.documentElement.scrollHeight,
    },
    "*",
  );
}

function showMessage(message) {
  const paragraph = document.createElement("p");
  paragraph.id = "status";
  paragraph.setAttribute("role", "status");
  paragraph.textContent = message;
  content.replaceChildren(paragraph);
  resizeFrame();
}

function safeHref(value) {
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || url.username || url.password) return null;
    return url.href;
  } catch {
    return null;
  }
}

function addPostLink(container, post) {
  const href = safeHref(post?.url);
  if (!href) {
    const label = document.createElement("span");
    label.textContent = post?.title || "Post link unavailable";
    container.append(label);
    return;
  }

  const link = document.createElement("a");
  link.href = href;
  link.target = "_blank";
  link.rel = "noopener noreferrer";
  link.textContent = post.title;
  container.append(link);
}

async function loadWidget() {
  let currentUrl;
  try {
    currentUrl = normalizeUrl(parameters.get("url") || "");
  } catch {
    showMessage("Respondo could not identify this page URL.");
    return;
  }

  let indexUrl = new URL("../data/index.json", document.baseURI);
  const configuredIndex = parameters.get("index");
  if (configuredIndex) {
    try {
      indexUrl = new URL(configuredIndex);
      if (
        indexUrl.protocol !== "https:" ||
        indexUrl.username ||
        indexUrl.password
      ) {
        throw new TypeError("The index URL must be a credential-free HTTPS URL.");
      }
    } catch {
      showMessage("Respondo has an invalid index URL.");
      return;
    }
  }

  try {
    const response = await fetch(indexUrl, { cache: "no-cache" });
    if (!response.ok) {
      throw new Error(`Index request failed with HTTP ${response.status}`);
    }
    const index = await response.json();
    if (
      index.schemaVersion !== 1 ||
      !index.posts ||
      typeof index.posts !== "object" ||
      Array.isArray(index.posts)
    ) {
      throw new Error("The published index has an unsupported format.");
    }

    const post = index.posts[currentUrl];
    if (!post) {
      showMessage("This post isn't in the published Respondo index yet.");
      return;
    }
    if (!Array.isArray(post.relationships)) {
      throw new Error("The published post entry has an unsupported format.");
    }

    content.replaceChildren();
    if (post.repository) {
      const responseLink = document.createElement("a");
      const builderUrl = new URL("../respond.html", document.baseURI);
      builderUrl.searchParams.set("url", post.post.url);
      responseLink.href = builderUrl.href;
      responseLink.target = "_blank";
      responseLink.rel = "noopener noreferrer";
      responseLink.textContent = "Respond to this post";
      const action = document.createElement("p");
      action.append(responseLink);
      content.append(action);
    }

    if (post.relationships.length === 0) {
      const message = document.createElement("p");
      message.className = "muted";
      message.textContent = "No indexed direct responses yet.";
      content.append(message);
      resizeFrame();
      return;
    }

    for (const relationship of post.relationships) {
      const article = document.createElement("article");
      const heading = document.createElement("h2");
      const direction =
        relationship.direction === "response"
          ? "Original post"
          : "Direct response";
      heading.textContent = direction;
      article.append(heading);

      const linkedPost = document.createElement("p");
      addPostLink(linkedPost, relationship.counterpart);
      article.append(linkedPost);

      if (relationship.counterpart?.author?.name) {
        const byline = document.createElement("p");
        byline.className = "muted";
        byline.textContent = `By ${relationship.counterpart.author.name}`;
        article.append(byline);
      }
      if (relationship.counterpart?.excerpt) {
        const excerpt = document.createElement("p");
        excerpt.textContent = relationship.counterpart.excerpt;
        article.append(excerpt);
      }
      content.append(article);
    }
    resizeFrame();
  } catch (error) {
    showMessage(`Respondo could not load its index: ${error.message}`);
  }
}

if (parameters.get("consent") === "given" || hasSessionConsent()) {
  consent.hidden = true;
  content.hidden = false;
  loadWidget();
} else {
  consent.querySelector('[data-choice="session"]').addEventListener("click", () => {
    rememberSessionConsent();
    consent.hidden = true;
    content.hidden = false;
    loadWidget();
  });

  consent.querySelector('[data-choice="once"]').addEventListener("click", () => {
    consent.hidden = true;
    content.hidden = false;
    loadWidget();
  });

  resizeFrame();
}
