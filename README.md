# Gleb Orlioglo — engineering website

Bilingual static site for [glebvmx.github.io](https://glebvmx.github.io/). Hugo renders the site in English and Russian. JavaScript remembers the theme and lets readers explore LZ4 block endings. The article shows both original examples when scripts are disabled. Inter and IBM Plex Mono are served locally with their licenses.

## Verify a published version

Use a clean checkout, Node.js 22.16.0 and Python 3. The delivery archive is pinned by source commit and SHA-256. The workflow restores and verifies the original bytes. Local verification uses the same path.

```sh
bash scripts/restore.sh
npm ci
npx playwright install --with-deps chromium
npm run lint
npm test
npm run lighthouse
python3 -m http.server --directory public 4173
```

Browse the preview at <http://localhost:4173/>. Canonical URLs target the public host. If a file, pin or archive is missing or fails verification, stop and recover the original artifact.

## Preparing a new release

Only build a separately assigned new version after checking existing artifacts, releases and CI runs, including pending runs. Record the version, source commit and changed build inputs. Delivery changes, retries and rollbacks reuse the original archive.

For a new version with changed inputs use Hugo Extended 0.145.0 and the locked Node dependencies. Run `npm run build` once. It reads public release metadata with a verified fallback in `data/releases.json`, renders Hugo pages, generates social previews and copies fonts. Check all output before archiving the contents of `public/` as `delivery/site-<source commit>.zip`. Pin the archive in `delivery/archive.sha256` and the individual files in `delivery/files.sha256`. Keep the release archive and both manifests together. Submit the new pins and archive for review. Weekly checks signal changed metadata for the next assigned release.

To prepare those three files on a GitHub-hosted runner, check the latest Pages run number and reserve the next number in a single line of the source commit message, `Pages-Reservation: <version> run <number>`. Check all branches for other reservations first. A replay or a second dispatch fails before rendering. If another run takes the number, reconcile the previous reservation and confirm that rendering never started before assigning another run. Select the feature branch in **Verify and deploy Pages** and supply the reserved version in `prepare` and the full commit SHA in `source`. Dispatch once. The job uses the checked-in release metadata, uploads the delivery bundle and checks the rendered site without deploying it. Retrieve that original artifact, verify its digest and the archive pin from the job summary, and add its three files under `delivery/` for review. If a check fails, keep the original bytes. Use the normal pull request workflow to verify the pinned output. Leave both inputs blank for delivery and rollback.

## Editing

Use first person on the homepage and the About page. Open technical articles with the problem or result and close with its practical consequence. Use first person sparingly when a personal decision matters. In the body of technical material, describe the event, the component that acted and the evidence for the outcome. The validator permits first-person wording only in the opening and closing paragraphs of an article. Keep design goals, lab observations and production results distinct. Preserve existing heading IDs when renaming sections.

The validation suite checks rendered prose, labels, metadata, feeds and the machine-readable guide. It excludes code and marked quotations from the prose check. Review both languages manually for repetition and implied first-person verbs.

- Pair every English Markdown file with a Russian one at the same path. Use `date` for first publication and change `lastmod` for substantive edits. Before the first deployment, confirm that these dates reflect publication.
- Add articles under `content/articles/`. Use a short `seotitle` for long headlines, set a distinct description and list related page paths without language prefixes. The site builds both feeds, cards, structured data and sitemaps automatically. Add selected reading to `static/llms.txt`.
- Keep project paths under `content/projects/`. The repository never owns the project sites under `/ctx/` or `/llm-bench/`. See [search and maintenance](docs/seo.md).
- Use only public sources. Never place resumes, contact information, internal addresses, credentials or operational logs in source files or the deploy directory.

Project pages keep a short overview and an architecture diagram. Describe the component that acts and what the operator observes; do not paste console transcripts or terminal output into the page.

The build moves the default language sitemap to the root and creates compatibility redirects after generating previews. GitHub Pages has no server-side redirect rules, so every entry in `scripts/routes.mjs` becomes a small page with the target canonical, a zero-delay meta refresh and the original URL fragment: the old URL answers 200 while crawlers and browsers move to the project page. The same module lists files removed on purpose (`gone`); they stay out of `public/` and answer 404. To move or remove an article, update `scripts/routes.mjs` and `scripts/routes.test.mjs` along with both translations.

## Deployment

Use a public repository named `glebvmx.github.io` under `glebvmx`. Choose **Settings → Pages → GitHub Actions**. Preserve any existing history. Submit changes through a branch and PR. Check the deployment environment allows the main branch.

The workflow tests pull requests with read-only access. A main branch push or main branch manual run verifies the pinned site, checks the existing project pages, uploads only `public/` and publishes through the GitHub Pages deployment API. The smoke job compares live HTML to the uploaded artifact and checks the project pages again. It retries to allow for CDN propagation. Only the deployment job has Pages and OIDC write permissions.

## Rollback

1. Identify the most recent successful deployment with a passing smoke job. Record its commit. If there is no known good release, use Pages settings to unpublish only this root site while repairing it. Leave project repositories and their Pages configuration untouched.
2. On a clean branch from main, restore the previous reviewed delivery directory with `git restore --source=GOOD_SHA --staged --worktree -- delivery`. Restore the corresponding source and tests if needed. Do not regenerate checksums.
3. Verify the archive using the commands above. Commit the rollback, open a PR, review and merge after checks. Confirm the deployment and run `node scripts/smoke.mjs` against the same pinned site.
