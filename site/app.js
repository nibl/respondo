const searchInput = document.querySelector("#search");
const status = document.querySelector("#status");
const relationshipList = document.querySelector("#relationships");
const postList = document.querySelector("#posts");
let index;

function makeLink(post) {
  const link = document.createElement("a");
  const title =
    typeof post?.title === "string" ? post.title : "Post link unavailable";
  try {
    if (typeof post?.url !== "string") throw new TypeError("Missing URL");
    const url = new URL(post.url);
    if (url.protocol !== "https:" || url.username || url.password) {
      throw new TypeError("Unsafe link");
    }
    link.href = url.href;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.textContent = title;
  } catch {
    link.textContent = `${title} (link unavailable)`;
  }
  return link;
}

function searchableText(post) {
  if (!post || typeof post !== "object") return "";
  return [
    post.title,
    post.url,
    post.author?.name,
    post.author?.url,
    post.contentType,
    post.excerpt,
  ]
    .filter(Boolean)
    .join(" ")
    .toLocaleLowerCase();
}

function render() {
  if (!index) return;
  const query = searchInput.value.trim().toLocaleLowerCase();
  const relationships = index.relationships.filter((relationship) =>
    [relationship.originalPost, relationship.responsePost]
      .some((post) => searchableText(post).includes(query)),
  );
  const posts = Object.values(index.posts).filter((entry) =>
    searchableText(entry.post).includes(query),
  );

  relationshipList.replaceChildren();
  for (const relationship of relationships) {
    const article = document.createElement("article");
    const heading = document.createElement("h3");
    heading.append(makeLink(relationship.originalPost));
    heading.append(document.createTextNode(" - response by "));
    heading.append(makeLink(relationship.responsePost));
    article.append(heading);

    const byline = document.createElement("p");
    byline.className = "muted";
    byline.textContent =
      `${relationship.originalPost.author.name} | ` +
      `${relationship.responsePost.author.name}`;
    article.append(byline);

    const excerpt = document.createElement("p");
    excerpt.textContent = relationship.responsePost.excerpt;
    article.append(excerpt);
    relationshipList.append(article);
  }

  postList.replaceChildren();
  for (const entry of posts) {
    const article = document.createElement("article");
    const heading = document.createElement("h3");
    heading.append(makeLink(entry.post));
    article.append(heading);

    const detail = document.createElement("p");
    detail.className = "muted";
    detail.textContent =
      `${entry.post.author.name} | ${entry.post.contentType} | ` +
      `${entry.relationships.length} direct response${entry.relationships.length === 1 ? "" : "s"}`;
    article.append(detail);

    if (entry.repository) {
      const respond = document.createElement("a");
      const builderUrl = new URL("./respond.html", import.meta.url);
      builderUrl.searchParams.set("url", entry.post.url);
      respond.href = builderUrl.href;
      respond.textContent = "Respond to this post";
      article.append(respond);
    }

    postList.append(article);
  }

  status.textContent =
    `${relationships.length} relationship${relationships.length === 1 ? "" : "s"} and ` +
    `${posts.length} post${posts.length === 1 ? "" : "s"} found.`;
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
      !Array.isArray(index.relationships) ||
      !index.posts ||
      typeof index.posts !== "object"
    ) {
      throw new Error("The published index has an unsupported format.");
    }
    render();
  } catch (error) {
    status.textContent = `Could not load the Respondo index: ${error.message}`;
  }
}

searchInput.addEventListener("input", render);
loadIndex();
