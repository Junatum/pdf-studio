# QA and release checklist

## Recorded QA status

- Baseline: PDF Studio 1.0.15. On 2026-12-16, the product owner reported that QA appeared to pass and no particular issue was observed.
- This is a user-reported functional QA result, not a record of individual automated runs, model-specific results, security audit or legal approval. No detailed report was supplied with that statement. Record the exact version, environment, date, tester and logs when confirming each item below.
- 1.1.1 supplements the identified original CMap and Unicode notices and records upstream build metadata. The supplied owner log reports 32/32 unit tests, successful production build and release integrity check, and 28/30 browser tests (both preview encoding checks passed, both development encoding checks failed). The attached develop source includes the subsequent optimizer fix; a browser rerun after that fix has not been supplied.
- 1.2.0 replaces the Japan1 fallback table with official Adobe data. The product owner subsequently reported successful operation on a real device; model-specific logs and the full post-fix browser run were not supplied. 1.2.0-r2 changes only release metadata and documentation/tests.
- 1.1.0 replaces the WinAnsi data generation input with WHATWG and preserves all 218 mappings. Re-test the candidate, including browser development and production modes, and Hub review before publication.

## Functional and build QA

- [ ] Node 24 Linux host: `node scripts/license.mjs --source-only`, `npm ci --include=dev --ignore-scripts --no-audit --no-fund`, `npm run license:check`, `npm test`.
- [ ] `npm run test:browser` (Chromium and WebKit; development and preview servers); `npm run release:check`. Confirm `npm run build` creates legal artifacts and a complete `dist/LICENSES/`.
- [ ] PDF merge, reorder/delete/rotate, range split, JPG/PNG to PDF, PDF to PNG/JPG, preview; verify exported files, not only thumbnails.
- [ ] CJK with/without embedded fonts, JPEG2000/JBIG2, color profiles, malformed/encrypted PDF, JPEG EXIF orientation, large files, mobile memory limits, cancel/clear/refresh and known limitations.
- [ ] Korean/English/Japanese, light/dark, narrow screens, help/preview dialogs, icon, version, dynamic copyright year, local license links, keyboard and screen reader checks.
- [ ] Check offline operation and actual network requests: no CDN or external uploads; documents stay in browser memory. Check console/CSP errors in both modes.

## Device and package QA

Initial support scope is fixed; individual device acceptance remains evidence-based. Record model, firmware/build ID, package version, free storage before/after, installed/compressed size and result.

| Model | Scope | Device acceptance |
| --- | --- | --- |
| ipTIME AX3000SM | Included | Pending recorded result |
| ipTIME AX3000SE | Included | Pending recorded result |
| ipTIME A3004T | Included | Pending recorded result |
| Xiaomi AX3000T | Included | Pending recorded result |
| GL-MT300N-V2 | Excluded | Not applicable |

- [ ] SDK compile, inspect actual APK/IPK (`PKGARCH:=all`, `+uhttpd` only), verify payload hashes, LICENSES, license page, SBOM and source index. Record sizes and available storage on all four models.
- [ ] On each included model, install, launch `/pdf-studio/` via existing HTTP/HTTPS, check JS/mjs/WASM MIME types and local assets; verify no default WAN exposure or new daemon/CGI/firewall rule.
- [ ] Verify upgrade, removal, reinstall and Apps integration without changing other apps or router data.

## Publication gate (separate from functional QA)

- [ ] Review `npm audit --audit-level=high`, lower findings and PDFium native code/decoders; resolve release-blocking vulnerabilities.
- [ ] Verify Japanese PDFs with and without embedded fonts/ToUnicode, including vertical and supplementary characters; compare Korean and Chinese controls. Verify the exact replacement WASM in both browser modes.
- [x] Product owner accepted the two remaining uncertainties as nonblocking for the internal release workflow (1.2.0-r2); see [PDFIUM-REVIEW.md](PDFIUM-REVIEW.md) and `legalReviewNotes`. This is not proof of complete source or legal compliance. Preserve all original notices.
- [ ] Prepare complete GPL corresponding source and applicable installation information; verify durable public source downloads without login and matching checksums. Record actual evidence of source access and applicable installation information independently of the internal gate decision.
- [ ] Confirm ordinary SDK/Builder packaging works without external evidence and checks actual LICENSES, SBOM and WASM; verify the Hub draft has no blocking items and the source index preserves the review notes.
- [ ] Use private QA until legal review is complete. Confirm staged artifacts are not publicly accessible before approval, including through direct feed or APK URLs.
- [ ] Confirm Hub and Builder approved source ref, package name, version, launch URL, icon, four-model scope, actual compatibility and Stable approval. Collect licenses from `LICENSES/`; never treat a build or a cleared status as legal approval.
