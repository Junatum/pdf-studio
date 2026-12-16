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

**Embedded fonts:** Copyright 2014 The PDFium Authors; original code copyright 2014 Foxit Software Inc. The complete additional BSD notice and per-font inventory are distributed as `LICENSES/pdfium-embedded-fonts.txt` and `LICENSES/pdfium-font-inventory.json`. This is separate from FreeType's renderer license and the underlying CMap/metrics/encoding data review. See the inventory and PDFIUM-REVIEW.md for evidence and limitations.

**Adobe AFM metrics:** the 14 metrics datasets derived by @pdf-lib/standard-fonts are subject to APAFML, not solely MIT. `LICENSES/adobe-afm-MustRead.html` is the unmodified original permission file. Original copyright notices and transformation details are in `LICENSES/adobe-afm-copyrights.txt`. The built JavaScript carries these notices prominently.

**CMap and mapping data:** supplied PDFium source arrays match the WASM (60 arrays, including three DWord tables). The supplied Adobe reference datasets use BSD-3-Clause; see `LICENSES/adobe-cmap-license.txt`, `LICENSES/adobe-mapping-license.txt` and `LICENSES/adobe-cmap-resource-notices.txt`. Exact historical origins remain under review.

**Encodings:** Symbol and Zapf Dingbats source-specific Unicode copyright and permission notices (1991–2011) are preserved in `LICENSES/encoding-symbol-notice.txt` and `LICENSES/encoding-zapfdingbats-notice.txt`. WinAnsi uses a CP1252 vendor table and PDFKit glyph names. The 256 PDFKit glyph names match commit `83f5f7243172a017adcf6a7faa5547c55982c57b` exactly; the original MIT license (Copyright (c) 2014 Devon Govett) is distributed in `LICENSES/pdfkit-winansi-license.txt` and the JS banner. CP1252 and combined-data redistribution remain under review. See `LICENSES/encoding-win1252-notice.txt` and `LICENSES/font-data-inventory.json`. No final approval is implied. The AGL/AGLFN reference source was not identified as a separate runtime component.

Portions of this software are copyright © 2026 The FreeType Project (www.freetype.org). All rights reserved. FreeType is used under the FreeType License (FTL).

The full original `@hyzyla/pdfium` LICENSE.md and THIRD_PARTY_NOTICES.md are committed verbatim in `LICENSES/pdfium-wrapper.txt` and `LICENSES/pdfium-third-party.md`. They include the component table, full notices and exceptions, including ICU, FreeType, HarfBuzz, OpenJPEG, libjpeg-turbo, AGG and Emscripten/LLVM. See PDFIUM-REVIEW.md for review status. Preserve original notices and add any missing ones found in upstream review. Do not interpret the npm MIT field as the license of the entire WASM.

Vite, Playwright and Lightning CSS (MPL-2.0) are host tools, not browser runtime packages. uHTTPd (ISC) is a separate OpenWrt dependency. The authored source archive is not the full corresponding source; see source-release.json and DEVELOPMENT.md. QA builds pending review are not for public distribution.
