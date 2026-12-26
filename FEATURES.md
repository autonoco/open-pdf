# Features

Every feature of open-pdf and where its code lives. Find the feature here, then open its area file for the code and tests.

**Keep it current in the same pull request.** Add or change the feature in its `feature-map` file, then run `node scripts/feature-map.mjs`, which writes the tables below. CI runs `node scripts/feature-map.mjs --check` and fails when a path is gone, or when a new folder or a file over 300 lines is in no feature.

No tag means live. _(partial)_ means some of it works. _(behind a flag)_ means off by default. _(retired, code remains)_ means do not build on it.

<!-- index:start -->

### [Rendering, export and tooling](feature-map/rendering-export-and-tooling.md)

| Feature | What it does | Start in |
| --- | --- | --- |
| Render a document to PDF | Turns a document component into real PDF bytes in the browser, off the main thread. | `packages/core/src/app/lib/pdf/render-worker.ts` |
| Document file format | Defines what a document file exports: one component, its `meta`, and `pageOptions` for size, margins, fonts, header and footer. | `packages/core/src/index.ts` |
| Download the PDF | Saves the open document as a PDF, rendered again without inspector links. | `packages/core/src/app/lib/pdf/use-doc-pdf.ts` |
| Export to Word _(partial)_ | Writes the document as an editable `.docx` file, which Google Docs can also open. | `packages/core/src/export/docx.ts` |
| Export to Markdown | Writes the document as a Markdown file. | `packages/core/src/export/markdown.ts` |
| Export from the command line | Renders one, several or all documents to files without opening a browser. | `packages/core/src/cli/export.ts` |
| Document card previews | Shows the first page of a document on cards, from a published image when there is one, otherwise by rendering it. | `packages/core/src/app/lib/pdf/doc-pdf-thumb.tsx` |
| Document list for a host | Gives a host a page that lists every document id, and one that shows a document's first page ready for a screenshot. | `packages/core/src/app/gallery-capture.tsx` |
| Run the dev server | Serves the workspace with live preview and editing. | `packages/core/src/cli/dev.ts` |
| Restart the dev server from the app | Restarts the server process without going back to the terminal, for example after an update. | `packages/core/src/vite/routes/restart.ts` |
| Build and preview a static site | Builds the viewer and all documents into static files that any host can serve. | `packages/core/src/cli/build.ts` |
| Find documents in the workspace | Scans the docs folder and gives the app each document's id, theme, date and loader. | `packages/core/src/vite/open-pdf-plugin.ts` |
| Workspace settings _(partial)_ | Sets folders, port, base path, allowed hosts and which parts of the viewer a built site shows. | `packages/core/src/config.ts` |
| Dev server endpoints and request checks | Registers the `/__*` endpoints the app uses, and refuses writes that come from another site or have the wrong content type. | `packages/core/src/vite/api-plugin.ts` |
| Checksums on dev server responses | Adds a `Content-Digest` header to dev server responses, so a host that relays them can detect damaged bodies. | `packages/core/src/vite/content-digest-plugin.ts` |
| Report render failures to a host | Sends render and export errors, with web addresses removed, to the host that serves the site. | `packages/core/src/app/lib/pdf/report-error.ts` |
| Agent skills in a workspace | Installs the skills that teach a coding agent to write, theme and edit documents, and keeps them up to date. | `packages/core/src/cli/sync.ts` |
| Update the package | Installs the latest `@autono/open-pdf` with the workspace's package manager, then syncs the skills. | `packages/core/src/shared/update-package.ts` |
| Vite version check | Stops with a clear message when the workspace resolves two different versions of Vite. | `packages/core/src/cli/preflight.ts` |
| Create a new workspace | Asks for a folder and package manager, copies the starter workspace, installs it and makes the first git commit. | `packages/cli/src/index.ts` |
| Demo workspace | A workspace that uses the local packages, for trying framework changes. | `apps/demo/docs/getting-started/index.tsx` |
| Documentation site | The public guide and reference, written for Mintlify. | `docs/docs.json` |
| Marketing site | The one-page site that introduces open-pdf. | `apps/web/app/page.tsx` |
| Release to npm | Tags the next minor version, stamps it into both packages, publishes them and writes a GitHub release. | `.github/workflows/release.yml` |
| Pull request checks | Runs the feature map check, format, lint, types, unit tests and browser tests. | `.github/workflows/ci.yml` |
| Changeset notes _(retired, code remains)_ | Short change notes from an older release process. | `.changeset` |
| Skills for working on this repository | Design, React and shadcn guidance for coding agents that change the framework itself. These do not ship to users. | `.agents/skills` |
| Engine research and build plan | The original plan and the experiments that led to the choice of PDF engine. | `notes/PLAN.md` |

### [Viewer and editing](feature-map/viewer-and-editing.md)

| Feature | What it does | Start in |
| --- | --- | --- |
| Read a document | Shows a document as real PDF pages, with the title, page count, render time and page thumbnails. | `packages/core/src/app/routes/doc.tsx` |
| Refresh when the source changes | Renders the open document again as soon as its source file is saved, so an agent's edits show without a reload. | `packages/core/src/vite/open-pdf-plugin.ts` |
| Browse documents | Lists every document as a card with its first page, with search and sorting. | `packages/core/src/app/routes/home.tsx` |
| Rename, duplicate or delete a document _(partial)_ | Changes a document's title, copies its folder, or removes it from disk. | `packages/core/src/editing/doc-ops.ts` |
| Folders | Groups documents into named folders with an emoji or color, and lets you drag to move or reorder them. | `packages/core/src/app/components/sidebar/sidebar.tsx` |
| Command menu | Jumps to a document, folder or page, and switches appearance or language, from the keyboard. | `packages/core/src/app/components/command/home-command-menu.tsx` |
| Light and dark appearance | Switches the app between light, dark and the system setting. | `packages/core/src/app/components/theme-toggle.tsx` |
| Interface language _(partial)_ | Shows the app in English, Japanese, Simplified Chinese or Traditional Chinese. | `packages/core/src/app/lib/locale-store.ts` |
| Themes gallery | Shows each theme's description, palette and demo pages, and the documents that use it. | `packages/core/src/app/routes/themes.tsx` |
| Start from a template | Creates a new document from a ready-made invoice, report, form or other template. | `packages/core/src/app/components/templates/templates-gallery.tsx` |
| Asset library _(partial)_ | Uploads, previews, renames, deletes and sorts the images and fonts shared by all documents, and marks the unused ones. | `packages/core/src/app/components/asset-view.tsx` |
| Find a brand logo | Searches the public svgl logo library and saves a logo as an asset. | `packages/core/src/vite/routes/svgl.ts` |
| Add a Google font | Searches Google Fonts and saves a font file as an asset, so the PDF engine can embed it. | `packages/core/src/vite/routes/gfonts.ts` |
| Inspect an element _(partial)_ | Outlines each element on the PDF page and shows the source line behind the one you click. | `packages/core/src/app/lib/pdf/inspect-overlay.tsx` |
| Edit text on the page | Changes the words and inline formatting of the selected element and writes them into the source. | `packages/core/src/app/components/inspector/rich-content-field.tsx` |
| Leave a note for the agent | Saves a comment on the selected element inside the source, for an agent to apply later. | `packages/core/src/editing/comments.ts` |
| Tell the agent what is open _(partial)_ | Writes the open document and selected element to a file, so an agent knows what "this" means. | `packages/core/src/vite/current-plugin.ts` |
| Edit a published site _(behind a flag)_ | Lets a reader edit text on a built site that a host serves, without a dev server, and shows publishing progress. | `packages/core/src/app/lib/inspector/worker-editor.ts` |
| Switch a published site to the live editor _(behind a flag)_ | Reloads a built site with `?edit=1`, so a host can send the reader to a running dev server. | `packages/core/src/app/lib/hosted-editor.ts` |
| Old inspector panel _(retired, code remains)_ | A side panel for style, image and crop edits with a save bar and undo, from before the current selection card. | `packages/core/src/app/components/inspector/inspector-provider.tsx` |
| Style panel and design tokens _(retired, code remains)_ | A panel that edited a document's exported `design` object: palette, fonts, type scale and radius. | `packages/core/src/vite/design-plugin.ts` |
| Speaker notes and page reordering _(retired, code remains)_ | Endpoints that wrote notes per page and moved, copied or removed pages when a document was a list of page components. | `packages/core/src/vite/notes-plugin.ts` |

<!-- index:end -->
