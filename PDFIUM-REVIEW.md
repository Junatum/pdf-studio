# PDFium license and provenance review — 3.0.1

## Scope and status

Preliminary review of the supplied `hyzyla-pdfium-3.0.1.tgz`, not final redistribution approval. Archive SHA-256: `39bb49c299b7e89bebb9d1614ca2353f8d8772542d87ca6dd5ad8e3bb1ddfeca`. WASM SHA-256: `beeaf5bbff216d555fecec7cd486072838c4632a2272d31b52ef1fd05008fe7c`. The archive contains the MIT wrapper license, third-party notices, compiled JS and WASM; not the complete upstream build source. Its package manifest declares no runtime npm dependencies.

The original `THIRD_PARTY_NOTICES.md` identifies pdfium-lib 8046d, PDFium chromium/8046, Emscripten 6.0.0, with V8 and XFA disabled. The declared components are listed in `license-policy.json`; the full original notices are preserved in the built app. The upstream package uses FTL for FreeType instead of GPLv2; preserve its copyright acknowledgement. ICU includes notices for GPL build/configuration scripts with exceptions; these are not proof of GPL runtime linkage. LLVM's exception also mentions GPL. HarfBuzz's old MIT and ICU's mixed notices are not reduced to one SPDX expression. IJG, AGG, FTL and Unicode terms require retention of their specific notices. No GPL-only, LGPL or AGPL runtime component is declared in the supplied component table. This is not proof of absence in compiled bytes. A strings scan of the supplied WASM finds `LiberationSansNarrow`; upstream PDFium font-mapper code uses that name as a substitute-family string (https://pdfium.googlesource.com/pdfium.git/+/5b0f6c0bbc87bee829cba4b9a7557b143af87477/core/fxge/cfx_fontmapper.cpp). This neither proves an embedded Liberation font program nor proves its absence. The original separate PDF.js TTF files are no longer packaged.

## Current findings and outstanding publication conditions

| Review item | Recorded result |
| --- | --- |
| Official 8046d release / wrapper / npm WASM | Byte-for-byte match; archive integrity verified |
| Foxit embedded fonts | 16/16 source arrays matched; BSD-3-Clause concluded for these programs only |
| PDFium CMap | 60/60 candidate source arrays matched; 55/60 direct current Adobe reference matches |
| Adobe AFM | 14/14 metrics matched; APAFML notices preserved |
| PDFKit glyph names | 256/256 matched; MIT notice preserved; 218/218 WinAnsi entries regenerated |
| Derived Unicode and CP1252 rights | Pending final redistribution review |
| Historical Adobe CMap origins | Pending |
| Exact historical PDFium build commit and linked inventory | Pending |
| Full corresponding source and installation information | Pending |

The following conditions remain mandatory for public release:

- Establish the exact historical build inputs, DEPS, flags, glue, toolchain and linked object inventory. The official release match is complete but is not proof of exact source provenance.
- Resolve historical CMap and derived encoding rights (including CP1252), confirm all runtime licenses and notices; review any additional linked components. Do not infer rights from MIT or omit unresolved data disclosures.
- Provide complete GPL corresponding source and applicable installation information; verify durable public download and checksums. The release gate verifies evidence structure and content but does not certify legal compliance or independently check public URL availability.
- Complete native security review, actual package/device acceptance and the publication gate in QA.md. Functional QA and source-data matches do not authorize public distribution.

Upstream references: https://github.com/hyzyla/pdfium ; https://github.com/paulocoutinhox/pdfium-lib/releases/tag/8046d ; https://pdfium.googlesource.com/pdfium/+/refs/heads/chromium/8046 ; https://github.com/emscripten-core/emscripten/tree/6.0.0 .

## Detailed verification record

### Embedded font attribution (1.0.8; initial findings)

The supplied WASM contains 16 identified font programs (14 CFF, 2 Type 1 PFB). The ten FoxitFixed/Serif/Symbol/Dingbats reference files from the attached PDF.js package match byte-for-byte; the four Sans and two MM byte ranges match the published reference array lengths (chromium/6039 font manager) and names. All 16 ranges are contiguous and hash-pinned. The 14 CFF programs were also parsed with FontTools; the two Type 1 PFB programs have the expected start/end markers and font names. Their internal Notice fields are blank or effectively blank (one contains an isolated h); the metadata does not independently establish copyright ownership. Retain the source-level attributions and full licenses. The separate original BSD notice and Foxit attribution are shipped under LICENSES; the SPDX entry declares the reference license but does not conclude exact-source compliance. No original Liberation Sans 1.07.4 file is present byte-for-byte; this does not exclude every transformed font or other data. At this initial stage the candidate chromium/8046 source was not yet available; subsequent array comparison is recorded below. For stable publication, supply the exact source archive and its commit, verify all 16 C++ arrays against the WASM bytes, and complete the existing human review of all font/data rights and build provenance. The reference older revision is not a replacement for the exact source. CMaps, metrics and encodings remain separate review items.

### Source-array verification (1.0.9)

The supplied PDFium archive identifies commit `f91ca5a72358bb0b00b4da9481b21fe668157614` (chromium/8046); pdfium-lib 8046d identifies `f2bed3c8bd49569a6b5c2a0df3a1ae0def3d8871`; the wrapper commit `0e2510d37f36e7df5e1e5fc90408237520e5e188` matches the npm gitHead. The supplied npm archive matches the registry SHA-512 integrity; the wrapper vendor WASM equals its npm WASM byte-for-byte. Every one of the 16 C++ font arrays matches the pinned WASM range and SHA-256. All have the PDFium and Foxit attribution plus BSD-style headers. The supplied root LICENSE contains the BSD conditions and disclaimer used in the font notice. BSD-3-Clause is concluded for these 16 identified programs, not all WASM content. The inventory records the supplied archive, license and source file hashes.

The build scripts sync a branch rather than an immutable PDFium commit. The historical build commit remains pending; the official wasm.zip comparison was completed in the subsequent review below. The source tree's three Noto subset font files are marked Shipped: no, used by tests, and were not found as complete byte sequences in the WASM. This is not an exhaustive scan for transformed fonts. The declared FreeType, HarfBuzz, ICU and zlib revisions match DEPS. CMap and metrics rights, complete build inputs, corresponding source and the existing publication gate remain outstanding.

### Font data verification (1.0.10)

The supplied official 8046d wasm.zip matches the release metadata and the pinned WASM. The six supplied reference archives have matching Git archive commit IDs. All 51 files of standard-fonts 1.0.0 match the pinned runtime inventory and the npm tarball integrity matches the lock. Its npm metadata has no gitHead. The source snapshot reconstructs the 14 AFM glyph widths/names and kerning pairs and all three encoding tables; both AFM mirrors match the normalized AFM texts. The original Adobe MustRead license is APAFML; retain its paragraph unmodified, original copyright notices, and prominent conversion notices in the bundled JS. The converter drops some fields and keeps the last Comment; original notices are restored separately. The source parser also treats the non-empty IsFixedPitch string as true; no rendering change made here.

60 CMap arrays (57 uint16_t arrays and 3 DWordCIDMap arrays) match the candidate PDFium source, reconstructed active WASM memory and the official static archive. 55 of these directly match the supplied current Adobe reference maps on all array entries; 5 differ in some mappings. This is not a proof of exact historical input provenance. Preserve current matching reference copyright and license texts alongside PDFium/Foxit notices; do not mark the historic data review complete. The direct comparison does not resolve inherited maps, all supplementary mappings or historical revisions. See LICENSES/font-data-inventory.json for exact comparisons and SHA-256.

Symbol and Zapf Dingbats use the 2011 Unicode file-specific permission. CP1252 lacks a file-specific license in the supplied source; PDFKit WinAnsi glyph names have since been matched to commit 83f5f7243172a017adcf6a7faa5547c55982c57b and its original MIT license (see the 1.0.11 review below). Do not infer CP1252 rights from general Unicode policies alone. AGL/AGLFN is reference material only. Final review of the derived encodings, historical Adobe source, exact WASM build inputs and full corresponding source remains pending.

The extracted reference header notices normalize line endings and trailing whitespace only; the permission wording is unchanged. The original Adobe MustRead and license files are retained byte-for-byte.

### PDFKit WinAnsi glyph-name source review (1.0.11)

The supplied PDFKit Git archive records commit `83f5f7243172a017adcf6a7faa5547c55982c57b` (SHA-256 `1eadc41341dfcd9de7a272270ee0ec2b12e04cb853a05d19bdab39ee964cc633`). The original `lib/font/afm.js` array and the standard-fonts parser match all 256 names in order. Regenerating WinAnsi from this array and the supplied CP1252 source matches all 218 npm mapping entries. The original MIT license, Copyright (c) 2014 Devon Govett, is shipped verbatim and embedded in the JS attribution banner. This finding covers only the glyph-name list, not the whole PDFKit package or rights to the CP1252 table. The combined WinAnsi component remains NOASSERTION, and the existing release gates are unchanged.

## 1.0.17 — common Apps Builder review

The build no longer requires an external, per-commit release manifest. The previous technical findings and unresolved rights remain unchanged and are recorded in `license-policy.json` for the common Hub review. The optional source archive audit is retained. No runtime bytes or original notices were removed or newly approved.
