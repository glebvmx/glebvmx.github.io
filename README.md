# Gleb Orlioglo — engineering website

Bilingual static site for [glebvmx.github.io](https://glebvmx.github.io/). Hugo renders the site in English and Russian. JavaScript only persists a theme choice. Inter and IBM Plex Mono are served locally with their licenses.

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

## Editing

Use first person on the homepage, the About page, and in the opening and closing paragraphs of articles. In the body of technical material, describe the event, the component that acted and the evidence for the outcome. The validator permits first-person wording only in those two edge paragraphs of an article. Keep design goals, lab observations and production results distinct. Preserve existing heading IDs when renaming sections.

The validation suite checks rendered prose, labels, metadata, feeds and the machine-readable guide. It excludes code, terminal output and marked quotations from the prose check. Review both languages manually for repetition and implied first-person verbs.

- Pair every English Markdown file with a Russian one at the same path. Use `date` for first publication and change `lastmod` for substantive edits. Before the first deployment, confirm that these dates reflect publication.
- Add articles under `content/articles/`. Use a short `seotitle` for long headlines, set a distinct description and list related page paths without language prefixes. The site builds both feeds, cards, structured data and sitemaps automatically. Add selected reading to `static/llms.txt`.
- Keep project paths under `content/projects/`. The repository never owns the project sites under `/ctx/` or `/llm-bench/`. See [search and maintenance](docs/seo.md).
- Use only public sources. Never place resumes, contact information, internal addresses, credentials or operational logs in source files or the deploy directory.

## Publishing operational evidence

Use only reviewed, anonymized excerpts. Remove identifiers before rendering and keep the originals and private evidence ledger outside the repository. Inspect every image visually and with OCR. Store the metadata-free PNG in `static/evidence/` and its approved text, dimensions, date and localized captions in `data/captures.json`. Use the `capture` shortcode with the matching key. Keep lab results separate from production observations.

The build moves the default language sitemap to the root and creates compatibility redirects after generating previews. To move an article, update the route map and redirect checks along with both translations.

## Deployment

Use a public repository named `glebvmx.github.io` under `glebvmx`. Choose **Settings → Pages → GitHub Actions**. Preserve any existing history. Submit changes through a branch and PR. Check the deployment environment allows the main branch.

The workflow tests pull requests with read-only access. A main branch push or main branch manual run verifies the pinned site, checks the existing project pages, uploads only `public/` and publishes through the GitHub Pages deployment API. The smoke job compares live HTML to the uploaded artifact and checks the project pages again. It retries to allow for CDN propagation. Only the deployment job has Pages and OIDC write permissions.

## Rollback

1. Identify the most recent successful deployment with a passing smoke job. Record its commit. If there is no known good release, use Pages settings to unpublish only this root site while repairing it. Leave project repositories and their Pages configuration untouched.
2. On a clean branch from main, restore the previous reviewed delivery directory with `git restore --source=GOOD_SHA --staged --worktree -- delivery`. Restore the corresponding source and tests if needed. Do not regenerate checksums.
3. Verify the archive using the commands above. Commit the rollback, open a PR, review and merge after checks. Confirm the deployment and run `node scripts/smoke.mjs` against the same pinned site.
