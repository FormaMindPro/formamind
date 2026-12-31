# Changelog

Newest first. The version is `template.json` (`forma-template@1`); no dates (clean zone).

## 0.1.0

- Migrated template to `forma-template@1` manifest (`template.json` with `treeDigest`, `requiredConsents: ["mcp", "scripts"]`, root `ROUTE.md`, `config/SITE.md`, `mcp.json`, and `extensions/` layout for multi-engine sync).
- `po_shift_check.py`, `tokenator_translator.py`: removed hardcoded endpoint fallback so `TOKENATOR_ENDP` is read strictly from `.env`.

## 0.0.4

- `po_shift_check.py`, `tokenator_translator.py`: the chosen output directory is resolved and `..` is rejected before the report or the spend file is written.

## 0.0.3

build-core-html-payload: the Cyrillic letter class via the Unicode script property (key-language).

## 0.0.2

- `Run` profiles: `run-theme-local`, `run-css-audit`.
- Scripts: `audit-css-literals.cjs` (CSS literal inventory for `run-css-audit`).

## 0.0.1

First release.

- Skills: `novamira-wp-deploy`, `novamira-wp-elementor`, `forma-wordpress-novamira` (installer).
- Scripts: site CLI wrapper and PHP upload, `.po` translation pipeline, block translation scripts, `shot-page`, `tokenize-spacing`, `copy-file-verified`.
- `Run` profiles: `run-site-upload`, `run-schema-markup`, `run-image-audit`, `run-pillow-translate`, `run-html-audit`, `run-html-mockup`.
- Project config: `ROUTE.md`, `SITE.md` stubs.
- `mcp.json` (connector manifest).
