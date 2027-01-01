# Gleb Orlioglo — engineering website

English static site for [glebvmx.github.io](https://glebvmx.github.io/). Russian articles live in a [separate publication](https://glebvmx.github.io/blog-ru/). JavaScript remembers the theme and lets readers explore LZ4 block endings. The article shows both original examples when scripts are disabled. Inter and IBM Plex Mono are served locally with their licenses.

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

### GitHub-hosted preparation

Keep the same feature branch throughout preparation and import. The release client uses the managed GitHub commands with the owner's direct authorization. It needs the artifact download operation before it can dispatch a build. Keep credentials outside the repository.

1. Push the intended changes. Run **Verify and deploy Pages** on the feature branch with only `source` set to the full commit SHA. This checks the transfer code with sample data and uploads the current archive manifest. It never renders or deploys the site.
2. After the delivery check succeeds, review previous reservations on every branch, releases, packages, artifacts and pending runs. Reserve the next run number in one new commit on top of the checked commit, with a line `Pages-Reservation: <version> run <number>`. Record the changed inputs. Push this commit. The check must still be the most recent Pages run.
3. Run `python3 scripts/delivery.py prepare CHECK_RUN_ID VERSION` from the repository root. Use the numeric ID from the Actions URL. The client downloads the check artifact, verifies its digest and compares the manifest with the checkout before it requests one build. The workflow checks the previous manifest hash and the reservation. After a timeout inspect Actions before considering a retry. If the number was consumed, reconcile the reservation and confirm that rendering never started.
4. Once preparation succeeds, run `python3 scripts/delivery.py import PREPARE_RUN_ID --sha256 ARTIFACT_DIGEST`. Use the recorded 64-digit SHA-256 of the outer Actions artifact. Without this argument the client takes the digest from the authenticated artifact record. The client validates the run, source reservation, bundle contents, archive digest and individual file checksums before updating `delivery/`. Importing an existing preparation requires no new dispatch.
5. Review the three files, commit them together and submit the PR. Keep the original archive if a check fails. Retain the previous delivery commit for rollback. Leave all workflow inputs blank when verifying an existing release.

## Editing

Use first person on the homepage and the About page. Open technical articles with the problem or result and close with its practical consequence. Use first person sparingly when a personal decision matters. In the body of technical material, describe the event, the component that acted and the evidence for the outcome. The validator permits first-person wording only in the opening and closing paragraphs of an article. Keep design goals, lab observations and production results distinct. Preserve existing heading IDs when renaming sections.

The validation suite checks rendered prose, labels, metadata, feeds and the machine-readable guide. It excludes code and marked quotations from the prose check. Review both languages manually for repetition and implied first-person verbs.

- Write articles in English. Preserve historical inbound URLs in the route map. Use `date` for first publication and change `lastmod` for substantive edits. Before the first deployment, confirm that these dates reflect publication.
- Add articles under `content/articles/`. Use a short `seotitle` for long headlines, set a distinct description and list related page paths without language prefixes. The site builds both feeds, cards, structured data and sitemaps automatically. Add selected reading to `static/llms.txt`.
- Keep project paths under `content/projects/`. The repository never owns the project sites under `/ctx/`, `/rattler/` or `/llm-bench/`. See [search and maintenance](docs/seo.md).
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
