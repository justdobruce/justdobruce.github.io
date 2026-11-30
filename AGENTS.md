# Website maintenance rules

## Scope and source of truth
- Public site: https://justdobruce.github.io/
- Repository: justdobruce/justdobruce.github.io, branch main.
- Fetch and inspect the latest repository files before editing; local copies can be stale.
- site.json is the canonical content source; cms.js renders it and .pages.yml defines Pages CMS editing.
- Keep the existing Pages CMS integration and its data structure compatible. Preserve unknown fields and all languages.
- Content and media changes must remain manageable in Pages CMS without Codex or programming.
- The owner authorized a Cloudflare Worker on the Free plan for secure GitHub authentication and inline publishing. Keep Pages CMS available and compatible. No paid plan, payment method, or additional service may be introduced.
- Do not present browser-only edits, contenteditable, hidden admin buttons, or localStorage changes as authenticated publishing.

## Repository map

| Path | Role |
| --- | --- |
| `index.html`, `styles.css`, `cms.js` | Static entry point, responsive layout and theme, and shared visitor and preview renderer. Routes use fragments such as `#/about?lang=ko` and `#/page/reading?lang=ja`. |
| `site.json`, `.pages.yml`, `uploads/` | Published content and language variants, Pages CMS schema, and shared media. `CMS-BACKUP.json` records the original migration. |
| `inline-editor.js`, `editor-core.js`, `editor-studio.js` | Browser login UI, editor operations, and authenticated post manager and rich-text composer. |
| `translation.js` | On-device translation, per-field state, and manual translation locks. |
| `render-source.js`, `richtext-source.js`, `build-editor.mjs`, `pnpm-lock.yaml`, `vendor/` | Sanitizer and rich-text bundle sources, dependency lockfile, build script, and checked-in bundles and licenses. |
| `editor-server/worker.mjs`, `editor-server/wrangler.toml` | Cloudflare Worker authentication and repository writes. Worker deployment is separate from GitHub Pages. |
| `CMS-GUIDE.md`, `EDITOR-GUIDE.md` | Owner instructions for Pages CMS and the on-site editor. |

## Codex Cloud and mobile publishing

- Use the current Codex Cloud environment for this repository with the owner's GitHub connection scoped to `justdobruce/justdobruce.github.io`. Use private environment access. GitHub's built-in connection supplies Git access. Keep Cloudflare Worker credentials out of the environment.
- Start mobile tasks in ChatGPT → Codex using the published repository environment. Fetch `origin/main` at the start of each task and inspect its current content. Work from that commit on a task branch and keep work in Git if it needs to carry over to a new task.
- Review the changes and test results in a pull request. Before merging, verify that `main` still matches the base you reviewed. If it moved, report the conflict and leave the concurrent edits intact. Merge into `main` only when publication is authorized. Verify the `pages build and deployment` run for the resulting `main` SHA in GitHub Actions and check the changed content or asset on the public site.
- Publishing the Cloud environment makes its setup available to new tasks. GitHub Pages publishes the website after the change reaches `main`. Keep the existing branch-based Pages setup, Pages CMS, and on-site editor.
- Use the existing ChatGPT plan's included Codex Cloud allowance. Stop if access or usage requires a plan upgrade, extra credits, metered charges, or a payment method.

## Preview and checks

- Serve the repository root with `python3 -m http.server 8000 --bind 127.0.0.1` and open `http://127.0.0.1:8000/`. Use HTTP so the renderer can fetch `site.json`. The committed `vendor/` bundles let the static site run without a dependency install or build.
- For editor dependency or bundle changes, use Node.js 24 and pnpm 11. Install with `pnpm install --frozen-lockfile --ignore-scripts` and rebuild with `pnpm build`. Inspect the generated changes and bundled licenses.
- Run `node check-translations.mjs` for legacy source translations, `node cms-check.mjs` for the current CMS data and routes, and `node editor-server/worker.test.mjs` for mocked Worker and editor checks. Run `node translation.test.mjs` with the locked dependencies installed. Check the current site in a browser in all four languages, including a category and a detail route. Check responsive layout and both themes for UI changes.
- Use public routes and mocked Worker tests for Cloud smoke checks. Verify real owner sign-in, authenticated draft saves and publication separately when those flows are in scope and appropriate access is available.

## Zero cost is mandatory
- Initial setup, hosting, authentication, CMS, content storage, API usage, editing, uploads and ongoing operation must incur no additional charges.
- Use existing GitHub Pages and Pages CMS within their free limits.
- Never enroll in paid plans, trials that convert to paid plans, metered paid products, or services requiring payment details or automatic payment.
- When free limits are reached, stop the affected operation and explain the limit; never upgrade or incur charges automatically.
- Do not add paid translation or AI APIs. All four language variants remain editable. English is the source for automatic translation.
- Third-party free plans have quotas and may change. Recheck relevant official terms before adding services; do not promise unlimited storage or permanent external pricing.
- If a feature cannot meet the free and security constraints, report the limitation and free alternatives before implementing it.

## Authentication and authorization
- Pages CMS uses the owner's GitHub authentication and actual repository permissions.
- Do not grant collaborators, broaden app permissions, change repository visibility, or add authentication providers unless explicitly requested.
- Never put passwords, access tokens, client secrets, private keys, or session credentials in source code, content, URLs, logs, or public files.
- Ordinary visitors must not gain repository write access. Hiding buttons is not authorization.
- Keep the public repository public for the chosen free GitHub Pages setup. Editing content does not require toggling visibility.
- Unpublished content in this public repository is not private, including historical versions.

## Safe concurrent edits and preservation
- Read the latest remote commit and file SHA before a write. Use optimistic concurrency checks with the base SHA or commit.
- If the base changes, stop and report the conflict. Never force-push or blindly overwrite content from Pages CMS or another editor.
- Git history must preserve recoverable changes. Do not rewrite history to resolve content conflicts.
- Back up current content before migrations; preserve existing IDs, parent/category relations, publication status, order, assets, profile, CV and links.
- Keep en/ko/ja/zh-Hans consistent when translating requested edits. Do not invent personal experiences.
- When editing files in Codex Local or Cloud, update the affected translations and fingerprints in the same change where possible. The CLI and GitHub Pages do not run the Chrome translation model.
- Keyword buttons, their ordering and generated introduction text must use the same canonical child-page data.

## Publishing and verification
- Pages configuration: Deploy from a branch, main, /(root), HTTPS enforced.
- Saving content in Pages CMS commits to GitHub; GitHub Pages then deploys asynchronously.
- Verify the deployment result and live content before claiming publication succeeded.
- If visibility was toggled and Pages is unavailable, inspect Settings > Pages; publishing may be disabled with branch None.
- Preserve existing layout, multilingual routing, mobile behavior, dark/light modes and unrelated sections.
- For authentication/editor changes, test authorized and unauthorized access, creation/edit/delete, uploads, cancellation/preview, conflict rejection and deployment as applicable.
- Clearly distinguish implemented and verified behavior from proposed or untested features.


## Inline editor architecture
- inline-editor.js and editor-core.js edit the same site.json structure used by Pages CMS. cms.js remains the shared visitor/preview renderer.
- editor-server/worker.mjs performs GitHub App login, numeric owner identity and admin/write permission checks on every protected request.
- GitHub credentials stay in Worker secret bindings; browser session bearer stays in memory only. Never persist it in browser storage or URLs.
- Publish site.json and new uploads atomically using a commit whose only parent is the observed main head and a non-forced ref update. Reject conflicts without changing main.
- Restrict API writes to site.json and newly generated uploads/inline-* image/PDF paths, on main (publication) or editor-drafts (autosave) only. Never add arbitrary repository write endpoints.

## Rich editor and translation maintenance
- editor-studio.js is the authenticated post manager/composer. TipTap MIT, DOMPurify and KaTeX are locally bundled in vendor; use the checked-in sources, lockfile, and build script at the repository root.
- Rich text is a `richtext` block with canonical `html`, defined in .pages.yml. Always sanitize visitor rendering and preview. Never execute stored HTML or allow arbitrary iframes/scripts.
- site.json on main is published content; the same schema on editor-drafts is the persistent draft, marked with _draftBase and _draftSavedAt. Draft saves must never update main or trigger Pages publication.
- Check both main base and observed draft head before draft writes. Non-forced reference updates preserve concurrent drafts. Publishing a resumed draft copies only referenced validated upload blobs into main.
- Browser sessions stay in memory. No test authentication bypass, tokens or credentials may be shipped. qa-studio.html is local-only and must never be published.
- translation.js uses the owner's on-device Chrome Translator API only. No paid translation endpoint, billing setup, proxy scraping, cloud inference or automatic paid fallback may be added.
- Keep stable content IDs, per-field translationState, source fingerprints, manual language locks and shared media URLs. Preserve code/math/glossary terms. Failed translations must preserve last good text and remain visibly retryable.
- Browser support and language-pack activation are real limitations; do not promise mobile/background-server translation or claim mocked translator tests prove actual model quality.
- Keep Pages CMS rich-text HTML compatibility and unknown metadata. Rebuild vendor bundles after dependency/source changes, preserve open-source licenses, and test sanitization, draft isolation, permissions, conflicts and four-language routing.
- Free quota exhaustion must fail closed for editing while leaving the existing public Pages website available.
- Setting a Worker URL or publishing static editor files alone does not complete authentication. Validate the real GitHub App integration before claiming the editor is live.

## Four-language CMS workflow in Codex Local and Cloud

- Keep language order English, 한국어, 日本語, 简体中文. Use `en`, `ko`, `ja`, and `zh-Hans` in site data, URLs, and document language. The Chrome API uses `zh` for Simplified Chinese.
- Start from current `main` and keep profile text, category fields, page titles and summaries, menu text, and block content in `site.json`. Use English as the canonical source. The shared field paths and fingerprint function are in `languages.js`. Preserve IDs, media references, translation locks, and metadata in `.pages.yml` and `site.json`.
- For each changed English field that you translate directly, record the new English `fingerprint` on the reviewed language in `translationState[path].targets[language]` with `status: 'complete'`. Keep prior state for other languages. Existing content can also have a shared reviewed hash under `translationState[path].hash` with `source: 'en'`. Missing and outdated unlocked translations display current English until a translation is saved.
- In the authenticated editor, activate the English-to-Korean, Japanese, and Simplified Chinese language packs in supported desktop Chrome. Translation runs on edits, when saving or publishing, and from the translation status panel. Sync skips completed translations for the same English fingerprint and preserves locked manual translations.
- Pages CMS writes directly to GitHub. After a CMS save, open the site's authenticated editor, sync from the translation status panel and publish the result. This is also the fallback workflow if automatic sync was unavailable on mobile. Use the stored variants or translate the changed fields with Codex when Chrome is unavailable.
- Verify a category, detail, and post in all four languages, including a rich-text internal link, refresh, and a bare URL after selecting a language. Check an English-only field and a stale translation for fallback. Keep the legacy `content.js` and `i18n.js` backup path separate from the active CMS renderer.
