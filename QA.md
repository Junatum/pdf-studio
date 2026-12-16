# QA and release checklist

## Recorded QA status

- Baseline: PDF Studio 1.0.15. On 2026-12-16, the product owner reported that QA appeared to pass and no particular issue was observed.
- This is a user-reported functional QA result, not a record of individual automated runs, model-specific results, security audit or legal approval. No detailed report was supplied with that statement. Record the exact version, environment, date, tester and logs when confirming each item below.
- 1.0.16 is a documentation and version update; functional behavior and release policy are unchanged. Recheck the version-specific package/evidence before publication.

## Functional and build QA

- [ ] Node 24 Linux host: `node scripts/license.mjs --source-only`, `npm ci --include=dev --ignore-scripts --no-audit --no-fund`, `npm run license:check`, `npm test`.
- [ ] `npm run test:browser` (Chromium and WebKit; development and preview servers); `node scripts/release.mjs --qa`. Confirm `npm run build` creates legal artifacts and a complete `dist/LICENSES/`.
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
- [ ] Complete remaining rights and build-provenance items in [PDFIUM-REVIEW.md](PDFIUM-REVIEW.md), including historical Adobe CMap, derived encodings, exact build inputs and linked components. Preserve all original notices.
- [ ] Prepare complete GPL corresponding source and applicable installation information; verify durable public source downloads without login and matching checksums. Complete actual version-specific review evidence per [DEVELOPMENT.md](DEVELOPMENT.md).
- [ ] Confirm default SDK packaging rejects absent/incomplete evidence and conflicting QA flags. `PDF_STUDIO_QA=1` is private device QA only; never publish pending packages.
- [ ] Rebuild with actual approved evidence, run `npm run release:check` and inspect final installed files and source index. Never substitute a synthetic test manifest for actual approval.
- [ ] Confirm Hub and Builder approved source ref, package name, version, launch URL, icon, four-model scope, actual compatibility and Stable approval. Production must independently reject QA/pending packages and collect licenses from `LICENSES/`.
