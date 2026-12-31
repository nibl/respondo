# Respondo

Respondo is a public index of direct responses between posts on independent
websites and platforms. It stores post metadata and links, not post contents.

## Author setup

1. Use the [Respondo author repository template](https://github.com/nibl/respondo-author-template/generate)
   to create a public repository.
2. Add metadata for your posts, following the
   [repository conventions](docs/repository-conventions.md).
3. Ask a Respondo maintainer to add `owner/repository` to the central
   [`registry.json`](registry.json) in a reviewed pull request. The repository
   must be public and its owner must consent.
4. Publish original-post metadata in your repository. A responder submits a
   response record as a pull request to the original author's repository.
   Merging that record is the original author's approval of the relationship.

Only records on a registered repository's default branch are eligible for the
public index. Pull request contents are public on GitHub, but are not included
until merged and indexed. Index updates are periodic, not immediate.

## Records and validation

Records are JSON files under `records/posts/` or `records/responses/`. See
[`docs/repository-conventions.md`](docs/repository-conventions.md) and the
[`examples/`](examples/) directory for the format.

Run the local checks with Node.js 20 or newer:

```sh
npm test
npm run validate
npm run validate -- path/to/record.json
npm run validate -- path/to/records/
```

The validator reports malformed records and duplicate IDs or relationships.
All post URLs and author profile URLs must use HTTPS. Excerpts are displayed as
plain text and are limited to 100 words.

## Discovery site and embed

The discovery page and versioned widget are served from GitHub Pages. After
Pages is enabled, install the widget on a post with:

```html
<div id="respondo-consent">
  <p>
    Load direct responses from Respondo? This sends your IP address and this
    page URL to GitHub Pages, operated by Microsoft in the United States.
  </p>
  <button type="button" id="respondo-load">Allow and load</button>
  <button type="button" id="respondo-decline">Not now</button>
</div>

<script>
  const decline = document.querySelector("#respondo-decline");
  const load = document.querySelector("#respondo-load");

  load.addEventListener("click", () => {
    document.querySelector("#respondo-consent").remove();
    const script = document.createElement("script");
    script.src = "https://nibl.github.io/respondo/embed/v1.js";
    script.dataset.respondoConsent = "given";
    document.body.append(script);
  });

  decline.addEventListener("click", () => {
    document.querySelector("#respondo-consent").textContent =
      "Respondo wasn't loaded.";
  });
</script>
```

The embed places the widget in a separate iframe so its styles do not affect
the host page. It reads the published index from the same Pages origin, so the
host page does not need CORS configuration. A host site's Content Security
Policy must allow the script and iframe origins. See
[`docs/operations.md`](docs/operations.md) for registry review, publishing,
and maintenance procedures.

The widget does not request or load the published index until the visitor
accepts the consent prompt. The prompt explains that GitHub Pages, operated by
Microsoft, receives the visitor's IP address and page URL in the United States.
Both widget and iframe consent defaults remain opt-in.

The widget and discovery page include a **Respond to this post** link for
posts associated with a registered author repository. The response builder
checks the author's public repository setup, then prefills the original post
details and opens a proposal issue. Before continuing, the repository owner
must confirm that Actions is allowed to create pull requests. Its
repository-local workflow validates the proposal and opens a pull request; the
author still reviews and merges it to approve the relationship.
See [`docs/response-proposal-automation-plan.md`](docs/response-proposal-automation-plan.md)
for the design and rollout details.
