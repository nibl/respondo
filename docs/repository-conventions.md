# Repository and record conventions

Each participating author controls one public repository. A Respondo
maintainer must add it to the central allowlist in [`../registry.json`](../registry.json)
before it can be indexed. Its default branch is the source of approved
records; pull request branches are not indexed.

New authors can create their repository from the
[Respondo author repository template](https://github.com/nibl/respondo-author-template/generate).
The template includes the record locations, examples, instructions, and a
GitHub Actions validation check.

## Layout

```text
records/
  posts/
    <record-id>.json
  responses/
    <record-id>.json
```

Use one JSON file per record and a stable, lowercase ID as its filename. The
record's `id` must match the filename without `.json`. IDs use lowercase
letters, digits, and hyphens, and must start with a letter or digit. IDs must
be unique across both directories.

## Record types

`post` records publish metadata about one post. `response` records express one
direct relationship and include metadata for both posts. Keep the response
record in the original post author's repository; its merge is that author's
approval and makes the relationship discoverable from either post URL.

Both record types require `schemaVersion: 1`, a record ID, and ISO 8601
`createdAt` and `updatedAt` timestamps. See
[`../schema/record.schema.json`](../schema/record.schema.json) for the version
1 JSON Schema and `../examples/` for complete examples.

Each post requires:

- `url`: the public post URL.
- `title`: a non-empty title, at most 300 characters.
- `author`: the author name and HTTPS profile URL.
- `contentType`: one of `article`, `blog`, `social`, `video`, `podcast`, or
  `other`.

The response post also requires `excerpt`, plain text containing 1 to 100
words. Do not submit HTML.

## URL matching

Submitted URLs remain unchanged in records for display. Indexing and lookup
use a normalized matching key:

- Only HTTPS URLs are accepted; URLs containing username/password credentials
  are rejected.
- Hostnames are normalized by the URL parser, while `www` and non-`www`
  remain distinct.
- Trailing slashes are removed from non-root paths; the root slash remains.
- Query parameters whose names start with `utm_`, or equal `fbclid`, are
  removed case-insensitively. Other query parameters and fragments are kept.
- Query parameter order is preserved.

The same normalized URL pair identifies a duplicate relationship. Do not
submit a second relationship record for the same original and response URLs.
The relationship direction matters: a response is always recorded as a
response to its original post.

The local validator is available with `npm run validate -- <file-or-dir>`.
The discovery page and widget also link to a browser-based response builder for
posts whose author repository is known. It opens a prefilled proposal issue in
that repository. The author repository's Actions workflow validates the issue
and opens a pull request; the responder does not need to fork the repository or
edit JSON. The repository owner must allow GitHub Actions to create pull
requests. The builder checks that Issues and the proposal workflow are enabled,
then links to the repository's Actions settings for the owner to confirm the
permission; GitHub does not expose that setting to anonymous website visitors.
The workflow never merges proposals.
