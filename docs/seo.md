# Search visibility and maintenance

## Owner actions after HTTPS deployment

Use the exact URL prefix `https://glebvmx.github.io/`. The hosted site controls its HTML. It does not control DNS for the shared parent domain.

1. Add the URL prefix in [Google Search Console](https://search.google.com/search-console/). Choose HTML tag verification and copy only its public content value into `params.verification.google-site-verification` in `hugo.toml`.
2. Add the site in [Bing Webmaster Tools](https://www.bing.com/webmasters/). Import a verified Search Console property if offered, or use meta verification. Set `msvalidate` to the public content value for `msvalidate.01`.
3. Add the same HTTPS property in [Yandex Webmaster](https://webmaster.yandex.ru/). Follow the [HTML verification instructions](https://yandex.ru/support/webmaster/ru/service/rights) and set `yandex-verification`.
4. Deploy the three configured values through a PR. Check the live homepage source, complete verification in each console and retain the public tags. Keep passwords, API keys and session credentials out of the site.
5. Submit [the sitemap](https://glebvmx.github.io/sitemap.xml) in each console. Confirm the English sitemap can be fetched and processed. Keep the English sitemap at the site root so all listed URLs fall under its directory. Record processing errors separately from the number of indexed URLs.

## Checking discovery

Use URL Inspection in Google and Bing and the URL status tools in Yandex. Start with the English homepage, the separate blog, the Qedran, CLAVIRT, HOP NOS and CTX project pages. Compare live HTTP status, crawl permissions, rendered text and canonical selection. Request recrawling after material changes. A successful deployment or sitemap fetch alone cannot establish indexing.

Review clicks, impressions and query trends by language and page monthly. Compare equivalent date windows for the two name spellings, the GitHub handle, project names and engineering topics. Investigate crawl errors, unexpected canonicals and localized pages returning a fallback language. No visitor analytics are required for this process.

The [Google guidance for AI search](https://developers.google.com/search/docs/appearance/ai-features) and [Bing sitemap guidance](https://blogs.bing.com/webmaster/2025/7/Keeping-Content-Discoverable-with-Sitemaps-in-AI-Powered-Search/) inform the use of crawlable links and useful text. [Localized pages](https://developers.google.com/search/docs/specialty/international/localized-versions) use reciprocal absolute alternate URLs with an English default. Check [Yandex sitemap processing](https://yandex.ru/support/webmaster/ru/indexing-options/sitemap) after changes.

The root robots file allows crawlers, including [OAI-SearchBot](https://developers.openai.com/api/docs/bots/), and applies to project paths on this host too. Review changes carefully. The experimental `llms.txt` gives readers a small source directory. It cannot guarantee citations or ranking.

The portfolio publishes one English page per canonical URL. The separate blog maintains its own feed, sitemap and article URLs. Keep the public GitHub profile in the person's `sameAs`; link source code only for public projects. CI checks these relations against the published HTML and requests the canonical pages with a Googlebot user agent to verify their text, markup and snippet directives. Use URL Inspection for Google's own crawl and selected canonical.

AI Overviews draw from pages eligible for Search snippets. Keep the primary text in HTML and review changes to robots directives or `data-nosnippet` attributes. The graph describes the author and projects using [Google's standard search requirements](https://developers.google.com/search/docs/fundamentals/ai-optimization-guide).

The CLAVIRT developer alpha links to the public Go source and Apache-2.0 license. The demo and Terraform examples track the main branch. Keep these links separate from stable releases and check both language variants.

## Adding a project

The English research page lives under `/projects/rattler/`. Keep `/rattler/` external. Use `data/rattler.json` for proof revisions, check runs, scope and status definitions. The fork lists Gleb Orlioglo as maintainer and links to Anthropic’s original work.

1. Copy an English article in `content/projects/`. Choose one shared slug, title, card order, concise summaries, a technology list and related reading. Write the heading, description and body in English. Add a corresponding icon to the icon partial.
2. For a public release, verify repository ownership, source authority, license, implementation language, docs, report and release URLs. Extend the allowlist in `scripts/releases.mjs`, seed the verified record and adapt the software schema to the project's language and license. Keep unreleased projects to approved design goals.
3. Choose durable primary sources. Link the project and relevant articles in both directions. Update the public reading list and any project smoke targets.
4. Run all checks in the README. Confirm the English canonical URLs, alternates, generated image and graph. After deployment use the [Schema.org validator](https://validator.schema.org/) and inspect each new URL in the consoles. Rich-result eligibility is separate from JSON-LD validity.

## Removed pages and redirects

GitHub Pages serves static files and has no server-side redirect rules, so redirects are compatibility pages emitted by `scripts/finalize.mjs` from `scripts/routes.mjs`: the target canonical, a zero-delay meta refresh and a passthrough of the URL fragment. The old URL answers HTTP 200 with a short body; search engines treat the zero-delay refresh together with the canonical as a redirect signal, though weaker than a 301.

Articles removed together with their project page contraction redirect from both historical URL sets to the remaining English project page. The mapping sends `virtual-infrastructure-control-plane` and `recoverable-vm-operations` to `/projects/clavirt/`, `linux-network-os-go-userland`, `network-appliance-kernel-upgrades` and the older `linux-network-os-go-buildroot` to `/projects/hop-nos/`. Removed screenshots and social previews are listed as intentional 404s in the `gone` export and must stay out of the build and the sitemaps.

Redirect pages stay out of the sitemap, RSS feeds and `llms.txt` and carry no `noindex` directive. After changing the map, rebuild and pin a new release archive so the deployed `public/` matches the scripts.

## Feed migration

The portfolio feed stays at [index.xml](https://glebvmx.github.io/index.xml). The [old feed URL](https://glebvmx.github.io/ru/index.xml) carries a single English migration notice with the [new subscription URL](https://glebvmx.github.io/blog-ru/index.xml). Readers that ignore the feed relocation hint require a manual subscription change. Article bodies and Russian feed items belong only to the separate blog.
