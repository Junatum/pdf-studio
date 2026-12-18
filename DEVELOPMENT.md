# Development and packaging

Use Node.js 24 and host npm/tar. `npm ci --include=dev --ignore-scripts --no-audit --no-fund` installs the locked dependencies; do not reuse node_modules from another OS. Build with `npm run build`, not bare `vite build` (the latter omits legal artifacts). Generated `dist/` and `node_modules/` are not sources. Obsolete PDF.js assets must not be included. Host internet access is needed for the first npm install; no external runtime access is needed for the editor. The Vite bundle gate allows only the reviewed browser npm modules. The supplied PDFium runtime tree and the emitted WASM are hash-pinned; Vite does not copy stale public assets.

`Makefile` uses the same staging layout as Image Studio. Copy the repository into `package/pdf-studio/` in the OpenWrt tree/SDK, prepare Node.js 24 on the build host and build via `make package/pdf-studio/compile V=s`. The app is installed at `/www/pdf-studio/` and served from `/pdf-studio/`. Do not add a new uHTTPd listener. Verify MIME types for JS/mjs, WASM, fonts and CMaps and relative paths on the actual router. Access is controlled by existing uHTTPd/LAN policy; do not expose it on WAN. The architecture-independent package is not a guarantee that every device has sufficient storage.

## Common Apps Builder workflow

1. Run source-only validation, install the pinned dependencies, build and run `npm run release:check`. The latter checks package integrity, not legal approval. SDK and Apps Builder use the same build path with no external release manifest or QA flag.
2. The reviewed Git commit provides `LICENSES/`, its hashes, `licenseNotices` (descriptive classifications) and `legalUnresolved` in `license-policy.json`. Apps Builder collects these for the existing Hub review draft. The `source-release.json` index reports `pending` when unresolved items remain, or `hub-review` when none are listed; neither status is approval. The build produces the authored source archive, SBOM and unchanged notices.
3. Use an isolated, non-public SDK build for installation and compatibility tests (the existing lab script does not select PDF Studio). Before any public distribution (including Beta or direct APK/feed access), resolve remaining rights and provenance, complete corresponding source and applicable installation information, confirm public source downloads and checksums, and complete the existing Hub review. In 1.2.0-r2 the product owner accepted the two remaining uncertainties for the internal release workflow; they are retained in legalReviewNotes rather than legalUnresolved. This does not certify compliance or waive source obligations. Keep actual evidence with the release and archive the exact source commit and package hashes. Review `npm audit --audit-level=high` and lower findings.
4. The existing technical source-archive audit can optionally be run with `node scripts/release.mjs --source-evidence /path/to/manifest.json`; see historical review and `requiredReview` in the script. It is not a build prerequisite or an automatic legal approval. Preserve the original notices and record review evidence when updating source policy.

## Release scope and current review status

Initial device scope: ipTIME AX3000SM, ipTIME AX3000SE, ipTIME A3004T and Xiaomi AX3000T; GL-MT300N-V2 is excluded. Record actual device results in QA.md. Hub registration and SDK acceptance remain separate from functional QA.

See [PDFIUM-REVIEW.md](PDFIUM-REVIEW.md). The official 8046d WASM, wrapper and npm binaries match; 16 font arrays, 60 CMap arrays, AFM and PDFKit data have recorded technical matches. These do not prove all redistribution rights or exact historical build provenance. The current runtime still contains CMap and encoding data. Resolve remaining items or replace/exclude the affected components and review the changed payload before public distribution. In 1.1.0 the Vite alias replaces the original compressed WinAnsi input with WHATWG-derived data; all 218 mappings match. The original npm archive is unchanged and only used as a build input. The output check requires the replacement and rejects the original compressed payload. The 1.1.1 notice update records historical Adobe reference headers, the 2011 Unicode file-specific grants, and successful upstream build metadata (logs unavailable). The owner reported functional QA of 1.0.15 without particular issues; individual logs and model results remain separate.

## License collection contract

`LICENSES/` is the single source-tree collection location for all distributed application and runtime license documents and associated evidence. Do not fetch or synthesize license documents during a build. Run `node scripts/license.mjs --source-only` before installing dependencies. CI and SDK packaging enforce it; `npm run license:check` also checks upstream copies against installed pinned dependencies. The build copies `LICENSES/` verbatim to `dist/LICENSES/`, and `PKG_LICENSE_FILES` lists its legal documents (not the JSON inventories or JS banner). The root GPL and third-party summary remain compatibility mirrors. For a dependency update, review the original full terms, commit them under `LICENSES/`, update the pinned hashes/source inventory and Makefile, and run both checks. A generic pipeline can collect the directory without searching node_modules or app-specific file paths. Maintain `licenseNotices` classifications and `legalUnresolved` in the same policy; classification does not approve a license.

## Source access and remaining review

`source.tar.gz` is the authored source and build recipe. `source-release.json` records the current unresolved items, the reviewed upstream references and candidate source revision; `frontend-provenance.json` records the app source archive SHA-256. These references are not a complete corresponding source offer. Before public distribution, provide the required source for the actual delivered work, verify versioned public downloads, and document applicable installation information. Use the existing Hub review rather than a PDF Studio-specific approval path. The supplied owner log records successful checkout of the candidate commit, so repeat Git/gclient downloads are not needed for the notice review. See PDFIUM-REVIEW.md for the recorded owner decision and remaining technical limitations. The r3 source index records the owner-provided r2 verification (including exact app commit and archive hash, versioned runtime source references, signature verification and official WASM hashes). These historical results do not certify a later build; keep corresponding sources accessible and document any changes. Further historical log recovery is deferred; a new pinned native build is an optional future maintenance path.

## Rebuild and install a modified app

The installed LAN app provides `/pdf-studio/source.tar.gz` and `/pdf-studio/frontend-provenance.json`; its license page links the source archive and index. The public repository is https://github.com/Junatum/pdf-studio. Use the source archive for the installed version, or the exact release commit (not a moving branch). Retain the supplied notices and build inputs. On a development computer with Node.js 24, npm and tar, download and verify the archive first:

```sh
BASE_URL=http://192.168.1.1/pdf-studio  # change for your LAN router
curl -fSL "$BASE_URL/source.tar.gz" -o source.tar.gz
curl -fSL "$BASE_URL/frontend-provenance.json" -o frontend-provenance.json
node --input-type=module -e 'import assert from "node:assert/strict"; import {createHash} from "node:crypto"; import {readFileSync} from "node:fs"; assert.equal(createHash("sha256").update(readFileSync("source.tar.gz")).digest("hex"), JSON.parse(readFileSync("frontend-provenance.json","utf8")).sourceSHA256)'
mkdir modified-source
tar -xzf source.tar.gz -C modified-source
cd modified-source
node scripts/license.mjs --source-only
npm ci --include=dev --ignore-scripts --no-audit --no-fund
npm run license:check
```

Modify the application source (for example the HTML title, or files under `src/`), then run:

```sh
npm test
npm run build
npm run release:check
```

With administrator-authorized SSH access to your own test router, verify the host key through a trusted channel and available overlay storage. Use a separate unused directory so the official installed app is not overwritten. If any command fails, stop rather than weakening host-key or package-signature checks.

```sh
ROUTER=root@192.168.1.1  # change for your LAN router
ssh "$ROUTER" 'df -h /overlay /www'
tar -C dist -cf - . | ssh "$ROUTER" 'mkdir /www/pdf-studio-gpl-test && tar -xf - -C /www/pdf-studio-gpl-test'
```

Open `http://192.168.1.1/pdf-studio-gpl-test/` (adjust the host). Check the changed UI, PDF preview and export and ensure the original app still works. After testing, remove only the created test directory:

```sh
ssh "$ROUTER" 'rm -rf /www/pdf-studio-gpl-test'
```

The product owner reported this separate-path procedure successful on 2026-12-18 using 1.2.0-r2 and the existing LAN server; exact device and full package replacement were not documented. This is a way to run the modified static app, not a verified official package replacement or a promise of support for modified builds. For SDK packaging, use the compatible SDK and `make package/pdf-studio/compile V=s` as above. The actual local APK/IPK installation policy and any product-specific applicable installation information remain to be verified. Do not expose the test app on WAN.

## Candidate PDFium source reconstruction (optional; not historical proof)

The existing supplied source archive already identifies candidate commit `f91ca5a72358bb0b00b4da9481b21fe668157614`. For source-only inspection, use that archive or fetch the exact commit using Git; no depot_tools or full gclient sync is required. For dependency reconstruction, prefer an isolated Ubuntu 24.04 x86_64 VM, as used by the upstream WASM workflow. Install Git and Python, clone depot_tools, add it to PATH, run `gclient config --unmanaged https://pdfium.googlesource.com/pdfium.git` in an empty checkout directory and `gclient sync --revision pdfium@f91ca5a72358bb0b00b4da9481b21fe668157614 --no-history --nohooks`. Record `git -C pdfium rev-parse HEAD`, `pdfium/DEPS`, and `gclient revinfo -a`. Hooks, toolchain and WASM-specific build settings must follow the supplied 8046d workflow; a new build does not identify the old commit merely by matching the branch. Keep full corresponding source and applicable installation information available with each distributed version. Do not publish QA artifacts merely because the notice checks pass.

### Japan1 replacement (1.2.0)

`node scripts/japan1.mjs` independently regenerates the table from the exact Adobe resource and writes only the derived WASM into `node_modules/.cache/pdf-studio/`. Vite uses that file in dev and production. No npm input is mutated and no compiled binary is checked in. `npm run release:check` rejects the original WASM. This is a post-link data-only transformation of the pinned upstream binary, not a native rebuild. For a new pinned native build, apply the equivalent source-table patch to the candidate PDFium checkout, collect exact dependencies and build inputs, and review/pin the new output and font ranges before use. The source archive includes the Adobe input and generator.
