# Contributing records

To propose a direct response:

1. Find the original author's registered Respondo repository.
2. Add a JSON relationship record under `records/responses/`, following
   [`docs/repository-conventions.md`](docs/repository-conventions.md).
3. Run `npm run validate -- path/to/your/record.json` before submitting.
4. Open a pull request against the original author's repository.
5. The original author reviews and merges the pull request to approve the
   relationship.

Do not submit unrelated recommendations, topic matches, or links that are not
direct responses. Do not copy the linked posts; submit only metadata and a
short excerpt you are permitted to share.

The relationship becomes eligible for indexing only after it is merged to the
default branch and the scheduled indexer has run. The author of the original
post is responsible for reviewing records in their repository. Registry
changes are separate: only a Respondo maintainer can approve a repository for
indexing by merging a reviewed change to the central `registry.json`.

Pull request contents are public on GitHub even before merge. The indexer
reads only registered repositories' default branches, so unmerged response
records are excluded from the public index.
