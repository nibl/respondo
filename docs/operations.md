# Maintainer operations

## Registering an author repository

An author asks for their public repository to be included. A Respondo
maintainer verifies the repository owner wants to participate, checks that
the repository uses the documented record layout, and submits a pull request
adding its `owner/repository` name to [`../registry.json`](../registry.json).
The `registry.json` file is covered by CODEOWNERS. Configure a branch rule for
`main` that requires pull requests and at least one CODEOWNERS approval; a
CODEOWNERS file alone does not enforce review or prevent direct pushes.

The registry is an explicit allowlist. Do not register private repositories,
repositories without the owner's consent, or repositories containing
non-public metadata. Pending registry pull requests are not used by the
scheduled indexer, though their contents are visible on GitHub.

## Indexing and publishing

The `Publish Respondo Pages` workflow runs daily at 03:17 UTC and can also be
started with **Actions → Publish Respondo Pages → Run workflow** on `main`.
It shallow-clones only registered public repositories' default branches,
validates their `records/` data, creates a deterministic index, and deploys
the static site artifact. No source-repository write access or personal access
token is used.

The GitHub repository owner must enable Pages with **GitHub Actions** as the
build and deployment source. The workflow needs the repository's Pages
deployment permissions. Schedule execution may be delayed, so approval does
not imply immediate publication. The last successful Pages deployment stays
available if a later build fails.

## Invalid sources and failures

An invalid source fails the complete index build; the workflow does not
publish a partially validated index. Check the workflow log for the
repository and record path, correct the source data in that repository, and
merge the fix. If a repository is blocking publication and cannot be fixed
promptly, remove it from the registry in a reviewed pull request. The next
successful build republishes the index without it.

For a failed Actions run, inspect validation/clone errors and the Pages
deployment status, fix the cause, then use **Run workflow** on `main` to
retry. The currently deployed site is not replaced by a failed build.

## Removals, transfers, and ownership

Deleting or changing a merged record takes effect on the next successful
index build. A maintainer can remove a repository from the registry if the
owner withdraws consent, the repository becomes private or unavailable, or
its content no longer follows the record policy.

If a repository is renamed or transferred, confirm the new owner still
consents, update the registry entry in a reviewed pull request, and verify
that the new public default branch contains the intended records. Do not rely
on GitHub redirects as a permanent registry entry.

## Public data and pending changes

The generated index is public and downloadable. Include only metadata and
excerpts that are intended for public display. A pull request is not private:
pending response records are visible on GitHub even though the published
index only reads default-branch content.
