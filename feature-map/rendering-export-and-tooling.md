# Rendering, export and tooling

Part of the [feature map](../FEATURES.md). Edit this file, then run `node scripts/feature-map.mjs`.

**How it works**

- `packages/core` is the npm package `@autono/open-pdf`: the viewer, the Vite plugins, the exporters and the `open-pdf` command. `packages/cli` is `@autono/create-open-pdf`, which only creates new workspaces.
- A document is a React component styled with the `tw` prop. The takumi-pdf engine, a WASM module, lays it out and writes the PDF bytes. The browser runs it in `packages/core/src/app/lib/pdf/render-worker.ts` and the command line runs it in `packages/core/src/cli/export.ts`.
- Both paths share page defaults, header and footer insets and image collection from `packages/core/src/shared/takumi-doc.ts`. Change defaults there, not in one path.
- Word and Markdown exports do not read the PDF. They walk the same element tree in `packages/core/src/export/editable.ts`.
- The dev server and the static build both use the Vite config from `packages/core/src/vite/config.ts`. Its root is the app source inside the package, not the user's workspace.
- Workspace content reaches the app through virtual modules named `virtual:open-pdf/...`, typed in `packages/core/src/app/virtual.d.ts`. In a static build they are fixed when the site is built.
- The git tag is the version. `.github/workflows/release.yml` tags, stamps and publishes on every push to main, and nothing is committed back.

**Names that mislead**

- **packages/cli**: the workspace creator. The `open-pdf` command itself is in `packages/core/src/cli/run.ts`.
- **allowHtmlDownload**: there is no HTML export. The option is documented, but only an unused menu reads it, so it does nothing.
- **themes in apps**: "theme" can mean a document theme in the workspace or the app's light and dark mode. They share no code.
- **docs**: `docs` in this repository is the documentation site. In a workspace, the docs folder holds the documents.

**Traps**

- The preview PDF carries hidden link annotations for the inspector. Any new download path must render again without them, as `renderCleanPdf` in `packages/core/src/app/lib/pdf/use-doc-pdf.ts` does.
- `packages/core/src/export/docx.ts` turns a custom width and height into A4, writes numbered lists as bullets, and labels every image that is not a PNG as a JPEG.
- `packages/core/src/cli/preview.ts` has no option for the output folder or base path. It does not serve a build made with `--out-dir`, and a build made with `--base` on the command line loads its files from the wrong path.
- `docs/reference/cli.mdx` leaves out the `--base` and `--assets-dir` flags of build and the `md` export format.
- `packages/core/src/cli/export.ts` drops the query string from remote image addresses, so an image that needs one shows in the preview but fails in the command line export.
- `AGENTS.md` tells you to add a changeset and mentions `pnpm release`. Neither script exists in the root `package.json`, and `.github/workflows/release.yml` ignores `.changeset`. `CLAUDE.md` describes the real process.
- `apps/demo/README.md` says a document exports an array of page components. The renderer takes one component, as `docs/authoring/documents.mdx` says.
- `.github/workflows/release.yml` does not wait for `.github/workflows/ci.yml` and runs no tests itself, so a push to main publishes even when CI fails.

## Render a document to PDF

Turns a document component into real PDF bytes in the browser, off the main thread.

- Reach: automatic wherever a document, theme demo or template is shown
- Start: `packages/core/src/app/lib/pdf/render-worker.ts`
- Code: `packages/core/src/app/lib/pdf/use-doc-pdf.ts` (one shared worker, request order and hooks), `packages/core/src/shared/takumi-doc.ts` (page defaults, header and footer insets, image list)
- Proof: `packages/core/src/app/lib/pdf/use-doc-pdf.test.ts`, `packages/core/src/shared/takumi-doc.test.ts`, `packages/core/e2e/tests/viewer.spec.ts`
- Docs: `docs/authoring/pagination.mdx`

## Document file format

Defines what a document file exports: one component, its `meta`, and `pageOptions` for size, margins, fonts, header and footer.

- Reach: `import { ... } from '@autono/open-pdf'` in a document
- Start: `packages/core/src/index.ts`
- Code: `packages/core/src/app/lib/sdk.ts` (types), `packages/core/env.d.ts` (asset types), `packages/core/skills/doc-authoring/SKILL.md` (rules agents follow)
- Proof: `packages/core/e2e/tests/hmr.spec.ts` checks the error for a file that exports no component
- Docs: `docs/authoring/documents.mdx`

## Download the PDF

Saves the open document as a PDF, rendered again without inspector links.

- Reach: Export, then PDF, on a document page
- Start: `packages/core/src/app/lib/pdf/use-doc-pdf.ts`
- Code: `packages/core/src/app/routes/doc.tsx` (menu and file save), `packages/core/src/app/lib/pdf/render-worker.ts` (clean render)
- Proof: `packages/core/e2e/tests/viewer.spec.ts`
- Docs: `docs/export.mdx`

## Export to Word

Writes the document as an editable `.docx` file, which Google Docs can also open.

- Reach: Export, then Word, on a document page, or `open-pdf export --format docx`
- Start: `packages/core/src/export/docx.ts`
- Code: `packages/core/src/export/editable.ts` (shared entry), `packages/core/src/export/tw-styles.ts` (`tw` classes to text and table styles)
- Proof: `packages/core/e2e/tests/viewer.spec.ts` checks that a file is saved, nothing checks its layout
- Docs: `docs/export.mdx`
- Status: partial. Custom page sizes, numbered lists, inline SVG, images in the header or footer and custom fonts are not carried over.

## Export to Markdown

Writes the document as a Markdown file.

- Reach: Export, then Markdown, on a document page, or `open-pdf export --format md`
- Start: `packages/core/src/export/markdown.ts`
- Code: `packages/core/src/export/editable.ts` (shared entry)
- Proof: `packages/core/src/export/markdown.test.tsx`, `packages/core/e2e/tests/viewer.spec.ts`
- Docs: `docs/export.mdx`

## Export from the command line

Renders one, several or all documents to files without opening a browser.

- Reach: `open-pdf export`
- Start: `packages/core/src/cli/export.ts`
- Code: `packages/core/src/cli/run.ts` (options), `packages/core/src/shared/takumi-doc.ts` (same defaults as the preview)
- Data: the export folder in the workspace
- Proof: none
- Docs: `docs/export.mdx`

## Document card previews

Shows the first page of a document on cards, from a published image when there is one, otherwise by rendering it.

- Reach: cards on the home page, and the documents listed on a theme's page
- Start: `packages/core/src/app/lib/pdf/doc-pdf-thumb.tsx`
- Code: `packages/core/src/vite/published-previews-plugin.ts` (reads the images at build time)
- Data: an `index.json` and PNG files in the .documents folder inside the workspace's docs folder, written by a host
- Proof: `packages/core/src/vite/published-previews-plugin.test.ts`

## Document list for a host

Gives a host a page that lists every document id, and one that shows a document's first page ready for a screenshot.

- Reach: `/__documents` and `/__documents?id=<doc id>` on any running or built site
- Start: `packages/core/src/app/gallery-capture.tsx`
- Code: `packages/core/src/app/main.tsx` (chooses this page over the app)
- Proof: none

## Run the dev server

Serves the workspace with live preview and editing.

- Reach: `open-pdf dev`
- Start: `packages/core/src/cli/dev.ts`
- Code: `packages/core/src/cli/run.ts` (all commands), `packages/core/src/cli/ui.ts` (terminal output), `packages/core/src/vite/config.ts` (Vite setup)
- Proof: `packages/core/src/cli/run.test.ts`, `packages/core/src/cli/ui.test.ts`, `packages/core/e2e/tests/cli.spec.ts`, `packages/core/src/vite/config.test.ts`
- Docs: `docs/reference/cli.mdx`

## Restart the dev server from the app

Restarts the server process without going back to the terminal, for example after an update.

- Reach: the command menu, or the sidebar footer after an update. Only when the server was started by `open-pdf dev`.
- Start: `packages/core/src/vite/routes/restart.ts`
- Code: `packages/core/src/cli/dev.ts` (parent process starts a new child on a set exit code), `packages/core/src/app/lib/use-restart-server.ts` (waits for the new process)
- Proof: `packages/core/e2e/tests/dev-api.spec.ts` checks the status endpoint only

## Build and preview a static site

Builds the viewer and all documents into static files that any host can serve.

- Reach: `open-pdf build`, with `--base`, `--assets-dir` and `--out-dir`, then `open-pdf preview`
- Start: `packages/core/src/cli/build.ts`
- Code: `packages/core/src/cli/preview.ts` (local server), `packages/core/src/vite/config.ts` (build and worker setup)
- Data: the dist folder in the workspace
- Proof: `packages/core/e2e/tests/build.spec.ts`
- Docs: `docs/reference/cli.mdx`

## Find documents in the workspace

Scans the docs folder and gives the app each document's id, theme, date and loader.

- Reach: automatic on dev, build and preview
- Start: `packages/core/src/vite/open-pdf-plugin.ts`
- Code: `packages/core/src/app/lib/docs.ts` (reads the list)
- Proof: `packages/core/src/vite/open-pdf-plugin.test.ts`, `packages/core/e2e/tests/hmr.spec.ts`

## Workspace settings

Sets folders, port, base path, allowed hosts and which parts of the viewer a built site shows.

- Reach: `open-pdf.config.ts` in the workspace. Restart the dev server after a change.
- Start: `packages/core/src/config.ts`
- Code: `packages/core/src/vite/open-pdf-plugin.ts` (loads the file and passes it to the app), `packages/core/src/vite/config.ts` (applies it to Vite)
- Proof: `packages/core/e2e/tests/build.spec.ts`
- Docs: `docs/reference/config.mdx`
- Status: partial. `allowHtmlDownload` has no effect.

## Dev server endpoints and request checks

Registers the `/__*` endpoints the app uses, and refuses writes that come from another site or have the wrong content type.

- Reach: automatic while the dev server runs, also behind a proxy that forwards the host name
- Start: `packages/core/src/vite/api-plugin.ts`
- Code: `packages/core/src/vite/routes` (one file per endpoint group), `packages/core/src/http/request-guard.ts` (origin check, and content type where a route asks for a JSON body)
- Proof: `packages/core/src/http/request-guard.test.ts`, `packages/core/e2e/tests/dev-api.spec.ts`

## Checksums on dev server responses

Adds a `Content-Digest` header to dev server responses, so a host that relays them can detect damaged bodies.

- Reach: automatic on every dev server response that is not streamed
- Start: `packages/core/src/vite/content-digest-plugin.ts`
- Proof: `packages/core/src/vite/content-digest-plugin.test.ts`

## Report render failures to a host

Sends render and export errors, with web addresses removed, to the host that serves the site.

- Reach: automatic. A site without a host ignores the missing endpoint.
- Start: `packages/core/src/app/lib/pdf/report-error.ts`
- Code: `packages/core/src/app/lib/pdf/use-doc-pdf.ts` (calls it)
- Proof: `packages/core/src/app/lib/pdf/report-error.test.ts`

## Agent skills in a workspace

Installs the skills that teach a coding agent to write, theme and edit documents, and keeps them up to date.

- Reach: `open-pdf sync:skills`, or the question `open-pdf dev` asks when they are out of date
- Start: `packages/core/src/cli/sync.ts`
- Code: `packages/core/skills` (the skills), `packages/core/src/cli/run.ts` (check at start)
- Data: `.agents/skills` in the workspace, linked from `.claude/skills`
- Proof: none
- Docs: `docs/for-agents.mdx`

## Update the package

Installs the latest `@autono/open-pdf` with the workspace's package manager, then syncs the skills.

- Reach: `open-pdf update`, or the version notice in the sidebar footer
- Start: `packages/core/src/shared/update-package.ts`
- Code: `packages/core/src/cli/update.ts` (command), `packages/core/src/vite/routes/update.ts` (endpoints), `packages/core/src/app/components/sidebar/sidebar-footer.tsx` (notice and button)
- Proof: `packages/core/src/vite/routes/update.test.ts`, `packages/core/e2e/tests/dev-api.spec.ts`
- Docs: `docs/reference/cli.mdx`

## Vite version check

Stops with a clear message when the workspace resolves two different versions of Vite.

- Reach: automatic before `open-pdf dev`, `build`, `preview` and `export`
- Start: `packages/core/src/cli/preflight.ts`
- Proof: `packages/core/src/cli/preflight.test.ts`

## Create a new workspace

Asks for a folder and package manager, copies the starter workspace, installs it and makes the first git commit.

- Reach: `npm create @autono/open-pdf@latest`
- Start: `packages/cli/src/index.ts`
- Code: `packages/cli/src/init.ts` (copies and installs), `packages/cli/src/git.ts` (first commit), `packages/cli/src/package-manager.ts` (detects npm, pnpm, yarn or bun), `packages/cli/template` (starter files), `packages/cli/scripts/sync-template-skills.mjs` (copies the skills in at build time)
- Proof: `packages/cli/src/init.test.ts`, `packages/cli/src/package-manager.test.ts`
- Docs: `docs/quickstart.mdx`

## Demo workspace

A workspace that uses the local packages, for trying framework changes.

- Reach: `pnpm dev`, or `pnpm dev:demo` for the demo alone
- Start: `apps/demo/docs/getting-started/index.tsx`
- Code: `apps/demo/package.json` (uses the workspace copy of the package)
- Proof: none

## Documentation site

The public guide and reference, written for Mintlify.

- Reach: https://docs.openpdf.sh
- Start: `docs/docs.json`
- Code: `docs/index.mdx` (home), `docs/authoring` (writing documents), `docs/reference` (commands and settings)
- Proof: none

## Marketing site

The one-page site that introduces open-pdf.

- Reach: https://openpdf.sh, or `pnpm dev:web`
- Start: `apps/web/app/page.tsx`
- Code: `apps/web/app/layout.tsx` (page frame and metadata), `apps/web/app/opengraph-image.tsx` (share image), `apps/web/wrangler.jsonc` (serves the static export on Cloudflare; no workflow in this repository deploys it)
- Proof: none

## Release to npm

Tags the next minor version, stamps it into both packages, publishes them and writes a GitHub release.

- Reach: every push to main, unless the commit message has `[skip release]`. Run it by hand with an existing tag to recover a failed release.
- Start: `.github/workflows/release.yml`
- Code: `tools/release/stamp-version.mjs` (writes the version into both packages)
- Proof: `packages/core/src/package-files.test.ts` checks that the package ships every file the app imports

## Pull request checks

Runs the feature map check, format, lint, types, unit tests and browser tests.

- Reach: every pull request and push to main or staging
- Start: `.github/workflows/ci.yml`
- Code: `packages/core/playwright.config.ts` (browser tests), `packages/core/e2e/start-dev-server.mjs` (test workspace)
- Proof: none

## Changeset notes

Short change notes from an older release process.

- Reach: none, the release workflow does not read them
- Start: `.changeset`
- Proof: none
- Status: retired, code remains

## Skills for working on this repository

Design, React and shadcn guidance for coding agents that change the framework itself. These do not ship to users.

- Reach: loaded by an agent opened at the repository root
- Start: `.agents/skills`
- Code: `.claude/skills` (links to the same skills)
- Proof: none

## Engine research and build plan

The original plan and the experiments that led to the choice of PDF engine.

- Reach: read it when you question an engine or pagination decision. Nothing runs it.
- Start: `notes/PLAN.md`
- Code: `notes/research/spikes` (engine comparisons)
- Proof: none
