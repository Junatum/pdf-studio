// SPDX-License-Identifier: GPL-3.0-or-later
import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,cpSync,readFileSync,writeFileSync,mkdirSync,rmSync,symlinkSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,dirname} from 'node:path';
import {execFileSync} from 'node:child_process';
import {rootDir,checkLicense,checkBrowserModules,json,hash} from '../scripts/license.mjs';
import {sourceEvidence,requiredReview,release} from '../scripts/release.mjs';
import {checkFonts,fontNoticePath,fontInventoryPath} from '../scripts/fonts.mjs';
import {writeArtifacts} from '../scripts/build.mjs';
import {replacementWasm} from '../scripts/japan1.mjs';
import {dataBanner,replacementEncoding,replacementPath} from '../scripts/font-data.mjs';
const policy=json(rootDir,'license-policy.json');
function fixture(fn){const dir=mkdtempSync(join(tmpdir(),'pdf-policy-'));try{for(const f of policy.sourceFiles){mkdirSync(dirname(join(dir,f)),{recursive:true});cpSync(join(rootDir,f),join(dir,f));}return fn(dir);}finally{rmSync(dir,{recursive:true,force:true});}}
const edit=(dir,f,fn)=>{const p=join(dir,f);writeFileSync(p,fn(readFileSync(p,'utf8')));};
test('reviewed source and installed runtime inventory',()=>assert.doesNotThrow(()=>checkLicense()));
test('unreviewed dependency and changed lock are rejected',()=>fixture(dir=>{edit(dir,'package-lock.json',s=>{const d=JSON.parse(s);d.packages['node_modules/@hyzyla/pdfium'].license='GPL-3.0-only';return JSON.stringify(d);});assert.throws(()=>checkLicense(dir,{installed:false}),/Unreviewed dependency lock/);}));
test('missing or unexpected source files and GPL changes are rejected',()=>fixture(dir=>{writeFileSync(join(dir,'unexpected.js'),'x');assert.throws(()=>checkLicense(dir,{installed:false}),/source paths/);rmSync(join(dir,'unexpected.js'));edit(dir,'LICENSE',s=>s+'x');assert.throws(()=>checkLicense(dir,{installed:false}),/Modified GPL/);}));
test('browser module gate permits reviewed modules and rejects host tools',()=>{assert.doesNotThrow(()=>checkBrowserModules({x:{type:'chunk',modules:{'/a/node_modules/pdf-lib/es/index.js':{},'/a/src/main.js':{}}}}));assert.throws(()=>checkBrowserModules({x:{type:'chunk',modules:{'/a/node_modules/@napi-rs/canvas/index.js':{}}}}),/Unreviewed browser module/);});
// Synthetic source arrays are generated from the supplied WASM only to exercise
// the gate. They are NOT independent upstream source or release evidence.
function evidenceFixture(dir){
  const inv=json(dir,fontInventoryPath),src=join(dir,'fixture-pdfium');mkdirSync(src);
  const notice=readFileSync(join(dir,fontNoticePath),'utf8');
  writeFileSync(join(src,'LICENSE'),notice.slice(notice.indexOf('// Copyright 2014 PDFium Authors.'),notice.indexOf('\n\nReview scope:')));
  const wasm=readFileSync(join(rootDir,'node_modules/@hyzyla/pdfium/dist/pdfium.wasm'));
  for(const font of inv.fonts){const path=join(src,font.sourceFile);mkdirSync(dirname(path),{recursive:true});const bytes=wasm.subarray(font.offset,font.offset+font.length);writeFileSync(path,`// Copyright 2014 The PDFium Authors\n// BSD-style license\n// Original code copyright 2014 Foxit Software Inc.\nconst std::array<uint8_t, ${font.length}> k${font.id}FontData = {{${Array.from(bytes,b=>'0x'+b.toString(16)).join(',')}}};\n`);}
  const archive=join(dir,'evidence.tar.gz'),manifest=join(dir,'evidence.json');
  const doc={version:json(dir,'package.json').version,reviewer:'synthetic test fixture',reviewedAt:'2026-01-01',archive:'evidence.tar.gz',sha256:'',url:'https://example.invalid/source.tar.gz',review:Object.fromEntries(requiredReview.map(k=>[k,true])),pdfiumFontReview:{commit:'a'.repeat(40),sourceRoot:'fixture-pdfium',wasmSHA256:inv.wasmSHA256,inventorySHA256:policy.embeddedFonts.inventorySHA256,noticeSHA256:policy.embeddedFonts.noticeSHA256}};
  const save=()=>writeFileSync(manifest,JSON.stringify(doc));const repack=()=>{execFileSync('tar',['-czf',archive,'-C',dir,'fixture-pdfium']);doc.sha256=hash(readFileSync(archive));save();};repack();return {doc,save,repack,manifest,src,inv};
}
test('release evidence fails closed for missing, wrong version, partial review or wrong hash',()=>fixture(dir=>{
  assert.equal(sourceEvidence(dir).status,'hub-review');const {doc,save,manifest}=evidenceFixture(dir);const version=doc.version,sha=doc.sha256;
  assert.equal(sourceEvidence(dir,manifest).pdfiumFontReview.matchedFonts,16);
  doc.version='wrong';save();assert.throws(()=>sourceEvidence(dir,manifest),/Wrong release/);doc.version=version;
  doc.review[requiredReview[0]]=false;save();assert.throws(()=>sourceEvidence(dir,manifest),/Pending review/);doc.review[requiredReview[0]]=true;
  doc.sha256='0'.repeat(64);save();assert.throws(()=>sourceEvidence(dir,manifest),/checksum mismatch/);doc.sha256=sha;
  const review=doc.pdfiumFontReview;delete doc.pdfiumFontReview;save();assert.throws(()=>sourceEvidence(dir,manifest),/font source review required/);doc.pdfiumFontReview=review;
  review.wasmSHA256='0'.repeat(64);save();assert.throws(()=>sourceEvidence(dir,manifest),/Font review WASM mismatch/);
}));
test('all embedded font byte ranges and original notice are pinned',()=>fixture(dir=>{
  const wasm=readFileSync(join(rootDir,'node_modules/@hyzyla/pdfium/dist/pdfium.wasm'));const inv=checkFonts(dir,policy,wasm);assert.equal(inv.fonts.length,16);assert.equal(inv.fonts.filter(f=>f.referenceMatch==='upstream-array-byte-match').length,16);
  const changed=Buffer.from(wasm);changed[inv.fonts[0].offset]^=1;assert.throws(()=>checkFonts(dir,policy,changed),/Embedded font bytes changed/);
  edit(dir,fontInventoryPath,s=>s+' ');assert.throws(()=>checkLicense(dir,{installed:false}),/Embedded font inventory changed/);cpSync(join(rootDir,fontInventoryPath),join(dir,fontInventoryPath));
  edit(dir,fontNoticePath,s=>s+'tampered');assert.throws(()=>checkLicense(dir,{installed:false}),/Embedded font notice changed/);
}));
test('exact-source gate rejects changed arrays, missing source, wrong attribution and BSD terms',()=>fixture(dir=>{
  const {repack,manifest,src,inv}=evidenceFixture(dir);const path=join(src,inv.fonts[0].sourceFile),original=readFileSync(path,'utf8');
  writeFileSync(path,original.replace(/0x1(?=,)/,'0x0'));repack();assert.throws(()=>sourceEvidence(dir,manifest),/Font source bytes mismatch/);
  writeFileSync(path,original.replace('Foxit Software Inc.','unknown'));repack();assert.throws(()=>sourceEvidence(dir,manifest),/Missing expected source attribution/);
  rmSync(path);repack();assert.throws(()=>sourceEvidence(dir,manifest),/Missing\/unreadable exact PDFium source/);
  writeFileSync(path,original);writeFileSync(join(src,'LICENSE'),'wrong license');repack();assert.throws(()=>sourceEvidence(dir,manifest),/BSD terms differ/);
}));
test('artifact writer verifies reviewed PDFium payload, generates legal files without treating build as publication approval',()=>{const d=mkdtempSync(join(tmpdir(),'pdf-artifacts-'));try{mkdirSync(join(d,'assets'));writeFileSync(join(d,'index.html'),'synthetic Vite output for artifact contract only');writeFileSync(join(d,'assets/app.js'),dataBanner(rootDir)+'\nconst encodings='+JSON.stringify(replacementEncoding(rootDir))+';');writeFileSync(join(d,'assets/pdfium.wasm'),replacementWasm(rootDir,policy));writeArtifacts(rootDir,d);assert.equal(release(rootDir,d).status,'hub-review');assert.deepEqual(release(rootDir,d).unresolved,policy.legalUnresolved);const source=execFileSync('tar',['-tzf',join(d,'source.tar.gz')],{encoding:'utf8'}).trim().split('\n').sort();assert.deepEqual(source,[...policy.sourceFiles].sort());for(const path of policy.sourceFiles)assert.deepEqual(execFileSync('tar',['-xOzf',join(d,'source.tar.gz'),path]),readFileSync(join(rootDir,path)));assert.match(readFileSync(join(d,'legal.html'),'utf8'),new RegExp(`v${json(rootDir,'package.json').version.replaceAll('.','\\.')}`));assert.match(readFileSync(join(d,'license-index.html'),'utf8'),/pdfium-third-party/);assert.equal(json(d,'sbom.spdx.json').packages.find(p=>p.name==='PDFium').versionInfo,'chromium/8046');const sbom=json(d,'sbom.spdx.json');assert.equal(sbom.packages.find(p=>p.SPDXID==='SPDXRef-PDFium-Embedded-Fonts').licenseDeclared,'BSD-3-Clause');assert.match(readFileSync(join(d,'legal.html'),'utf8'),/pdfium-embedded-fonts/);const notice=join(d,fontNoticePath);writeFileSync(notice,'tampered');const entry=sbom.files.find(f=>f.fileName==='./'+fontNoticePath);for(const c of entry.checksums)c.checksumValue=hash(readFileSync(notice),c.algorithm.toLowerCase());writeFileSync(join(d,'sbom.spdx.json'),JSON.stringify(sbom));assert.throws(()=>release(rootDir,d),/Changed embedded font disclosure/);cpSync(join(rootDir,fontNoticePath),notice);for(const c of entry.checksums)c.checksumValue=hash(readFileSync(notice),c.algorithm.toLowerCase());writeFileSync(join(d,'sbom.spdx.json'),JSON.stringify(sbom));const fontIndex=sbom.packages.findIndex(p=>p.SPDXID==='SPDXRef-PDFium-Embedded-Fonts');const fontComponent=sbom.packages.splice(fontIndex,1)[0];writeFileSync(join(d,'sbom.spdx.json'),JSON.stringify(sbom));assert.throws(()=>release(rootDir,d),/Embedded font SBOM mismatch/);sbom.packages.splice(fontIndex,0,fontComponent);writeFileSync(join(d,'sbom.spdx.json'),JSON.stringify(sbom));writeFileSync(join(d,'assets/pdfium.wasm'),'changed');assert.throws(()=>release(rootDir,d),/Payload hash mismatch/);}finally{rmSync(d,{recursive:true,force:true});}});

test('SDK packaging checks integrity without separate release or QA flags',()=>{
  const make=readFileSync(join(rootDir,'Makefile'),'utf8');
  assert.match(make,/--source-only\n\t.*npm ci/);
  assert.equal(make.match(/node scripts\/release.mjs/g)?.length,2);
  assert.doesNotMatch(make,/PDF_STUDIO_(?:QA|RELEASE|SOURCE_MANIFEST)|--package-preflight/);
});

test('source classifications must cover every legal document with original hashes',()=>fixture(dir=>{
  const modify=fn=>edit(dir,'license-policy.json',s=>{const p=JSON.parse(s);fn(p);return JSON.stringify(p);});
  modify(p=>{p.licenseNotices['LICENSES/pdfium-wrapper.txt'].sha256='0'.repeat(64);});
  assert.throws(()=>checkLicense(dir,{installed:false}),/classification hash mismatch/);
  modify(p=>{delete p.licenseNotices['LICENSES/pdfium-wrapper.txt'];});
  assert.throws(()=>checkLicense(dir,{installed:false}),/Missing\/unexpected license classification/);
}));

test('source-only LICENSES collection is complete and rejects missing, changed or unexpected legal files',()=>fixture(dir=>{
  assert.doesNotThrow(()=>checkLicense(dir,{installed:false}));
  const file='LICENSES/pdfium-third-party.md';
  const original=readFileSync(join(dir,file));
  rmSync(join(dir,file));assert.throws(()=>checkLicense(dir,{installed:false}),/source paths|Missing\/unreviewed LICENSES/);
  writeFileSync(join(dir,file),original);edit(dir,file,s=>s+'changed');
  assert.throws(()=>checkLicense(dir,{installed:false}),/Changed LICENSES file/);
  // Merely refreshing the local hash cannot approve a changed upstream copy.
  edit(dir,'license-policy.json',s=>{const p=JSON.parse(s);p.licenseFiles[file]=hash(readFileSync(join(dir,file)));return JSON.stringify(p);});
  assert.throws(()=>checkLicense(dir,{installed:false}),/Vendored notice differs/);
  cpSync(join(rootDir,'license-policy.json'),join(dir,'license-policy.json'));writeFileSync(join(dir,file),original);
  mkdirSync(join(dir,'LICENSES/extra'));assert.throws(()=>checkLicense(dir,{installed:false}),/Missing\/unreviewed LICENSES/);rmSync(join(dir,'LICENSES/extra'),{recursive:true});
  rmSync(join(dir,file));symlinkSync(join(rootDir,file),join(dir,file));assert.throws(()=>checkLicense(dir,{installed:false}),/Symlink/);
}));

test('package metadata includes all canonical legal documents',()=>fixture(dir=>{
  edit(dir,'Makefile',s=>s.replace(' source/LICENSES/pdf-lib.txt',''));
  assert.throws(()=>checkLicense(dir,{installed:false}),/PKG_LICENSE_FILES/);
}));

test('artifact LICENSES copies every source byte and rejects tampering even with refreshed SBOM hashes',()=>{
  const d=mkdtempSync(join(tmpdir(),'pdf-licenses-'));
  try{
    mkdirSync(join(d,'assets'));writeFileSync(join(d,'index.html'),'fixture');writeFileSync(join(d,'assets/app.js'),dataBanner(rootDir)+'\nconst encodings='+JSON.stringify(replacementEncoding(rootDir))+';');
    writeFileSync(join(d,'assets/pdfium.wasm'),replacementWasm(rootDir,policy));
    writeArtifacts(rootDir,d,null);
    const sbom=json(d,'sbom.spdx.json');
    for(const f of Object.keys(policy.licenseFiles))assert.deepEqual(readFileSync(join(d,f)),readFileSync(join(rootDir,f)));
    const file='LICENSES/pdf-lib.txt';edit(d,file,s=>s+'modified');
    const entry=sbom.files.find(f=>f.fileName==='./'+file);
    for(const c of entry.checksums)c.checksumValue=hash(readFileSync(join(d,file)),c.algorithm.toLowerCase());
    writeFileSync(join(d,'sbom.spdx.json'),JSON.stringify(sbom));
    assert.throws(()=>release(rootDir,d),/Changed distributed LICENSES file/);
  }finally{rmSync(d,{recursive:true,force:true});}
});

test('release documents reflect package version, evidence schema and initial device scope',()=>{
  const pkg=json(rootDir,'package.json');
  const read=name=>readFileSync(join(rootDir,name),'utf8');
  const readme=read('README.md'),qa=read('QA.md'),development=read('DEVELOPMENT.md');
  assert(readme.includes('`'+pkg.version+'`'));
  const revision=read('Makefile').match(/^PKG_RELEASE:=([1-9][0-9]*)$/m)[1];
  assert(readme.includes('`'+pkg.version+'-r'+revision+'`'));
  assert(read('CHANGELOG.md').startsWith('# Changelog\n\n## '+pkg.version+'\n'));
  assert(development.includes('Hub review'));
  assert.deepEqual(policy.legalUnresolved,[]);
  assert(!development.includes('PDF_STUDIO_SOURCE_MANIFEST'));
  for(const model of ['ipTIME AX3000SM','ipTIME AX3000SE','ipTIME A3004T','Xiaomi AX3000T']){
    assert(readme.includes(model));assert(qa.includes('| '+model+' | Included |'));assert(development.includes(model));
  }
  assert(qa.includes('| GL-MT300N-V2 | Excluded |'));
  assert(qa.includes('Publication gate (separate from functional QA)'));
});


test('browser module gate rejects the original encoding and prebundled copies',()=>{
  const bundle=id=>({x:{type:'chunk',modules:{[id]:{}}}});
  assert.doesNotThrow(()=>checkBrowserModules(bundle('/a/'+replacementPath)));
  for(const kind of ['es','lib'])assert.throws(()=>checkBrowserModules(bundle('/a/node_modules/@pdf-lib/standard-fonts/'+kind+'/all-encodings.compressed.json')),/Original standard-fonts/);
  assert.throws(()=>checkBrowserModules(bundle('/a/node_modules/@pdf-lib/standard-fonts/dist/standard-fonts.min.js')),/Original standard-fonts/);
  assert.throws(()=>checkBrowserModules(bundle('/a/node_modules/pdf-lib/dist/pdf-lib.min.js')),/Prebundled pdf-lib/);
});


test('consolidated source references distinguish evidence from complete corresponding source',()=>{
  const source=sourceEvidence(rootDir),refs=source.sourceReferences;
  assert.equal(source.status,'hub-review');
  assert.deepEqual(source.reviewNotes,policy.legalReviewNotes);
  assert.equal(source.reviewNotes.items.length,2);
  assert.match(source.reviewNotes.scope,/not been independently verified/);
  assert.deepEqual(source.unresolved,policy.legalUnresolved);
  assert.equal(refs.authoredArchive,'source.tar.gz');
  assert.equal(refs.authoredArchiveHashIndex,'frontend-provenance.json');
  assert.match(refs.scope,/not a verified complete corresponding-source offer/);
  const candidate=refs.upstreamReferences.find(x=>x.component==='PDFium');
  const inventory=json(rootDir,'LICENSES/font-data-inventory.json');
  assert.equal(candidate.commit,inventory.pdfiumCandidateSourceCommit);
  assert.equal(candidate.status,'candidate-source-not-historical-build-proof');
  assert(candidate.url.endsWith(candidate.commit));
  assert.equal(refs.upstreamReferences.find(x=>x.component==='pdfium-lib').commit,inventory.buildRunReview.headSha);
  const lock=json(rootDir,'package-lock.json');
  assert.deepEqual(refs.npmBuildInputs.map(x=>x.name).sort(),Object.keys(policy.runtimeTrees).map(x=>x.slice('node_modules/'.length)).sort());
  for(const input of refs.npmBuildInputs){
    const pinned=lock.packages['node_modules/'+input.name];
    assert.equal(input.integrity,pinned.integrity);
    assert.equal(input.url,pinned.resolved);
  }
  const legal=readFileSync(join(rootDir,'legal.html'),'utf8');
  for(const path of ['LICENSES/pdfium-third-party.md','LICENSES/THIRD_PARTY_NOTICES.md','source-release.json','source.tar.gz'])assert(legal.includes(`href="${path}"`));
  assert.match(legal,/do not establish complete corresponding source/);
});

test('source index distinguishes the current package from recorded r2 verification and pins all runtime references',()=>{
  const source=sourceEvidence(rootDir),refs=source.sourceReferences;
  const evidence=refs.recordedVerification,record=policy.sourceVerification;
  const revision=readFileSync(join(rootDir,'Makefile'),'utf8').match(/^PKG_RELEASE:=([1-9][0-9]*)$/m)[1];
  assert.equal(source.packageVersion,`${source.version}-r${revision}`);
  assert.equal(evidence.verifiedPackage,'1.2.0-r2');
  assert.equal(evidence.appSource.commit,'3177afa2ab7ae463d739feaf5a7592a0be8d2099');
  assert.deepEqual(evidence.appSource.unitTests,{passed:40,failed:0});
  assert.match(evidence.appSource.modifiedAppDeployment,/separate LAN path/);
  assert.deepEqual(evidence.npmAudit,{command:'npm audit signatures',auditedPackages:26,verifiedRegistrySignatures:26,verifiedAttestations:13});
  const lock=json(rootDir,'package-lock.json');
  for(const [name,ref] of Object.entries(record.runtimeSources)){
    const matches=refs.upstreamReferences.filter(x=>x.component===name);
    assert.equal(matches.length,1,`Expected one source reference: ${name}`);
    assert.deepEqual(matches[0],{component:name,version:lock.packages['node_modules/'+name].version,commit:ref.commit,status:ref.status,url:`${ref.repository}/tree/${ref.commit}`});
  }
  assert.equal(Object.keys(record.runtimeSources).length,7);
  const inventory=json(rootDir,'LICENSES/font-data-inventory.json');
  assert.equal(evidence.pdfium.releaseArchiveSHA256,inventory.officialWasmZipSHA256);
  assert.equal(evidence.pdfium.wasmEntries['release/node/pdfium.esm.wasm'],policy.japan1Replacement.upstreamWasmSHA256);
  assert.equal(evidence.pdfium.wasmEntries['release/node/pdfium.wasm'],policy.japan1Replacement.upstreamWasmSHA256);
  assert.notEqual(evidence.pdfium.wasmEntries['release/node/pdfium.std.wasm'],policy.japan1Replacement.upstreamWasmSHA256);
  assert.equal(evidence.pdfium.exactHistoricalBuildConfirmed,false);
  assert.equal(evidence.pdfium.completeLinkedInventoryConfirmed,false);
  assert.match(evidence.pdfium.archiveAttestation,/404/);
  assert.equal(source.status,'hub-review');
  assert.match(refs.scope,/not a verified complete corresponding-source offer/);
});

test('missing or stale runtime source references cannot be silently published',()=>fixture(dir=>{
  const mutate=fn=>{const p=json(rootDir,'license-policy.json');fn(p.sourceVerification);writeFileSync(join(dir,'license-policy.json'),JSON.stringify(p));};
  mutate(r=>delete r.runtimeSources.fflate);
  assert.throws(()=>checkLicense(dir,{installed:false}),/Missing or unexpected runtime source reference/);
  assert.throws(()=>sourceEvidence(dir),/Missing or unexpected runtime source reference/);
  mutate(r=>{r.runtimeSources.fflate.version='0.0.0';});
  assert.throws(()=>checkLicense(dir,{installed:false}),/Source reference version mismatch: fflate/);
  mutate(r=>{r.runtimeSources.fflate.commit='master';});
  assert.throws(()=>sourceEvidence(dir),/Invalid pinned source reference: fflate/);
}));

test('recorded PDFium evidence rejects mismatched wrapper and native artifact references',()=>fixture(dir=>{
  const mutate=fn=>{const p=json(rootDir,'license-policy.json');fn(p.sourceVerification.pdfium);writeFileSync(join(dir,'license-policy.json'),JSON.stringify(p));};
  mutate(p=>{p.wrapperProvenance.subjectSHA512='0'.repeat(128);});
  assert.throws(()=>sourceEvidence(dir),/Wrapper provenance digest mismatch/);
  mutate(p=>{p.wrapperProvenance.sourceCommit='0'.repeat(40);});
  assert.throws(()=>sourceEvidence(dir),/Wrapper provenance source mismatch/);
  mutate(p=>{p.releaseArchiveSHA256='0'.repeat(64);});
  assert.throws(()=>checkLicense(dir,{installed:false}),/Official WASM ZIP evidence mismatch/);
  mutate(p=>{p.wasmEntries['release/node/pdfium.esm.wasm']=p.wasmEntries['release/node/pdfium.std.wasm'];});
  assert.throws(()=>sourceEvidence(dir),/Upstream WASM evidence mismatch/);
  mutate(p=>{p.exactHistoricalBuildConfirmed=true;});
  assert.throws(()=>sourceEvidence(dir),/Historical native source status mismatch/);
}));

test('original PDFium WASM and inline WASM modules cannot be bundled',()=>{
  const bundle=id=>({x:{type:'chunk',modules:{[id]:{}}}});
  assert.throws(()=>checkBrowserModules(bundle('/a/node_modules/@hyzyla/pdfium/dist/pdfium.wasm?url')), /Original PDFium WASM/);
  assert.throws(()=>checkBrowserModules(bundle('/a/node_modules/@hyzyla/pdfium/dist/pdfium.wasm.base64-B7PS-qOK.js')), /Original PDFium WASM/);
  assert.doesNotThrow(()=>checkBrowserModules(bundle('/a/node_modules/.cache/pdf-studio/pdfium-japan1.wasm?url')));
});

test('new unresolved items still produce pending Hub review status',()=>fixture(dir=>{
  edit(dir,'license-policy.json',s=>{const p=JSON.parse(s);p.legalUnresolved=['new review item'];return JSON.stringify(p);});
  const source=sourceEvidence(dir);
  assert.equal(source.status,'pending');
  assert.deepEqual(source.unresolved,['new review item']);
  assert.deepEqual(source.reviewNotes,policy.legalReviewNotes);
}));
