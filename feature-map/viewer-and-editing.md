# Viewer and editing

Part of the [feature map](../FEATURES.md). Edit this file, then run `node scripts/feature-map.mjs`.

**How it works**

- The app is a React single page app in `packages/core/src/app/main.tsx`, with routes in `packages/core/src/app/app.tsx`. It ships as source inside the npm package and Vite serves it from there.
- A document is a folder with one entry file in the workspace. The app gets the list from the virtual module `virtual:open-pdf/docs`, written by `packages/core/src/vite/open-pdf-plugin.ts`.
- The page you see is a real PDF. A web worker (`packages/core/src/app/lib/pdf/render-worker.ts`) makes the bytes and `packages/core/src/app/lib/pdf/pdf-viewer.tsx` paints them with pdf.js.
- Edits go from the browser to `/__*` endpoints on the dev server, registered in `packages/core/src/vite/api-plugin.ts`. They rewrite the source files on disk, and the file watcher then triggers a new render. There is no database.
- Source edits are Babel syntax tree changes in `packages/core/src/editing`. The browser runs the same code when a host serves a published site (`packages/core/src/app/lib/inspector/worker-editor.ts`).
- An element on the page is tied to its source by a `line:col` tag added by `packages/core/src/vite/loc-tags-plugin.ts` and read back from PDF link annotations by `packages/core/src/app/lib/pdf/hit-map.ts`.
- View choices (sort order, grid size, language, appearance) live in the browser's localStorage, for example in `packages/core/src/app/lib/locale-store.ts`.

**Names that mislead**

- **InspectOverlay**: the live one is `packages/core/src/app/lib/pdf/inspect-overlay.tsx`. The file with the same name in `packages/core/src/app/components/inspector` is not imported by anything.
- **components/inspector**: only `packages/core/src/app/components/inspector/rich-content-field.tsx` is live in that folder.
- **Draft**: not a document state. It is the list of documents that are in no folder (`packages/core/src/files/folders.ts`).
- **Rename**: changes the title in the document's `meta`, not its id or folder name (`packages/core/src/editing/doc-ops.ts`).
- **Slides, pages, speaker notes, present mode**: left over from the slide tool this code started from. A document is now one component whose content the engine splits into pages.

**Traps**

- The whole old side panel (inspector panel, style panel, save bar, undo history) still compiles and its endpoints still pass tests, but no screen mounts it. Check imports from `packages/core/src/app/routes/doc.tsx` before you change anything there.
- `packages/core/src/vite/routes/context.ts` always looks for `index.tsx`, and source tags are only added to `.tsx` files. Discovery and export also accept `.jsx`, `.ts` and `.js`, so those documents show and export but cannot be inspected, edited, commented on, renamed or duplicated.
- `packages/core/src/app/routes/doc.tsx` always sends page index 0 to the agent cursor, so the cursor says page 1 even when the reader is further down or has selected something on a later page.
- The Comment button in `packages/core/src/app/routes/doc.tsx` also shows on a built site, where there is no `/__comments` endpoint, so the note is never saved.
- A source tag carries only line and column, not its file. `packages/core/src/vite/loc-tags-plugin.ts` also tags component files inside a document folder, while edits, notes and the agent cursor use index.tsx. Selecting an element from a component file points at the wrong line.
- Deleting an asset that a document uses rewrites the document to import ImagePlaceholder from the package (`packages/core/src/editing/revert-asset.ts`), but `packages/core/src/index.ts` does not export it. The document then stops rendering.
- Asset usage is read only from each document's index.tsx (`packages/core/src/vite/routes/assets.ts`), and the delete dialog counts only direct image tags. Other uses are deleted with no warning. Renaming an asset does not change the imports that use it.
- Text in `packages/core/src/app/routes/doc.tsx` is hard-coded English. The locale files hold strings for the old document page, so changing them there has no effect.
- `packages/core/src/vite/config.ts` starts the design plugin without the configured docs folder, so `/__design` only works when documents are in the default folder.

## Read a document

Shows a document as real PDF pages, with the title, page count, render time and page thumbnails.

- Reach: click a document on the home page, or open `/s/<doc id>`
- Start: `packages/core/src/app/routes/doc.tsx`
- Code: `packages/core/src/app/lib/pdf/use-doc-pdf.ts` (asks the worker for bytes), `packages/core/src/app/lib/pdf/pdf-viewer.tsx` (paints pages), `packages/core/src/app/lib/use-doc-module.ts` (loads the title)
- Proof: `packages/core/e2e/tests/viewer.spec.ts`, `packages/core/src/app/lib/pdf/use-doc-pdf.test.ts`
- Docs: `docs/quickstart.mdx`

## Refresh when the source changes

Renders the open document again as soon as its source file is saved, so an agent's edits show without a reload.

- Reach: save a document file while `open-pdf dev` runs
- Start: `packages/core/src/vite/open-pdf-plugin.ts`
- Code: `packages/core/src/app/lib/use-doc-module.ts` (listens for `open-pdf:doc-changed`), `packages/core/src/app/lib/pdf/use-doc-pdf.ts` (asks for a new render)
- Proof: `packages/core/e2e/tests/hmr.spec.ts`, `packages/core/src/vite/open-pdf-plugin.test.ts`

## Browse documents

Lists every document as a card with its first page, with search and sorting.

- Reach: the home page, `/`, unless `build.showDocBrowser` is off in a built site
- Start: `packages/core/src/app/routes/home.tsx`
- Code: `packages/core/src/app/routes/home-shell.tsx` (sidebar, folder data and page frame), `packages/core/src/app/lib/docs.ts` (document list), `packages/core/src/app/lib/use-doc-titles.ts` (titles for search), `packages/core/src/app/lib/last-home-location.ts` (where Back returns to)
- Data: sort order in localStorage, last place in sessionStorage
- Proof: `packages/core/e2e/tests/home.spec.ts`

## Rename, duplicate or delete a document

Changes a document's title, copies its folder, or removes it from disk.

- Reach: the menu on a document card on the home page, dev server only
- Start: `packages/core/src/editing/doc-ops.ts`
- Code: `packages/core/src/app/routes/home.tsx` (menu and dialogs), `packages/core/src/vite/routes/docs.ts` (`/__docs` endpoints), `packages/core/src/app/lib/folders.ts` (client calls)
- Data: the document's folder in the workspace
- Proof: `packages/core/src/editing/doc-ops.test.ts`, `packages/core/e2e/tests/dev-api.spec.ts`
- Status: partial. Rename and duplicate fail for documents whose entry file is not index.tsx.

## Folders

Groups documents into named folders with an emoji or color, and lets you drag to move or reorder them.

- Reach: the sidebar on the home page. Changes need the dev server; a built site shows the folders read-only.
- Start: `packages/core/src/app/components/sidebar/sidebar.tsx`
- Code: `packages/core/src/app/components/sidebar/folder-item.tsx` (one row, rename and drop), `packages/core/src/app/components/sidebar/icon-picker.tsx` (emoji and color), `packages/core/src/app/lib/folders.ts` (client state), `packages/core/src/vite/routes/folders.ts` (endpoints), `packages/core/src/files/folders.ts` (reads and writes the file)
- Data: `.folders.json` in the workspace's docs folder
- Proof: `packages/core/src/files/folders.test.ts`, `packages/core/e2e/tests/home.spec.ts`, `packages/core/e2e/tests/dev-api.spec.ts`

## Command menu

Jumps to a document, folder or page, and switches appearance or language, from the keyboard.

- Reach: Cmd+K or Ctrl+K, or the search button, on the home pages. The document page has no menu.
- Start: `packages/core/src/app/components/command/home-command-menu.tsx`
- Code: `packages/core/src/app/components/command/command-menu.tsx` (dialog, shortcut and shared commands), `packages/core/src/app/components/command/command.tsx` (list parts)
- Proof: `packages/core/e2e/tests/command-menu.spec.ts`

## Light and dark appearance

Switches the app between light, dark and the system setting.

- Reach: the toggle at the bottom of the sidebar, or the command menu
- Start: `packages/core/src/app/components/theme-toggle.tsx`
- Code: `packages/core/src/app/styles.css` (color tokens), `packages/core/src/app/index.html` (applies the stored choice before first paint)
- Data: localStorage
- Proof: `packages/core/e2e/tests/home.spec.ts`, `packages/core/e2e/tests/command-menu.spec.ts`

## Interface language

Shows the app in English, Japanese, Simplified Chinese or Traditional Chinese.

- Reach: the language items in the command menu. The `locale` config field only sets the first language and is deprecated.
- Start: `packages/core/src/app/lib/locale-store.ts`
- Code: `packages/core/src/locale/types.ts` (every string key), `packages/core/src/locale/en.ts`, `packages/core/src/locale/ja.ts`, `packages/core/src/locale/zh-cn.ts`, `packages/core/src/locale/zh-tw.ts`, `packages/core/src/locale/format.ts` (placeholders and plurals), `packages/core/src/app/lib/use-locale.ts` (hook)
- Data: localStorage
- Proof: none
- Docs: `docs/reference/config.mdx`
- Status: partial. The document page is English only.

## Themes gallery

Shows each theme's description, palette and demo pages, and the documents that use it.

- Reach: Themes in the sidebar, `/themes` and `/themes/<theme id>`
- Start: `packages/core/src/app/routes/themes.tsx`
- Code: `packages/core/src/app/components/themes/themes-gallery.tsx` (cards), `packages/core/src/app/components/themes/theme-detail.tsx` (one theme), `packages/core/src/app/lib/themes.ts` (theme list), `packages/core/src/vite/themes-plugin.ts` (reads theme files)
- Data: one markdown file per theme in the workspace's themes folder, with an optional demo component beside it
- Proof: `packages/core/e2e/tests/themes.spec.ts`
- Docs: `docs/authoring/themes.mdx`

## Start from a template

Creates a new document from a ready-made invoice, report, form or other template.

- Reach: Templates in the sidebar, `/templates`, dev server only
- Start: `packages/core/src/app/components/templates/templates-gallery.tsx`
- Code: `packages/core/templates` (the templates and their license notice), `packages/core/src/vite/templates-plugin.ts` (lists them), `packages/core/src/vite/routes/templates.ts` (copies one into the workspace), `packages/core/src/app/lib/templates.ts` (client), `packages/core/src/app/routes/templates.tsx` (page)
- Proof: `packages/core/src/vite/routes/templates.test.ts`

## Asset library

Uploads, previews, renames, deletes and sorts the images and fonts shared by all documents, and marks the unused ones.

- Reach: Assets in the sidebar, `/assets`, dev server only. The endpoints also serve each document's own assets folder, but no screen opens that view.
- Start: `packages/core/src/app/components/asset-view.tsx`
- Code: `packages/core/src/app/routes/assets.tsx` (page), `packages/core/src/app/lib/assets.ts` (client calls), `packages/core/src/app/lib/asset-filter.ts` (search and sort), `packages/core/src/vite/routes/assets.ts` (endpoints), `packages/core/src/files/assets.ts` (names, types and size limit), `packages/core/src/editing/revert-asset.ts` (cleans up documents when a used file is deleted), `packages/core/src/vite/routes/watchers.ts` (live refresh)
- Data: the workspace's assets folder
- Proof: `packages/core/e2e/tests/assets.spec.ts`, `packages/core/src/files/assets.test.ts`, `packages/core/src/app/lib/asset-filter.test.ts`, `packages/core/src/editing/revert-asset.test.ts`
- Docs: `docs/authoring/fonts-and-images.mdx`
- Status: partial. Deleting an asset that a document uses breaks the document.

## Find a brand logo

Searches the public svgl logo library and saves a logo as an asset.

- Reach: the logo search button on the Assets page
- Start: `packages/core/src/vite/routes/svgl.ts`
- Code: `packages/core/src/app/components/asset-view.tsx` (`LogoSearchDialog`), `packages/core/src/app/lib/assets.ts` (`searchSvgl`)
- Proof: none

## Add a Google font

Searches Google Fonts and saves a font file as an asset, so the PDF engine can embed it.

- Reach: the font search button on the Assets page
- Start: `packages/core/src/vite/routes/gfonts.ts`
- Code: `packages/core/src/app/components/asset-view.tsx` (`FontSearchDialog`), `packages/core/src/app/lib/assets.ts` (`searchGoogleFonts`)
- Proof: `packages/core/src/vite/routes/gfonts.test.ts`
- Docs: `docs/authoring/fonts-and-images.mdx`

## Inspect an element

Outlines each element on the PDF page and shows the source line behind the one you click.

- Reach: the Inspect button or the `i` key on a document page, or `?edit=1` in the address
- Start: `packages/core/src/app/lib/pdf/inspect-overlay.tsx`
- Code: `packages/core/src/app/routes/doc.tsx` (selection card), `packages/core/src/app/lib/pdf/hit-map.ts` (boxes from PDF annotations), `packages/core/src/app/lib/pdf/loc-url.ts` (reads the tag from a link), `packages/core/src/vite/loc-tags-plugin.ts` (adds tags to the source), `packages/core/src/shared/takumi-doc.ts` (turns tags into links)
- Proof: `packages/core/e2e/tests/inspector.spec.ts`, `packages/core/src/vite/loc-tags-plugin.test.ts`, `packages/core/e2e/tests/build.spec.ts`
- Docs: `docs/inspector.mdx`
- Status: partial. The location is wrong for elements that come from a component file.

## Edit text on the page

Changes the words and inline formatting of the selected element and writes them into the source.

- Reach: select an element in inspect mode and type in the card. Needs the dev server or a host that supports editing; otherwise the field is hidden.
- Start: `packages/core/src/app/components/inspector/rich-content-field.tsx`
- Code: `packages/core/src/app/components/editor` (vendored Tiptap editor, icons in `packages/core/src/app/components/editor/icons.tsx`), `packages/core/src/app/lib/inspector/rich-text.ts` (editor marks to source styles), `packages/core/src/vite/routes/edit.ts` (`/__edit` endpoints), `packages/core/src/editing/edit-ops.ts` (finds and rewrites the element), `packages/core/src/editing/batch-edit.ts` (several edits in one write), `packages/core/src/editing/babel-walk.ts` (tree walking)
- Data: the document's source file
- Proof: `packages/core/src/editing/edit-ops.test.ts`, `packages/core/src/app/lib/inspector/rich-text.test.ts`, `packages/core/e2e/tests/inspector.spec.ts`
- Docs: `docs/inspector.mdx`

## Leave a note for the agent

Saves a comment on the selected element inside the source, for an agent to apply later.

- Reach: the note field and Comment button in the selection card, then the `apply-comments` skill
- Start: `packages/core/src/editing/comments.ts`
- Code: `packages/core/src/app/routes/doc.tsx` (`submitComment`), `packages/core/src/vite/routes/comments.ts` (`/__comments` endpoints), `packages/core/skills/apply-comments/SKILL.md` (how the agent applies and removes notes)
- Data: `@pdf-comment` markers in the document's source file
- Proof: `packages/core/src/editing/comments.test.ts`, `packages/core/e2e/tests/inspector.spec.ts`, `packages/core/e2e/tests/dev-api.spec.ts`
- Docs: `docs/inspector.mdx`

## Tell the agent what is open

Writes the open document and selected element to a file, so an agent knows what "this" means.

- Reach: automatic while the dev server runs. Agents read it through the `current-doc` skill.
- Start: `packages/core/src/vite/current-plugin.ts`
- Code: `packages/core/src/app/routes/doc.tsx` (sends the state), `packages/core/skills/current-doc/SKILL.md` (how agents read it)
- Data: `node_modules/.open-pdf/current.json` in the workspace
- Proof: none
- Docs: `docs/for-agents.mdx`
- Status: partial. The page number is always 1.

## Edit a published site

Lets a reader edit text on a built site that a host serves, without a dev server, and shows publishing progress.

- Reach: inspect mode on a site built with the host's editor setting on
- Start: `packages/core/src/app/lib/inspector/worker-editor.ts`
- Code: `packages/core/src/vite/worker-editor-config.ts` (build setting), `packages/core/src/app/lib/hosted-editor.ts` (reads it), `packages/core/src/editing/edit-ops.ts` (edit code, run in the browser)
- Data: source files behind the host's `/__host/files` endpoint, guarded by a revision
- Proof: `packages/core/src/app/lib/inspector/worker-editor.test.ts`, `packages/core/src/vite/worker-editor-config.test.ts`
- Status: behind a flag. Off unless a host sets it at build time.

## Switch a published site to the live editor

Reloads a built site with `?edit=1`, so a host can send the reader to a running dev server.

- Reach: the Inspect button on a site built with the host setting on
- Start: `packages/core/src/app/lib/hosted-editor.ts`
- Code: `packages/core/src/app/routes/doc.tsx` (calls `switchHostedEditor`)
- Proof: `packages/core/src/app/lib/hosted-editor.test.ts`
- Status: behind a flag. Off unless a host sets it at build time.

## Old inspector panel

A side panel for style, image and crop edits with a save bar and undo, from before the current selection card.

- Reach: none, no screen mounts it
- Start: `packages/core/src/app/components/inspector/inspector-provider.tsx`
- Code: `packages/core/src/app/components/inspector/inspector-panel.tsx` (panel), `packages/core/src/app/components/inspector/inspect-overlay.tsx` (old overlay), `packages/core/src/app/components/panel` (panel parts and save card), `packages/core/src/app/components/history-provider.tsx` (undo), `packages/core/src/app/components/command/doc-command-menu.tsx` (old document commands), `packages/core/src/app/lib/inspector/fiber.ts` (element to source), `packages/core/src/app/lib/inspector/use-editor.ts` (hook, only its types are still used)
- Proof: `packages/core/src/app/lib/inspector/fiber.test.ts` covers the element lookup only
- Status: retired, code remains

## Style panel and design tokens

A panel that edited a document's exported `design` object: palette, fonts, type scale and radius.

- Reach: none for the panel. `/__design` still answers on the dev server, and the token helpers are still public exports, but the PDF renderer never reads `design`.
- Start: `packages/core/src/vite/design-plugin.ts`
- Code: `packages/core/src/app/components/style-panel/style-panel.tsx` (panel), `packages/core/src/app/components/style-panel/design-provider.tsx` (draft state), `packages/core/src/app/lib/design.ts` (token type and defaults), `packages/core/src/app/lib/design-presets.ts` (presets)
- Proof: `packages/core/src/vite/design-plugin.test.ts`, `packages/core/e2e/tests/dev-api.spec.ts`
- Status: retired, code remains

## Speaker notes and page reordering

Endpoints that wrote notes per page and moved, copied or removed pages when a document was a list of page components.

- Reach: none in the app. The endpoints still answer on the dev server, and the page ones reject a document that is a single component.
- Start: `packages/core/src/vite/notes-plugin.ts`
- Code: `packages/core/src/app/lib/inspector/use-notes.ts` (unused hook), `packages/core/src/vite/recent-writes.ts` (stops a reload after a notes save), `packages/core/src/vite/routes/docs.ts` (page endpoints), `packages/core/src/editing/doc-ops.ts` (page array edits)
- Proof: `packages/core/src/vite/notes-plugin.test.ts`, `packages/core/src/editing/doc-ops.test.ts`, `packages/core/e2e/tests/dev-api.spec.ts`
- Status: retired, code remains
