# Gleb Orlioglo — engineering website

Bilingual static site for [glebvmx.github.io](https://glebvmx.github.io/). Hugo renders the site in English and Russian. JavaScript only persists a theme choice. Inter and IBM Plex Mono are served locally with their licenses.

## Build and verify

Use Linux, Hugo Extended 0.145.0, Node.js 22.16.0 and Python 3. The workflow verifies the Hugo archive against a pinned checksum. The lockfile pins the JavaScript toolchain.

```sh
npm ci
npx playwright install --with-deps chromium
npm run build
npm run lint
npm test
npm run lighthouse
python3 -m http.server --directory public 4173
```

Browse the preview at <http://localhost:4173/>. Canonical URLs always target the public host. The build creates OG cards with Chromium, icons with Sharp and a static copy of the fonts. Use the complete build for previews.

After installing dependencies, use `OFFLINE=1 npm run build` to reproduce the checked-in metadata without querying GitHub. The public API normally supplies release tag, date and repository address. Documentation URLs follow the verified Pages paths. API or metadata validation failures keep the last successful record in `data/releases.json`. The main workflow caches that file across runs. Review updates to the checked-in fallback in a PR when publishing changes. A failed external link check can still stop deployment.

## Editing

- Pair every English Markdown file with a Russian one at the same path. Use `date` for first publication and change `lastmod` for substantive edits. Before the first deployment, confirm that these dates reflect publication.
- Add articles under `content/articles/`. Use a short `seotitle` for long headlines, set a distinct description and list related page paths without language prefixes. The site builds both feeds, cards, structured data and sitemaps automatically. Add selected reading to `static/llms.txt`.
- Keep project paths under `content/projects/`. The repository never owns the project sites under `/ctx/` or `/llm-bench/`. See [search and maintenance](docs/seo.md).
- Use only public sources. Never place resumes, contact information, internal addresses, credentials or operational logs in source files or the deploy directory.

## Deployment

Use a public repository named `glebvmx.github.io` under `glebvmx`. Choose **Settings → Pages → GitHub Actions**. Preserve any existing history. Submit changes through a branch and PR. Check the deployment environment allows the main branch.

The workflow tests pull requests with read-only access. A main branch push, main branch manual run or weekly refresh builds and verifies the site, checks the existing project pages, uploads only `public/` and publishes through the GitHub Pages deployment API. The smoke job compares live HTML to the uploaded artifact and checks the project pages again. It retries to allow for CDN propagation. Only the deployment job has Pages and OIDC write permissions.

## Rollback

1. Identify the most recent successful deployment with a passing smoke job. Record its commit. If there is no known good release, use Pages settings to unpublish only this root site while repairing it. Leave project repositories and their Pages configuration untouched.
2. Branch from main. For one bad squash commit, run `git revert BAD_SHA`. For a range, restore the reviewed site tree from the known good commit on a clean branch with `git restore --source=GOOD_SHA --staged --worktree -- .`. Review the diff and commit. Never force-push main.
3. If metadata caused the issue, pin the reviewed fallback, disable the release cache restore for this rollback and use `OFFLINE=1 npm run build` in the build step. Keep online link checks enabled.
4. Run all checks, open a rollback PR, merge once verified and watch the deployment. Confirm both languages, the previous content, feeds, sitemap and project URLs with `node scripts/smoke.mjs` from the matching build. Restore automatic refresh once corrected.
