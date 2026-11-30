# Graph Report - Menu V 1.0  (2026-11-29)

## Corpus Check
- 61 files · ~39,923 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 6 file(s) not represented in the graph (top: (none) 3, .graphify-bak 1, .example 1)

## Summary
- 583 nodes · 1453 edges · 19 communities (17 shown, 2 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 9 edges (avg confidence: 0.92)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `c683311f`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- App.tsx
- canvas.ts
- auth.ts
- text.ts
- store.ts
- photos.ts
- Tesfood (Next.js + Google Sheets + Gemini)
- package.json
- site.ts
- test
- compilerOptions
- useDraftSync.ts
- token.ts
- icons.ts
- Catatan keputusan (ADR)
- [Belum dirilis] V2.0 — cabang `feature/menu-v2-development`
- Pengujian
- next.config.mjs
- CLAUDE.md

## God Nodes (most connected - your core abstractions)
1. `App()` - 29 edges
2. `norm()` - 29 edges
3. `toTitle()` - 24 edges
4. `PosterSection()` - 23 edges
5. `guard()` - 23 edges
6. `react` - 21 edges
7. `Tesfood (Next.js + Google Sheets + Gemini)` - 17 edges
8. `useFoods()` - 16 edges
9. `compilerOptions` - 16 edges
10. `clean()` - 15 edges

## Surprising Connections (you probably didn't know these)
- `Pengaman koreksi nama` --references--> `typoOnly()`  [INFERRED]
  README.md → src/lib/text.ts
- `1. Foto kolase Test Food bisa digeser, diputar, dan diperbesar` --references--> `drawAdj()`  [INFERRED]
  README.md → src/lib/canvas.ts
- `1. Foto kolase Test Food bisa digeser, diputar, dan diperbesar` --references--> `tfCells()`  [INFERRED]
  README.md → src/lib/canvas.ts
- `Menyiapkan Google` --references--> `thinkingFor()`  [INFERRED]
  README.md → src/lib/gemini.ts
- `2. Site "Lainnya": tulisan site dan logo di poster, kolase, dan video` --references--> `brandBreakfast()`  [INFERRED]
  README.md → src/lib/canvas.ts

## Import Cycles
- None detected.

## Communities (19 total, 2 thin omitted)

### Community 0 - "App.tsx"
Cohesion: 0.06
Nodes (82): App(), TABS, ComboInput(), Ask, Confirm(), Food, useFoods(), IconPicker() (+74 more)

### Community 1 - "canvas.ts"
Cohesion: 0.08
Nodes (63): 2. Site "Lainnya": tulisan site dan logo di poster, kolase, dan video, react, CardCanvas(), CardsSection(), slug(), FotoSection(), PhotoEdit(), Props (+55 more)

### Community 2 - "auth.ts"
Cohesion: 0.06
Nodes (48): ffmpeg-static@^5.2.0, ffmpeg-static, next, GET(), POST(), fail(), GET(), PUT() (+40 more)

### Community 3 - "text.ts"
Cohesion: 0.08
Nodes (48): maxDuration, POST(), maxDuration, POST(), Page(), C, Ctx, Dlg (+40 more)

### Community 4 - "store.ts"
Cohesion: 0.10
Nodes (43): api(), appendRow(), client(), deleteRow(), DRAFT_TAB(), ensureHeader(), ensureKvTab(), HEADER (+35 more)

### Community 5 - "photos.ts"
Cohesion: 0.11
Nodes (38): Item, mb(), PhotoLibSection(), clearTemp(), idbClear(), idbDel(), idbGet(), idbKeys() (+30 more)

### Community 6 - "Tesfood (Next.js + Google Sheets + Gemini)"
Cohesion: 0.05
Nodes (38): 1. Foto kolase Test Food bisa digeser, diputar, dan diperbesar, 1. Sinkronisasi per site, bisa dimatikan, 2. Supper sampai 23.59, hari berganti pukul 00.00, 3. Format Test Food baru (bawaan) + format lama tetap ada, 3. Halaman "Simpanan foto menu" (tab Riwayat), 4. Tampilan HP dan kemudahan pakai, 5. Ikon makanan, 6. Simpanan foto per nama menu (baru) (+30 more)

### Community 7 - "package.json"
Cohesion: 0.09
Nodes (29): dependencies, @dnd-kit/core@^6.3.1, @dnd-kit/sortable@^10.0.0, @dnd-kit/utilities@^3.2.2, google-auth-library@^11.3.0, next@16.4.0, react@19.3.0, react-dom@19.3.0 (+21 more)

### Community 8 - "site.ts"
Cohesion: 0.12
Nodes (15): customId(), DEFAULT_SITE_ID, Env, findSite(), fnv(), parseJson(), Site, SiteConfig (+7 more)

### Community 9 - "test"
Cohesion: 0.10
Nodes (19): MOCK_BACKEND, NEXT_TELEMETRY_DISABLED, jobs, test, name, on, pull_request, push (+11 more)

### Community 10 - "compilerOptions"
Cohesion: 0.11
Nodes (18): compilerOptions, allowJs, esModuleInterop, incremental, isolatedModules, jsx, lib, module (+10 more)

### Community 11 - "useDraftSync.ts"
Cohesion: 0.19
Nodes (15): deviceName(), Obj, Opts, parse(), Remote, SyncMeta, SyncStatus, useDraftSync() (+7 more)

### Community 12 - "token.ts"
Cohesion: 0.23
Nodes (11): AuthConfigError, authSecret(), COOKIE, Env, hmac(), keyVersion(), makeToken(), readToken() (+3 more)

### Community 13 - "icons.ts"
Cohesion: 0.17
Nodes (11): BAHAN, DISH, Entry, ICON_CHOICES, ICON_GROUPS, Key, KEYS, LEMAH (+3 more)

### Community 14 - "Catatan keputusan (ADR)"
Cohesion: 0.20
Nodes (9): ADR-001 — PIN per site (D1), ADR-002 — Katalog makanan tetap bersama (D2, sementara), ADR-003 — Template gambar bersih dari desainer (D3), ADR-004 — Keterangan nilai Test Food per baris (D5), ADR-005 — Satu tab draf per site, BCP tetap di tab lama, ADR-006 — Runner uji bawaan Node, tanpa paket baru, ADR-007 — Batas PIN hanya menghitung percobaan gagal, ADR-008 — Token V1 hanya berlaku selama PIN BCP belum diganti (+1 more)

### Community 15 - "[Belum dirilis] V2.0 — cabang `feature/menu-v2-development`"
Cohesion: 0.33
Nodes (5): [Belum dirilis] V2.0 — cabang `feature/menu-v2-development`, Changelog, Diketahui belum beres, Tahap 0 — Fondasi (6 November 2026), Tahap 1 — Identitas site dan akses (6 November 2026)

### Community 16 - "Pengujian"
Cohesion: 0.40
Nodes (4): Hasil terakhir (6 November 2026, sandbox Linux, Node 22.23, ffmpeg 6.1), Isi uji, Menjalankan, Pengujian

## Knowledge Gaps
- **2 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `next` connect `auth.ts` to `text.ts`, `token.ts`, `package.json`?**
  _High betweenness centrality (0.079) - this node is a cross-community bridge._
- **Should `App.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.06431663574520717 - nodes in this community are weakly interconnected._
- **Why does `norm()` connect `text.ts` to `App.tsx`, `auth.ts`, `store.ts`?**
  _High betweenness centrality (0.067) - this node is a cross-community bridge._
- **Should `canvas.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.07743271221532091 - nodes in this community are weakly interconnected._
- **Should `auth.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.061381074168797956 - nodes in this community are weakly interconnected._
- **Should `text.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.07922077922077922 - nodes in this community are weakly interconnected._
- **Should `store.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.10202020202020202 - nodes in this community are weakly interconnected._