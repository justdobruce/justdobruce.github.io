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

## Zero cost is mandatory
- Initial setup, hosting, authentication, CMS, content storage, API usage, editing, uploads and ongoing operation must incur no additional charges.
- Use existing GitHub Pages and Pages CMS within their free limits.
- Never enroll in paid plans, trials that convert to paid plans, metered paid products, or services requiring payment details or automatic payment.
- When free limits are reached, stop the affected operation and explain the limit; never upgrade or incur charges automatically.
- Do not add paid translation or AI APIs. English, Korean and Japanese remain individually editable.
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
- Keep en/ko/ja consistent when translating requested edits. Do not invent personal experiences.
- Do not assume that updating English automatically translates other languages.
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
- editor-studio.js is the authenticated post manager/composer. TipTap MIT, DOMPurify and KaTeX are locally bundled in vendor; sources, pinned dependencies and build script are in inline-tools in the maintenance workspace.
- Rich text is a `richtext` block with canonical `html`, defined in .pages.yml. Always sanitize visitor rendering and preview. Never execute stored HTML or allow arbitrary iframes/scripts.
- site.json on main is published content; the same schema on editor-drafts is the persistent draft, marked with _draftBase and _draftSavedAt. Draft saves must never update main or trigger Pages publication.
- Check both main base and observed draft head before draft writes. Non-forced reference updates preserve concurrent drafts. Publishing a resumed draft copies only referenced validated upload blobs into main.
- Browser sessions stay in memory. No test authentication bypass, tokens or credentials may be shipped. qa-studio.html is local-only and must never be published.
- translation.js uses the owner's on-device Chrome Translator API only. No paid translation endpoint, billing setup, proxy scraping, cloud inference or automatic paid fallback may be added.
- Keep stable content IDs, per-field translationState, source fingerprints, manual language locks and shared media URLs. Preserve code/math/glossary terms. Failed translations must preserve last good text and remain visibly retryable.
- Browser support and language-pack activation are real limitations; do not promise mobile/background-server translation or claim mocked translator tests prove actual model quality.
- Keep Pages CMS rich-text HTML compatibility and unknown metadata. Rebuild vendor bundles after dependency/source changes, preserve open-source licenses, and test sanitization, draft isolation, permissions, conflicts and three-language routing.
- Free quota exhaustion must fail closed for editing while leaving the existing public Pages website available.
- Setting a Worker URL or publishing static editor files alone does not complete authentication. Validate the real GitHub App integration before claiming the editor is live.
