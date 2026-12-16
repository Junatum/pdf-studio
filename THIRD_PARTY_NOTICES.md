# PDF Studio — third-party notices

Authored code and icon: Copyright (c) 2026 SmartSafeHub Contributors; GPL-3.0-or-later. External components retain their own terms.

| Component | Version | Declared license |
| --- | --- | --- |
| pdf-lib | 1.17.1 | MIT |
| @pdf-lib/standard-fonts (metrics/encodings) | 1.0.0 | MIT; underlying AFM and encodings have separate terms |
| @pdf-lib/upng | 1.0.1 | MIT |
| pako | 1.0.11 | MIT AND Zlib |
| tslib | 1.14.1 | 0BSD |
| fflate | 0.8.4 | MIT |
| @hyzyla/pdfium | 3.0.1 | MIT wrapper; bundled WASM has separate terms |
| PDFium | chromium/8046, pdfium-lib 8046d | BSD-3-Clause, Apache-2.0 and bundled component terms |
| PDFium embedded Foxit substitute fonts (16 identified programs) | pinned WASM | BSD-3-Clause; all 16 source arrays match supplied chromium/8046 source; full build provenance pending |

## Data and embedded component notices

| Component or data | Applicable or upstream-declared terms | Notice file (relative to LICENSES/) |
| --- | --- | --- |
| PDFium / pdfium-lib | BSD-3-Clause, Apache-2.0 / MIT | `pdfium-third-party.md` |
| FreeType | FTL | `pdfium-third-party.md` |
| HarfBuzz | Old MIT (upstream wording) | `pdfium-third-party.md` |
| ICU | Unicode-3.0 and additional terms | `pdfium-third-party.md` |
| Abseil | Apache-2.0 | `pdfium-third-party.md` |
| libjpeg-turbo | IJG, BSD-3-Clause, Zlib | `pdfium-third-party.md` |
| zlib | Zlib | `pdfium-third-party.md` |
| Little CMS | MIT | `pdfium-third-party.md` |
| OpenJPEG | BSD-2-Clause | `pdfium-third-party.md` |
| Anti-Grain Geometry 2.3 | AGG | `pdfium-third-party.md` |
| fast_float | MIT | `pdfium-third-party.md` |
| Emscripten | MIT or NCSA | `pdfium-third-party.md` |
| musl libc | MIT | `pdfium-third-party.md` |
| LLVM libc++/libc++abi/compiler-rt | Apache-2.0 WITH LLVM-exception | `pdfium-third-party.md` |
| Foxit substitute fonts | BSD-3-Clause | `pdfium-embedded-fonts.txt` |
| Adobe Core 14 AFM metrics | APAFML | `adobe-afm-MustRead.html`, `adobe-afm-copyrights.txt` |
| Adobe CMap / PDFium/Foxit | BSD-style source/reference terms; historical provenance pending | `adobe-cmap-resource-notices.txt` |
| Unicode Symbol / Zapf Dingbats | 2011 file-specific permissions | `encoding-symbol-notice.txt`, `encoding-zapfdingbats-notice.txt` |
| Regenerated WinAnsi | BSD-3-Clause (WHATWG), MIT (PDFKit glyph names) | `encoding-whatwg-notice.txt`, `pdfkit-winansi-license.txt` |

The PDFium component rows reproduce the upstream-declared inventory, not an independently established complete linked-object list. The original full terms and exceptions in the cited documents control. All legal documents are included in the local license index.

**Embedded fonts:** Copyright 2014 The PDFium Authors; original code copyright 2014 Foxit Software Inc. The complete additional BSD notice and per-font inventory are distributed as `LICENSES/pdfium-embedded-fonts.txt` and `LICENSES/pdfium-font-inventory.json`. This is separate from FreeType's renderer license and the underlying CMap/metrics/encoding data review. See the inventory and PDFIUM-REVIEW.md for evidence and limitations.

**Adobe AFM metrics:** the 14 metrics datasets derived by @pdf-lib/standard-fonts are subject to APAFML, not solely MIT. `LICENSES/adobe-afm-MustRead.html` is the unmodified original permission file. Original copyright notices and transformation details are in `LICENSES/adobe-afm-copyrights.txt`. The built JavaScript carries these notices prominently.

**CMap and mapping data:** supplied PDFium source arrays match the original upstream WASM (60 arrays, including three DWord tables); the derived WASM retains the other 59 arrays. The supplied Adobe reference datasets use BSD-3-Clause; see `LICENSES/adobe-cmap-license.txt`, `LICENSES/adobe-mapping-license.txt` and `LICENSES/adobe-cmap-resource-notices.txt`. Original PDFium/Foxit BSD attribution for all 60 candidate arrays and additional historical Adobe permission headers are preserved in the resource notice. 56 arrays have direct reference matches; 3 further arrays have inferred normalization/alternative mapping relationships. The original Japan1 table is not used in the delivered WASM. It is replaced by 15,444 entries generated from Adobe-Japan1-UCS2 10.002 (Copyright 1990-2023 Adobe; BSD-3-Clause; LICENSES/adobe-japan1-notice.txt). Source and generator are in the authored archive. Other historical provenance remains under review.

**Encodings:** Symbol and Zapf Dingbats source-specific Unicode copyright and permission notices (1991–2011) are preserved in `LICENSES/encoding-symbol-notice.txt` and `LICENSES/encoding-zapfdingbats-notice.txt`. WinAnsi is regenerated using the WHATWG Windows-1252 index (2024-09-18), incorporated into source code under BSD-3-Clause, and the verified PDFKit MIT glyph-name list (commit `83f5f7243172a017adcf6a7faa5547c55982c57b`). See `LICENSES/encoding-whatwg-notice.txt` and `LICENSES/pdfkit-winansi-license.txt` for full terms. The build aliases the upstream compressed encoding module to the regenerated payload; original WinAnsi is used only for a semantic equality check, not as generation input. The 218 mappings match; Symbol (194 entries) and Zapf Dingbats (203 entries) retain the original 2011 file-specific permission for Unicode-supporting products and distribution in any form with the notice attached. Their full source notices accompany both the compressed JS and LICENSES. The technical notice review is complete; this is not overall publication approval. The AGL/AGLFN reference source was not identified as a separate runtime component. Final publication approval remains separate.

Portions of this software are copyright © 2026 The FreeType Project (www.freetype.org). All rights reserved. FreeType is used under the FreeType License (FTL).

The full original `@hyzyla/pdfium` LICENSE.md and THIRD_PARTY_NOTICES.md are committed verbatim in `LICENSES/pdfium-wrapper.txt` and `LICENSES/pdfium-third-party.md`. They include the component table, full notices and exceptions, including ICU, FreeType, HarfBuzz, OpenJPEG, libjpeg-turbo, AGG and Emscripten/LLVM. See PDFIUM-REVIEW.md for review status. Preserve original notices and add any missing ones found in upstream review. Do not interpret the npm MIT field as the license of the entire WASM.

Vite, Playwright and Lightning CSS (MPL-2.0) are host tools, not browser runtime packages. uHTTPd (ISC) is a separate OpenWrt dependency. The authored source archive is not the full corresponding source; see source-release.json for known upstream references and remaining source-access status, and DEVELOPMENT.md in the app archive. The two outstanding publication questions are actual PDFium build and linked inventory, and complete corresponding source with applicable installation information. These are not findings of an express commercial-use prohibition. QA builds pending review are not for public distribution.
