// SPDX-License-Identifier: GPL-3.0-or-later
import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,cpSync,readFileSync,writeFileSync,mkdirSync,rmSync,symlinkSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,dirname} from 'node:path';
import {execFileSync} from 'node:child_process';
import {rootDir,checkLicense,checkBrowserModules,json,hash} from '../scripts/license.mjs';
import {sourceEvidence,requiredReview,release,packageMode,checkPackage} from '../scripts/release.mjs';
import {checkFonts,fontNoticePath,fontInventoryPath} from '../scripts/fonts.mjs';
import {writeArtifacts} from '../scripts/build.mjs';
import {dataBanner} from '../scripts/font-data.mjs';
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
  assert.equal(sourceEvidence(dir).status,'pending');const {doc,save,manifest}=evidenceFixture(dir);const version=doc.version,sha=doc.sha256;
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
test('artifact writer verifies reviewed PDFium payload, generates legal files and blocks pending publication',()=>{const d=mkdtempSync(join(tmpdir(),'pdf-artifacts-'));try{mkdirSync(join(d,'assets'));writeFileSync(join(d,'index.html'),'synthetic Vite output for artifact contract only');writeFileSync(join(d,'assets/app.js'),dataBanner(rootDir)+'\nvoid 0;');cpSync(join(rootDir,'node_modules/@hyzyla/pdfium/dist/pdfium.wasm'),join(d,'assets/pdfium.wasm'));writeArtifacts(rootDir,d,null);assert.equal(release(rootDir,d,null,{qa:true}).status,'pending');assert.throws(()=>release(rootDir,d,null),/Public release blocked/);assert.throws(()=>checkPackage(rootDir,d,{}),/Public release blocked/);assert.equal(checkPackage(rootDir,d,{PDF_STUDIO_QA:'1'}).status,'pending');assert.throws(()=>checkPackage(rootDir,d,{PDF_STUDIO_SOURCE_MANIFEST:'/not-used.json'}),/Rebuild with reviewed source evidence/);const source=execFileSync('tar',['-tzf',join(d,'source.tar.gz')],{encoding:'utf8'}).trim().split('\n').sort();assert.deepEqual(source,[...policy.sourceFiles].sort());for(const path of policy.sourceFiles)assert.deepEqual(execFileSync('tar',['-xOzf',join(d,'source.tar.gz'),path]),readFileSync(join(rootDir,path)));assert.match(readFileSync(join(d,'legal.html'),'utf8'),new RegExp(`v${json(rootDir,'package.json').version.replaceAll('.','\\.')}`));assert.match(readFileSync(join(d,'license-index.html'),'utf8'),/pdfium-third-party/);assert.equal(json(d,'sbom.spdx.json').packages.find(p=>p.name==='PDFium').versionInfo,'chromium/8046');const sbom=json(d,'sbom.spdx.json');assert.equal(sbom.packages.find(p=>p.SPDXID==='SPDXRef-PDFium-Embedded-Fonts').licenseDeclared,'BSD-3-Clause');assert.match(readFileSync(join(d,'legal.html'),'utf8'),/pdfium-embedded-fonts/);const notice=join(d,fontNoticePath);writeFileSync(notice,'tampered');const entry=sbom.files.find(f=>f.fileName==='./'+fontNoticePath);for(const c of entry.checksums)c.checksumValue=hash(readFileSync(notice),c.algorithm.toLowerCase());writeFileSync(join(d,'sbom.spdx.json'),JSON.stringify(sbom));assert.throws(()=>release(rootDir,d,null,{qa:true}),/Changed embedded font disclosure/);cpSync(join(rootDir,fontNoticePath),notice);for(const c of entry.checksums)c.checksumValue=hash(readFileSync(notice),c.algorithm.toLowerCase());writeFileSync(join(d,'sbom.spdx.json'),JSON.stringify(sbom));const fontIndex=sbom.packages.findIndex(p=>p.SPDXID==='SPDXRef-PDFium-Embedded-Fonts');const fontComponent=sbom.packages.splice(fontIndex,1)[0];writeFileSync(join(d,'sbom.spdx.json'),JSON.stringify(sbom));assert.throws(()=>release(rootDir,d,null,{qa:true}),/Embedded font SBOM mismatch/);sbom.packages.splice(fontIndex,0,fontComponent);writeFileSync(join(d,'sbom.spdx.json'),JSON.stringify(sbom));writeFileSync(join(d,'assets/pdfium.wasm'),'changed');assert.throws(()=>release(rootDir,d,null,{qa:true}),/Payload hash mismatch/);}finally{rmSync(d,{recursive:true,force:true});}});

test('SDK packaging defaults to release and allows explicit private QA only',()=>{
  assert.throws(()=>packageMode({}),/Public release blocked/);
  assert.throws(()=>packageMode({PDF_STUDIO_RELEASE:'0'}),/Public release blocked/);
  assert.throws(()=>packageMode({PDF_STUDIO_QA:'0'}),/Public release blocked/);
  assert.throws(()=>packageMode({PDF_STUDIO_QA:'yes'}),/Invalid/);
  assert.throws(()=>packageMode({PDF_STUDIO_RELEASE:'1',PDF_STUDIO_QA:'1'}),/Conflicting/);
  assert.throws(()=>packageMode({PDF_STUDIO_QA:'1',PDF_STUDIO_SOURCE_MANIFEST:'/a.json'}),/must not carry/);
  assert.deepEqual(packageMode({PDF_STUDIO_QA:'1'}),{qa:true,manifest:undefined});
  assert.deepEqual(packageMode({PDF_STUDIO_SOURCE_MANIFEST:'/a.json'}),{qa:false,manifest:'/a.json'});
  const make=readFileSync(join(rootDir,'Makefile'),'utf8');
  assert.match(make,/--package-preflight\n\t.*npm ci/);
  assert.equal(make.match(/--package-check/g)?.length,2);
});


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
    mkdirSync(join(d,'assets'));writeFileSync(join(d,'index.html'),'fixture');writeFileSync(join(d,'assets/app.js'),dataBanner(rootDir)+'\nvoid 0;');
    cpSync(join(rootDir,'node_modules/@hyzyla/pdfium/dist/pdfium.wasm'),join(d,'assets/pdfium.wasm'));
    writeArtifacts(rootDir,d,null);
    const sbom=json(d,'sbom.spdx.json');
    for(const f of Object.keys(policy.licenseFiles))assert.deepEqual(readFileSync(join(d,f)),readFileSync(join(rootDir,f)));
    const file='LICENSES/pdf-lib.txt';edit(d,file,s=>s+'modified');
    const entry=sbom.files.find(f=>f.fileName==='./'+file);
    for(const c of entry.checksums)c.checksumValue=hash(readFileSync(join(d,file)),c.algorithm.toLowerCase());
    writeFileSync(join(d,'sbom.spdx.json'),JSON.stringify(sbom));
    assert.throws(()=>release(rootDir,d,null,{qa:true}),/Changed distributed LICENSES file/);
  }finally{rmSync(d,{recursive:true,force:true});}
});

test('release documents reflect package version, evidence schema and initial device scope',()=>{
  const pkg=json(rootDir,'package.json');
  const read=name=>readFileSync(join(rootDir,name),'utf8');
  const readme=read('README.md'),qa=read('QA.md'),development=read('DEVELOPMENT.md');
  assert(readme.includes('`'+pkg.version+'`'));
  assert(readme.includes('`'+pkg.version+'-r1`'));
  assert(read('CHANGELOG.md').startsWith('# Changelog\n\n## '+pkg.version+'\n'));
  const manifest=JSON.parse(development.match(/```json\n([\s\S]*?)\n```/)[1]);
  assert.equal(manifest.version,pkg.version);
  assert.deepEqual(Object.keys(manifest.review).sort(),[...requiredReview].sort());
  assert(Object.values(manifest.review).every(value=>value===false));
  for(const model of ['ipTIME AX3000SM','ipTIME AX3000SE','ipTIME A3004T','Xiaomi AX3000T']){
    assert(readme.includes(model));assert(qa.includes('| '+model+' | Included |'));assert(development.includes(model));
  }
  assert(qa.includes('| GL-MT300N-V2 | Excluded |'));
  assert(qa.includes('Publication gate (separate from functional QA)'));
});
