# Content packs

Data, not code. Halls, collections, entries, and the seasonal lookup tables live here so that adding
a specimen never means shipping a new build.

- `halls/` — one JSON per hall; `collections` reference the hall id.
- `ambient/` — solar-term and lunar-festival tables (ADR-0003). Adding a festival changes data only.
- Images are produced by `scripts/content/` and referenced by content hash, never by path.

The Nature Hall (first hall) and its initial 20-entry series are open questions in `docs/design.md`
§13; nothing here is authoritative yet.
