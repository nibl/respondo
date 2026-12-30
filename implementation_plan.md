# Respondo implementation plan

## Goal and scope

Build a GitHub-hosted network for discovering direct responses between posts on
independent websites and platforms. Creators keep publishing wherever they
already publish. Respondo stores metadata and links, not the posts themselves.

The first version covers direct response relationships only. Topic tags and
other related-post links are out of scope. It uses public GitHub repositories,
pull requests for approval, a scheduled GitHub Actions indexer, GitHub Pages,
and an embeddable JavaScript widget. It does not require a webhook or VPS.

## Architecture

- **Author repositories:** Each participating author has one public repository
  for their Respondo records. The repository owner controls its content and
  approves submitted response records by reviewing and merging pull requests.
- **Records:** Store original-post metadata and direct-response relationships
  as structured data files in the relevant author's repository.
- **Repository registry:** A central Respondo repository maintains an
  allowlisted list of participating author repositories. A maintainer reviews
  and merges additions to this list.
- **Generated shared index:** A scheduled workflow reads the registered public
  repositories, validates their records, and publishes a generated JSON index.
  The index contains both sides of each approved relationship so either post
  can find the other.
- **Pages and widget:** GitHub Pages serves the index, a basic discovery page,
  and the shared widget. The widget reads the current post URL, matches it
  against indexed relationships, and displays links to the other posts.

## Data model

Define and document a versioned schema before implementing the indexer. At
minimum, records need:

- Stable record ID and schema version.
- Original post URL, title, author identity, and content type.
- Response post URL, title, author identity, content type, and a short
  description or excerpt (maximum 100 words).
- Creation or update metadata needed for indexing and display.

Use the original author's repository as the approval home for a direct
response. A merged record there represents the approved relationship between
the original post and the response post. This lets the widget find the
relationship from either URL without requiring the responder's repository to
be queried.

Normalize URLs consistently when indexing and matching: preserve `www` versus
non-`www`, ignore trailing-slash differences except at the root, and remove
known tracking parameters (for example, `utm_*` and `fbclid`). Preserve other
query parameters because they may identify distinct content. Keep the
submitted/display URL separately from its normalized matching key.

## Implementation phases

### 1. Repository conventions and schema

- Document how an author creates and registers their public repository.
- Choose a predictable location and format for original-post and
  response-relationship records.
- Define required fields, validation rules, URL normalization, duplicate
  handling, and schema versioning.
- Provide example records and a contribution guide for submitting a response
  to the original author's repository.

### 2. Registry and approval workflow

- Add a registry file to the central repository containing the public
  repositories eligible for indexing.
- Establish a maintainer-reviewed pull request process for registry changes.
- Document that response submissions are pull requests to the original
  author's repository and that only merged records are approved.
- Explain that pending pull requests are excluded from the public index but
  their contents remain visible on GitHub.

### 3. Index generation

- Implement a deterministic indexer that reads the registry and each listed
  repository's default-branch records.
- Validate schemas, required metadata, URLs, excerpt length, safe link
  protocols, and duplicate relationships. Reject invalid records with
  actionable errors rather than silently publishing partial or malformed
  entries.
- Generate a JSON index that maps normalized post URLs to their approved
  relationships and includes the display metadata required by the widget and
  discovery page.
- Make the index build repeatable so the same source records produce the same
  output.

### 4. Scheduled publishing on GitHub Pages

- Add a GitHub Actions workflow in the central repository that runs on a
  schedule and supports manual dispatch.
- Keep workflow permissions least-privilege: source repositories are public
  and read-only; only the publishing step needs write access to the central
  repository or Pages artifact.
- Publish the generated index and site through GitHub Pages.
- Document that indexing is periodic, not immediate, and that schedule
  execution can be delayed. Do not rely on a schedule as a real-time update
  guarantee.

### 5. Widget and discovery experience

- Implement a small, versioned JavaScript embed that detects the current page
  URL, fetches the published index, and displays approved direct responses.
- Use the same index to display the original post on a response post's page.
- Isolate widget styles from the host page (for example, using an iframe) and
  render descriptions as text, not HTML. Validate links and allow only `https`
  and other explicitly supported safe schemes.
- Provide a basic public discovery page that can search or browse indexed
  posts and direct-response relationships. Keep topic tags and related-post
  discovery for a later phase.
- Document embed installation and any host-page/CORS requirements.

### 6. Verification and operations

- Test URL normalization, schema validation, excerpt word limits, unsafe
  protocols, duplicate detection, and malformed source repositories.
- Verify that an unmerged PR does not appear in the index, while a merged
  relationship appears for both the original and response post URLs.
- Verify both scheduled and manually triggered index builds and Pages
  publication.
- Document how maintainers handle invalid repositories, removed records,
  repository ownership changes, and index build failures.

## MVP acceptance criteria

- An author can register a public repository and publish original-post
  metadata.
- A responder can submit a direct-response record by pull request to the
  original author's repository; the owner can approve it by merging.
- The scheduled indexer includes merged, valid records and excludes pending
  pull requests.
- The generated index supports lookup from either post URL.
- The widget displays the approved counterpart link when embedded on either
  post, and the public discovery page exposes the same approved relationships.
- Invalid records produce clear build failures and are not published.

## Known trade-offs

- The scheduled index introduces a delay between approval and display.
- Pending PR contents are public on GitHub even though the widget and index do
  not show them before merge.
- The central registry needs an explicit maintainer process to prevent
  arbitrary repositories from being indexed.
- A public static index is downloadable by anyone; it should contain only
  metadata intended for public display.