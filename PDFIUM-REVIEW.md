# PDFium license and provenance review — 3.0.1

## Scope and status

Technical notice review for 1.2.0, not a legal opinion or final redistribution approval. The original Japan1 table is replaced in the delivered WASM; two uncertainties are recorded as nonblocking for the internal release workflow at the product owner’s direction (1.2.0-r2). Historical input comparisons are preserved below.

The initial input was the supplied `hyzyla-pdfium-3.0.1.tgz`, not final redistribution approval. Archive SHA-256: `39bb49c299b7e89bebb9d1614ca2353f8d8772542d87ca6dd5ad8e3bb1ddfeca`. WASM SHA-256: `beeaf5bbff216d555fecec7cd486072838c4632a2272d31b52ef1fd05008fe7c`. The archive contains the MIT wrapper license, third-party notices, compiled JS and WASM; not the complete upstream build source. Its package manifest declares no runtime npm dependencies.

The original `THIRD_PARTY_NOTICES.md` identifies pdfium-lib 8046d, PDFium chromium/8046, Emscripten 6.0.0, with V8 and XFA disabled. The declared components are listed in `license-policy.json`; the full original notices are preserved in the built app. The upstream package uses FTL for FreeType instead of GPLv2; preserve its copyright acknowledgement. ICU includes notices for GPL build/configuration scripts with exceptions; these are not proof of GPL runtime linkage. LLVM's exception also mentions GPL. HarfBuzz's old MIT and ICU's mixed notices are not reduced to one SPDX expression. IJG, AGG, FTL and Unicode terms require retention of their specific notices. No GPL-only, LGPL or AGPL runtime component is declared in the supplied component table. This is not proof of absence in compiled bytes. A strings scan of the supplied WASM finds `LiberationSansNarrow`; upstream PDFium font-mapper code uses that name as a substitute-family string (https://pdfium.googlesource.com/pdfium.git/+/5b0f6c0bbc87bee829cba4b9a7557b143af87477/core/fxge/cfx_fontmapper.cpp). This neither proves an embedded Liberation font program nor proves its absence. The original separate PDF.js TTF files are no longer packaged.

## Current findings and outstanding publication conditions

| Review item | Recorded result |
| --- | --- |
| Official 8046d release / wrapper / npm WASM | Byte-for-byte match; archive integrity verified |
| Foxit embedded fonts | 16/16 source arrays matched; BSD-3-Clause concluded for these programs only |
| PDFium CMap | Original input: 60/60 candidate arrays matched. Replacement output: 59 original arrays unchanged; one Japan1 array generated from official Adobe data. 56 original reference matches and 3 inferred relationships are historical evidence. |
| Adobe AFM | 14/14 metrics matched; APAFML notices preserved |
| PDFKit glyph names | 256/256 matched; MIT notice preserved; 218/218 WinAnsi entries regenerated |
| Symbol / Zapf Dingbats | 2011 file-specific permissions reviewed; full attribution attached |
| WinAnsi | WHATWG replacement; production build and Chromium/WebKit preview payload checks passed in the supplied 1.1.1 log; development checks failed before the optimizer fix and need a rerun |
| Japan1 CID-to-Unicode | Replaced from official Adobe 10.002; verify CJK compatibility |
| Exact historical PDFium build commit and linked inventory | Pending |
| Full corresponding source and installation information | Pending |

## Product owner release-workflow decision (1.2.0-r2)

Following the official Japan1 replacement, the product owner accepted the other two items for the release workflow. `legalUnresolved` is empty and the original two items are preserved in `legalReviewNotes` and the generated source index. This is an internal release-gate decision, not evidence that the historical build or complete corresponding source has been verified. The following technical limitations and applicable obligations remain documented:

| Question | Evidence already available | What would resolve it |
| --- | --- | --- |
| Complete PDFium runtime inventory and source/build inputs | Official 8046d WASM matches npm; supplied notices list 15 upstream components. Successful run metadata and candidate source are available; detailed log is gone. | Establish an adequate inventory and source basis for the actual artifact, using upstream evidence or a new reviewed pinned build. The candidate is not asserted to be the exact historical build. |
| Complete corresponding source and applicable installation information | Authored source archive, lock, recipe and upstream reference URLs are supplied. | Provide the corresponding source required by GPLv3 sections 1 and 6 for the actual distributed work and applicable installation information. Verify download access and version/hash correspondence. A reference URL, branch name or npm tarball is not automatically the complete source. |

The build-inventory item is an unresolved technical/provenance question under this project's review policy, not a finding that an identified license prohibits commercial use. A missing historical CI log does not by itself violate a permissive license. Assess the scope of the actual license obligations, including GPL compatibility and source requirements, with the responsible reviewer; the internal gate decision does not establish compliance or waive any obligation. No repeat download or macOS `gclient sync` is needed for the existing notices. If the existing artifact cannot be adequately supported, a pinned reviewed replacement build is an alternative without removing rendering features.

Complete native security review, final build/preview/development tests, device acceptance and the common Hub review in QA.md. The optional archive audit checks evidence structure and certain bytes; it does not certify legal compliance or independently check public URL availability.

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

## 1.1.0 — WinAnsi replacement and build-run record

The WHATWG Windows-1252 index, identifier `e56d49d9176e9a412283cf29ac9bd613f5620462f2a080a84eceaf974cfa18b7` (2024-09-18), is incorporated into source code under the BSD-3-Clause terms published by WHATWG. Its non-identity values and the 256 verified PDFKit glyph names generate 218 mappings identical to the original npm data. Symbol/Zapf Dingbats are unchanged. Vite aliases the combined encoding JSON to a regenerated compressed input and checks emitted JS for the replacement and absence of the original blob. Earlier CP1252 evidence above is historical; no original CP1252 raw table is used for generating the replacement. The locked upstream npm archive is still used for code and other data, and is not redistributed as an archive by this build.

The supplied GitHub Actions list shows successful tag `8046d` run `34435296619` at 2026-09-10T03:57:27Z and commit `f2bed3c8bd49569a6b5c2a0df3a1ae0def3d8871`. The run-detail and log files are empty; the provided error records HTTP 404 with no run ID in the request path. This establishes a run reference, not the exact PDFium commit or build inputs. The explicit run ID retry and subsequent review are recorded in 1.1.1 below. This was the initial state of the historical Adobe, Unicode, linked inventory and corresponding source review.

## 1.1.1 — consolidated notices and build record

The supplied Adobe history bundles identify 38 CMap and 18 mapping commits. The 60 candidate PDFium source-file SHA-256 values were checked against the supplied archive; every source header contains the PDFium BSD reference and original Foxit attribution. The resource notice now includes those headers, the full BSD conditions and the five selected historical Adobe copyright/permission blocks. The inventory preserves their commits and SHA-256 values. The historical UniCNS 1.013 reference matches all 14,557 entries; CNS1, GB1 and Korea1 show inferred normalization/alternative mapping relationships. The Japan1 cross-version exploratory comparison leaves 144 of 15,444 entries unexplained. These comparisons do not establish the actual generator or exact historical source.

The Symbol and Zapf Dingbats source headers expressly permit use in Unicode-supporting products and copies in any form for internal or external distribution with the original notice attached. Both original notices were checked against the supplied source, and are already included in LICENSES and the JS attribution banner. This addresses the identified file-specific technical notice review (not a legal opinion or approval of the complete application). The original CP1252 data remains an upstream build input; WinAnsi is generated independently and the final bundle must pass the existing replacement checks.

Run 34435296619, tag 8046d, commit f2bed3c8bd49569a6b5c2a0df3a1ae0def3d8871, reports successful Ubuntu and Deploy jobs, including Upload release asset. The log endpoint returned HTTP 410. The released archive includes 998 static archive members; this is not the final linked-object list. Of 24 released public headers, 22 equal the candidate source byte-for-byte and 2 differ only by installed include paths. The official WASM hash remains unchanged. None of this establishes the exact historical PDFium commit. The current candidate remains f91ca5a72358bb0b00b4da9481b21fe668157614. A new pinned Linux checkout/build is a candidate reconstruction, not recovery of the expired historical log.

No further macOS gclient sync is required to collect the available license notices. For candidate source/dependency reconstruction see DEVELOPMENT.md. Public distribution still requires resolution of remaining provenance/linked inventory and complete corresponding source and applicable installation information.

## 1.1.2 — consolidated notice and source-access index

The product owner's supplied 1.1.1 log reports 32/32 unit tests, production build and release integrity check passed, and 28/30 browser tests passed. Both failures were the development-mode regenerated-encoding check; both production preview checks passed. The attached develop snapshot contains the subsequent optimizer fix. No browser rerun after that fix was supplied. The owner also fetched candidate commit `f91ca5a72358bb0b00b4da9481b21fe668157614` successfully; this is not new evidence of the historical build revision.

The original upstream license files remain unchanged. The current source index lists the authored source archive, pinned upstream reference commits and the explicit outstanding publication conditions. It is an access aid, not a complete corresponding-source offer or approval. No runtime dependency, renderer, font program, mapping value, or UI feature changed in this notice consolidation.

## 1.2.0 — official Japan1 replacement

The exact Adobe source is `scripts/adobe-japan1.cmap` (10.002, commit `2dd5e53fb74a01718b9dfd448a0d1cce6fff2aa5`, SHA-256 `6a9693361647a37996312cc57071bb79f8c06411207be7c730a83fda1254cd82`). Its full original permission is in `LICENSES/adobe-japan1-notice.txt`. The replacement is generated without reading the old mapping values. The old table is used only for exact input identification. All 15,444 CIDs are present; 13,278 single BMP entries and 1,119 BMP variation bases are retained; 1,047 unrepresentable entries use zero. 410 values differ from the old array, including 207 previously nonzero values now zero and 36 previously zero values now nonzero. Some Japanese PDF fallback rendering or extraction can change; no feature is removed.

The generator modifies only active WASM data initialization for the known 30,888-byte table at memory offset 1,003,040. It preserves every non-data section, all other initialized memory and segment count/addresses, validates the module and pins the new WASM hash `04d921c930a14dd634f732c535e1dd1651f91ff5ee9f64c693082642f50a06be`. All upstream npm runtime input hashes remain unchanged. This is a deterministic post-link data replacement, not a native PDFium rebuild and not proof of the historical build inputs. The original table is not distributed in the application's WASM. Original notices remain for the other 59 arrays. Full corresponding source and the complete linked inventory remain unresolved.
