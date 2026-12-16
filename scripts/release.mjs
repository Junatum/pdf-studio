// SPDX-License-Identifier: GPL-3.0-or-later
import assert from 'node:assert/strict';
import {readFileSync,statSync} from 'node:fs';
import {join,resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {rootDir,hash,json,files,checkLicense,canonical,checkLicenseDirectory} from './license.mjs';
import {checkFonts,fontSBOM,verifyFontSource,fontNoticePath,fontInventoryPath} from './fonts.mjs';
import {checkDataPayload} from './font-data.mjs';
export const requiredReview=['pdfium-exact-source-and-wasm-build-inputs','pdfium-complete-embedded-fonts-and-data-notices','pdfium-permissive-runtime-license-review','pdf-lib-and-all-runtime-preferred-source','embedded-metrics-and-all-other-notices','adobe-afm-modified-data-notices','adobe-cmap-historical-source-and-notices','unicode-and-winansi-encoding-redistribution','source-access-and-installation-information'];
export function sourceEvidence(root=rootDir,manifest){
  const {version}=json(root,'package.json');
  if(!manifest)return {version,status:'pending',message:'QA build: third-party corresponding source and installation information must be reviewed before publication.'};
  const doc=JSON.parse(readFileSync(manifest,'utf8'));
  assert.equal(doc.version,version,'Wrong release evidence version');
  assert(typeof doc.reviewer==='string'&&doc.reviewer.trim(),'Reviewer required');
  assert(typeof doc.reviewedAt==='string'&&Number.isFinite(Date.parse(doc.reviewedAt)),'Review date required');
  assert(typeof doc.archive==='string'&&doc.archive.trim(),'Source archive required');
  assert(/^[a-f0-9]{64}$/.test(doc.sha256),'SHA-256 required');
  const url=new URL(doc.url);assert(url.protocol==='https:'&&!url.username&&!url.password&&!url.search&&!url.hash,'Public HTTPS source URL required');
  assert.deepEqual(Object.keys(doc.review).sort(),[...requiredReview].sort(),'Missing/unexpected review items');
  for(const key of requiredReview)assert.equal(doc.review[key],true,`Pending review: ${key}`);
  const archive=resolve(dirname(manifest),doc.archive);assert(statSync(archive).isFile(),'Source archive must be a file');
  assert.equal(hash(readFileSync(archive)),doc.sha256,'Source archive checksum mismatch');
  const fontReview=verifyFontSource(root,json(root,'license-policy.json'),archive,doc.pdfiumFontReview);
  return {version,status:'reviewed',url:url.href,sha256:doc.sha256,reviewedAt:doc.reviewedAt,coverage:[...requiredReview],pdfiumFontReview:fontReview};
}
export function checkPayload(root=rootDir,dist=join(root,'dist')){
  const {pkg,policy}=checkLicense(root,{installed:false});
  const sbom=json(dist,'sbom.spdx.json');assert.equal(sbom.spdxVersion,'SPDX-2.3');assert.equal(sbom.name,`pdf-studio-${pkg.version}`);
  const actual=files(dist).filter(f=>f!=='sbom.spdx.json');
  assert.deepEqual(sbom.files.map(f=>f.fileName.slice(2)).sort(),actual,'Payload mismatch');
  for(const f of sbom.files){const path=f.fileName.slice(2);assert(actual.includes(path));const bytes=readFileSync(join(dist,path));for(const alg of ['SHA1','SHA256'])assert.equal(f.checksums.find(c=>c.algorithm===alg)?.checksumValue,hash(bytes,alg.toLowerCase()),`Payload hash mismatch: ${path}`);}
  for(const f of ['index.html','legal.html','legal.css','license-index.html','source.tar.gz','source-release.json','frontend-lock.json','frontend-provenance.json','THIRD_PARTY_NOTICES.txt',...Object.keys(policy.licenseFiles)])assert(actual.includes(f),`Missing ${f}`);
  const wasm=actual.filter(f=>f.endsWith('.wasm'));assert.equal(wasm.length,1,'Expected exactly one PDFium WASM');assert.equal(hash(readFileSync(join(dist,wasm[0]))),policy.runtimeTrees['node_modules/@hyzyla/pdfium']['node_modules/@hyzyla/pdfium/dist/pdfium.wasm'],'Changed PDFium WASM');
  const inv=checkFonts(root,policy,readFileSync(join(dist,wasm[0])));
  for(const f of [fontNoticePath,fontInventoryPath]){assert(actual.includes(f),`Missing embedded font disclosure: ${f}`);assert.deepEqual(readFileSync(join(dist,f)),readFileSync(join(root,f)),`Changed embedded font disclosure: ${f}`);assert(readFileSync(join(dist,'legal.html'),'utf8').includes(`href="${f}"`),`Missing font license link: ${f}`);assert(readFileSync(join(dist,'license-index.html'),'utf8').includes(`href="${f}"`),`Missing font license index link: ${f}`);}
  assert.equal(hash(readFileSync(join(dist,'THIRD_PARTY_NOTICES.txt'))),hash(readFileSync(join(root,'THIRD_PARTY_NOTICES.md'))),'Changed third-party notices');
  // Compare every distributed license file to the checked-in, pinned source.
  const licensePaths=checkLicenseDirectory(root,policy);
  assert.deepEqual(actual.filter(f=>f.startsWith('LICENSES/')).sort(),licensePaths,'Payload LICENSES inventory differs');
  for(const f of licensePaths){
    assert.deepEqual(readFileSync(join(dist,f)),readFileSync(join(root,f)),`Changed distributed LICENSES file: ${f}`);
    assert(readFileSync(join(dist,'license-index.html'),'utf8').includes(`href="${f}"`),`Missing LICENSES index link: ${f}`);
  }
  assert.deepEqual(sbom.packages.filter(p=>p.SPDXID==='SPDXRef-PDFium-Embedded-Fonts'),[fontSBOM(policy,inv)],'Embedded font SBOM mismatch');
  assert(sbom.relationships.some(r=>r.spdxElementId==='SPDXRef-PDFium-0'&&r.relationshipType==='CONTAINS'&&r.relatedSpdxElement==='SPDXRef-PDFium-Embedded-Fonts'),'Missing embedded font SBOM relationship');
  assert.equal(hash(readFileSync(join(dist,'frontend-lock.json'))),hash(readFileSync(join(root,'package-lock.json'))));
  assert.equal(hash(readFileSync(join(dist,'source.tar.gz'))),json(dist,'frontend-provenance.json').sourceSHA256);
  checkDataPayload(root,dist,policy,actual,sbom);
  const source=json(dist,'source-release.json');assert.equal(source.version,pkg.version);
  assert.equal(source.status,json(dist,'frontend-provenance.json').sourceStatus);
  return source;
}
export function release(root=rootDir,dist=join(root,'dist'),manifest=process.env.PDF_STUDIO_SOURCE_MANIFEST,{qa=false}={}){
  const actual=checkPayload(root,dist);
  if(!qa){assert(manifest,'Public release blocked: PDF_STUDIO_SOURCE_MANIFEST is required');assert.equal(actual.status,'reviewed','Rebuild with reviewed source evidence');assert.equal(canonical(actual),canonical(sourceEvidence(root,manifest)),'Release evidence differs from packaged source index');}
  return actual;
}
// SDK packaging is release-by-default. QA is explicitly opt-in and must
// never be promoted into a public channel by the publishing pipeline.
export function packageMode(env=process.env){
  const releaseFlag=env.PDF_STUDIO_RELEASE??'';
  const qaFlag=env.PDF_STUDIO_QA??'';
  assert(['','0','1'].includes(releaseFlag),'Invalid PDF_STUDIO_RELEASE flag');
  assert(['','0','1'].includes(qaFlag),'Invalid PDF_STUDIO_QA flag');
  assert(!(releaseFlag==='1'&&qaFlag==='1'),'Conflicting release and QA flags');
  const manifest=env.PDF_STUDIO_SOURCE_MANIFEST;
  if(qaFlag==='1'){
    assert(!manifest,'QA packaging must not carry a release manifest');
    return {qa:true,manifest:undefined};
  }
  assert(typeof manifest==='string'&&manifest.trim(),'Public release blocked: PDF_STUDIO_SOURCE_MANIFEST is required (use PDF_STUDIO_QA=1 for private QA only)');
  return {qa:false,manifest};
}
export function checkPackage(root=rootDir,dist=join(root,'dist'),env=process.env){
  const {qa,manifest}=packageMode(env);
  const result=release(root,dist,manifest,{qa});
  if(qa)assert.equal(result.status,'pending','QA package must contain a pending source index');
  return result;
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const args=process.argv.slice(2);
  assert(args.length<=1&&args.every(x=>['--qa','--package-preflight','--package-check'].includes(x)),'Unknown release argument');
  if(args[0]==='--package-preflight'){
    const {qa,manifest}=packageMode();
    if(!qa)sourceEvidence(rootDir,manifest);
    console.log(qa?'Private QA packaging requested; not for publication':'Release source evidence preflight passed');
  }else if(args[0]==='--package-check'){
    const result=checkPackage();
    console.log(result.status==='pending'?'Private QA package only; not for publication':'Release payload and evidence checked; final publisher review still required');
  }else{
    const qa=args[0]==='--qa';
    release(rootDir,join(rootDir,'dist'),process.env.PDF_STUDIO_SOURCE_MANIFEST,{qa});
    console.log(qa?'QA payload verified; not approved for publication':'Release evidence and payload hashes checked; final publisher review still required');
  }
}
