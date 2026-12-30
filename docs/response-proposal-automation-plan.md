# Response proposal automation plan

## Goal

Let a responder submit a response proposal through a prefilled GitHub issue
instead of downloading JSON, forking a repository, or opening a pull request.
The original post author still approves a proposal by merging its pull request.

## User flow

1. The Respondo response builder validates the responder's details and creates
   the response record.
2. The builder opens a prefilled **Propose a response** issue in the original
   author's repository. The responder reviews the issue and submits it.
3. A repository-local GitHub Actions workflow validates the issue payload,
   creates a branch containing the response record, and opens a pull request.
4. The workflow links the pull request from the issue. The author reviews and
   merges or closes the pull request as usual.

## Implementation

### Respondo site

- Replace the JSON download/copy and manual fork/PR instructions with an
  **Open proposal** action.
- Before showing the response form, verify the public repository metadata,
  Issues feature, and required template workflow files.
- Link directly to the repository's Actions settings and ask the owner to
  confirm the pull-request permission before the responder can proceed.
- Explain that GitHub does not expose that private setting to the public
  response builder, so the owner confirmation is necessary.
- Encode the validated record as structured data in the prefilled issue body.
- Keep the generated record preview available so the responder can review
  exactly what will be proposed.
- Show clear guidance that submitting the issue starts automation but does not
  publish or approve the relationship.

### Author repository template

- Add a repository-local issue-to-PR workflow, triggered only by a submitted
  response proposal.
- Grant the workflow only `contents: write`, `pull-requests: write`, and
  `issues: write` permissions. Use the per-run `GITHUB_TOKEN`; do not require a
  personal access token or secret.
- Treat issue content as untrusted data. Parse JSON without shell
  interpolation, validate the record with the Respondo validator, confirm its
  original post belongs to the repository, and reject duplicate IDs or
  relationships.
- Create a uniquely named bot branch, commit the validated record, and open a
  pull request. Never merge it automatically.
- Comment on the issue with the pull-request link, or with an actionable
  validation/permission error.
- Document that repository Actions settings must allow GitHub Actions to
  create pull requests.
- Give a specific Actions-settings link and setup instructions in any
  permission-denied issue comment.

### Existing author repositories

- Provide the workflow and contributor guidance in the template so new
  repositories get the feature automatically.
- Apply the same files to existing participating repositories as a separate
  opt-in update; do not assume the workflow already exists there.

## Verification

- Unit-test issue-body parsing, invalid records, unsupported payloads, and
  duplicate detection.
- Test workflow permissions and the branch/PR path without granting the
  workflow permission to merge.
- Run the Respondo test suite and existing validators.
- Smoke-test the builder-generated issue URL and verify it opens the intended
  repository with the record intact.

## Rollout and constraints

- A repository owner must enable **Allow GitHub Actions to create and approve
  pull requests** (GitHub's setting label) for the token to open a PR.
- The public response builder can check whether Issues and the workflow files
  are present, but GitHub requires authenticated administrator access to read
  the Actions permission setting. The owner must confirm that setting.
- `GITHUB_TOKEN` is generated for each workflow run; repository owners do not
  create or store a token.
- The workflow runs only in the target repository and can write only there.
- Submitting an issue is a public action in a public author repository. Avoid
  including private or copyrighted post content in the excerpt.
- The template update does not automatically install the workflow in existing
  author repositories.
