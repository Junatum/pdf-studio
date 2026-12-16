# Development and packaging

Use Node.js 24 and host npm/tar. `npm ci --include=dev --ignore-scripts --no-audit --no-fund` installs the locked dependencies; do not reuse node_modules from another OS. Build with `npm run build`, not bare `vite build` (the latter omits legal artifacts). Generated `dist/` and `node_modules/` are not sources. Obsolete PDF.js assets must not be included. Host internet access is needed for the first npm install; no external runtime access is needed for the editor. The Vite bundle gate allows only the reviewed browser npm modules. The supplied PDFium runtime tree and the emitted WASM are hash-pinned; Vite does not copy stale public assets.

`Makefile` uses the same staging layout as Image Studio. Copy the repository into `package/pdf-studio/` in the OpenWrt tree/SDK, prepare Node.js 24 on the build host and build via `make package/pdf-studio/compile V=s`. The app is installed at `/www/pdf-studio/` and served from `/pdf-studio/`. Do not add a new uHTTPd listener. Verify MIME types for JS/mjs, WASM, fonts and CMaps and relative paths on the actual router. Access is controlled by existing uHTTPd/LAN policy; do not expose it on WAN. The architecture-independent package is not a guarantee that every device has sufficient storage.

## Official release procedure

1. Collect and inspect exact preferred sources (not only minified npm builds) for all shipped components, including PDFium chromium/8046, pdfium-lib 8046d, Emscripten 6.0.0, exact build inputs, embedded fonts/CMaps and Adobe metrics/encoding notices. Compare with packaged inputs. Retain the original licenses, copyright and any NOTICE files. If review finds missing notices, update the project and rebuild. Prepare installation/reinstallation instructions applicable to the distributed devices. Store the archive under publisher-controlled, durable access; make it downloadable without account/login and without extra charge, alongside the matching binaries. Verify actual download and checksum. Do not rely on a mutable main branch or a private repository.
2. Prepare an evidence JSON **outside the source repository**, based on the following structure. The placeholders are not valid evidence; fill with actual values after review. The archive path is relative to the manifest directory (or absolute). The archive must be accessible on the build host. The manifest is not an automatic legal audit.

```json
{
  "version": "1.0.16",
  "reviewer": "actual reviewer",
  "reviewedAt": "YYYY-MM-DD",
  "archive": "third-party-corresponding-source.tar.gz",
  "sha256": "actual 64 lowercase hex characters",
  "url": "https://your-public-source-host/path/to/immutable-source-archive.tar.gz",
  "pdfiumFontReview": {
    "commit": "actual 40 lowercase hex characters of exact PDFium commit",
    "sourceRoot": "pdfium-exact-source-directory-in-archive",
    "wasmSHA256": "actual pinned WASM SHA-256",
    "inventorySHA256": "actual SHA-256 of LICENSES/pdfium-font-inventory.json",
    "noticeSHA256": "actual SHA-256 of LICENSES/pdfium-embedded-fonts.txt"
  },
  "review": {
    "pdfium-exact-source-and-wasm-build-inputs": false,
    "pdfium-complete-embedded-fonts-and-data-notices": false,
    "pdfium-permissive-runtime-license-review": false,
    "pdf-lib-and-all-runtime-preferred-source": false,
    "embedded-metrics-and-all-other-notices": false,
    "adobe-afm-modified-data-notices": false,
    "adobe-cmap-historical-source-and-notices": false,
    "unicode-and-winansi-encoding-redistribution": false,
    "source-access-and-installation-information": false
  }
}
```

3. Set `PDF_STUDIO_SOURCE_MANIFEST` to the absolute path of the manifest and run `npm run build && npm run release:check`. SDK packaging defaults to official-release mode even without `PDF_STUDIO_RELEASE=1`. Export `PDF_STUDIO_SOURCE_MANIFEST` (absolute path) to the actual build worker; optionally also set `PDF_STUDIO_RELEASE=1`. The Makefile checks evidence before compilation and rechecks payload/evidence before installation into the package. For private device QA only, unset the manifest and release flag and explicitly set `PDF_STUDIO_QA=1`. Conflicting flags and QA with a release manifest are rejected. The manifest must contain all nine affirmative human review records and a matching archive hash. `pdfiumFontReview.sourceRoot` is a relative directory inside the same tar archive (use `.` only if the archive stores members as `./core/...`). The gate reads the exact source LICENSE and all 16 `core/fxge/fontdata/chromefontdata/Foxit*.cpp` arrays directly from the archive without extracting files. It checks the upstream attribution headers, BSD terms, array lengths/hashes and the pinned notice/inventory/WASM hashes. Use the actual exact PDFium commit, not the reference revision; this mechanical check does not authenticate the commit or prove the complete build provenance. The reviewer must establish both and review all other font/data rights. For changed source layouts or licenses, update the reviewed policy rather than bypass the check. The app embeds only the public source index, not private local paths or reviewer name. QA builds without a manifest intentionally report pending; **never promote QA builds**. The production pipeline must never enable `PDF_STUDIO_QA` and must independently reject unapproved packages.
4. Inspect the installed APK/IPK, check all included file hashes against the SBOM, verify the license page and both app and external source downloads. Verify `npm audit --audit-level=high` and review lower findings, provenance and platform test results. Review packaging/installation rights for physical sales (including any GPL installation information obligations). Review the repository license as the rights holder before applying/publication.
5. Publish only after passing QA.md, model compatibility and Hub/Builder approval. Keep all evidence with the release. Archive the exact commit, app source, upstream source archive, checksums, package artifact and installation instructions.

The package is not automatically registered in Hub or Airflow. Integration requires the current `hub` and `hub-data-pipeline` repositories and their actual reviewed-app contracts. Do not infer registry keys or Git refs from Image Studio alone.

## Release scope and current review status

Initial device scope: ipTIME AX3000SM, ipTIME AX3000SE, ipTIME A3004T and Xiaomi AX3000T; GL-MT300N-V2 is excluded. Record device results independently in QA.md. Hub/Airflow registration and actual SDK acceptance are separate tasks.

See [PDFIUM-REVIEW.md](PDFIUM-REVIEW.md) for the consolidated findings. The official 8046d WASM, wrapper and npm binaries match; the 16 font arrays, 60 CMap arrays, AFM and PDFKit data have recorded technical matches. These do not prove all redistribution rights or exact historical build provenance. The current runtime still contains CMap and encoding data. Resolve outstanding items or replace/exclude the affected components and review the new payload before publication; do not omit notices or set pending evidence flags to true merely to unblock release.

Functional QA was reported without particular issues for 1.0.15. Detailed individual test and device results are not recorded by that report. 1.0.16 changes documentation/version only. Review evidence is version-specific and must be prepared for the actual distributed version. Private QA is not public beta; never promote an APK/IPK with a pending source index.

## License collection contract

`LICENSES/` is the single source-tree collection location for all distributed application and runtime license documents and associated evidence. Do not fetch or synthesize license documents during a build. Run `node scripts/license.mjs --source-only` before installing dependencies. CI and SDK packaging enforce it; `npm run license:check` also checks upstream copies against installed pinned dependencies. The build copies `LICENSES/` verbatim to `dist/LICENSES/`, and `PKG_LICENSE_FILES` lists its legal documents (not the JSON inventories or JS banner). The root GPL and third-party summary remain compatibility mirrors. For a dependency update, review the original full terms, commit them under `LICENSES/`, update the pinned hashes/source inventory and Makefile, and run both checks. A generic pipeline can collect the directory without searching node_modules or app-specific file paths.
