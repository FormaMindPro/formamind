---
name: excalidraw-diagrams
description: "Excalidraw diagrams: Excalifont, the two ways to draw (a local .excalidraw JSON file or the cloud connector), manual text wrapping in a generated file, palette, typical mistakes."
---

# excalidraw-diagrams - drawing rules for Excalidraw

## Font - always Excalifont

`fontFamily: 5` (Excalifont) is Excalidraw's current font since 2024, preset as the default in the app itself. **Never `fontFamily: 1`** (Virgil) - the old font displaced by Excalifont, yet many examples on the web and older generators still use `1` out of inertia.

The full `FONT_FAMILY` table (`packages/common/src/constants.ts` in `excalidraw/excalidraw`):

| Value | Name | Purpose |
|---|---|---|
| 1 | Virgil | old handwriting (do not use) |
| 2 | Helvetica | normal (deprecated slot) |
| 3 | Cascadia | code (deprecated slot) |
| 5 | **Excalifont** | **handwriting, the default - use it** |
| 6 | Nunito | normal text |
| 8 | Comic Shanns | code |

On every text element (`type: "text"`) and in the `label` of a shape's caption - the field `fontFamily: 5`, unless a different font is explicitly needed (code is 8, normal text is 6).

## Two ways to draw - which one when

| Way | When | Notes |
|---|---|---|
| **A local `.excalidraw` JSON file** (a Node script generates the whole file) | A large structural diagram kept in the repository and refined over time | No live engine - text wrapping and block height are computed by hand (see below); in exchange, one pass, no round-trips; opens in the user's local app |
| **The `claude.ai Excalidraw` cloud connector** (`create_view`, `export_to_excalidraw`) | A diagram to show right in the chat, or a shareable excalidraw.com link is needed | `create_view` - draws with animation, requires `cameraUpdate` as the first element (4:3, see the `read_me` hint); `export_to_excalidraw` - uploads ready JSON, returns `https://excalidraw.com/#json=...`. **`read_me` is called once per conversation** - a second call shows nothing new |

Both ways accept the same element schema (`rectangle`/`ellipse`/`diamond`/`arrow`/`text`), but `create_view` additionally understands the shortened `label` syntax on a shape (a caption without a separate text element) - for hand-generated JSON `label` does not fit; there you need a separate `text` element or `boundElements`/`containerId`.

## Local generation - mandatory manual text wrapping

Excalidraw does not recompute a container's height itself when the JSON is written programmatically (unlike a `label` caption in `create_view`, which the engine auto-centers). Before writing:

1. estimate the character width as `fontSize * 0.5-0.56`;
2. count how many lines the text takes at the block width minus padding (~16px per side);
3. wrap the text by hand (`\n` inside `text`), do not rely on `width` - it only affects wrapping for `type: "text"` without ready `\n`, and even then not always predictably;
4. block height - from the accumulated height of all lines plus padding, not "by eye".

Write the generator anew for each diagram after this pattern, next to the diagram it produces (a session scratchpad, a `scripts/` folder): a previous one rarely survives, and hunting for it costs more than rewriting it.

## Palette

Two sources, in this order:

1. **The project's own palette**, when the project has settled one - `project/reference/excalidraw-palette.md` (an optional source: the colors of the parts, the background, the live diagram of the structure). The file may be absent - then the project has settled no palette yet, and the server's below stands.
2. **The server's `read_me` palette** (the `Color Palette` / `Excalidraw Fills` / `Background Zones` sections) - for diagrams not about the project's own structure (`create_view`, one-off explanatory sketches); it is tuned for a white background and readability in chat.

A project palette usually fixes the background too (`appState.viewBackgroundColor`); follow it there as well, rather than the default white.

## An expensive mistake - never re-read a large generated file in full

An `.excalidraw` file is one long JSON without line breaks. The `Read` tool cannot read a single-line file page by page (it hits the ~25000-token preview limit and truncates). If a **point** fix is needed (say, one field's value everywhere) - edit via `sed`/`grep -o … | wc -l` for verification, not via `Read` + rewriting. If the **whole** file text is needed (say, for `export_to_excalidraw`) - that is unavoidably expensive (tens of thousands of tokens for a large diagram); do it deliberately and on request, not "just in case" after every edit.
