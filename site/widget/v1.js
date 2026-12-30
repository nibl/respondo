import { normalizeUrl } from "../normalize-url.js";

const parameters = new URLSearchParams(window.location.search);
const content = document.querySelector("#content");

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
    if (post && !Array.isArray(post.relationships)) {
      throw new Error("The published post entry has an unsupported format.");
    }
    if (!post?.relationships?.length) {
      showMessage("No indexed direct responses for this post yet.");
      return;
    }

    content.replaceChildren();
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

loadWidget();
