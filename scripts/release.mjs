// SPDX-License-Identifier: GPL-3.0-or-later
import assert from 'node:assert/strict';
import {readFileSync,statSync} from 'node:fs';
import {join,resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {rootDir,hash,json,files,checkLicense,canonical,checkLicenseDirectory,checkSourceVerification,runtime} from './license.mjs';
import {checkFonts,fontSBOM,verifyFontSource,fontNoticePath,fontInventoryPath} from './fonts.mjs';
import {checkDataPayload} from './font-data.mjs';
export const requiredReview=['pdfium-exact-source-and-wasm-build-inputs','pdfium-complete-embedded-fonts-and-data-notices','pdfium-permissive-runtime-license-review','pdf-lib-and-all-runtime-preferred-source','embedded-metrics-and-all-other-notices','adobe-afm-modified-data-notices','adobe-cmap-historical-source-and-notices','unicode-and-winansi-encoding-redistribution','source-access-and-installation-information'];
// These are navigation references, not an assertion of complete corresponding source.
function sourceReferences(root){
  const data=json(root,'LICENSES/font-data-inventory.json');
  const lock=json(root,'package-lock.json');
  const {runtimeSources,...recordedVerification}=checkSourceVerification(root,json(root,'license-policy.json'),lock);
  return {
    authoredArchive:'source.tar.gz',authoredArchiveHashIndex:'frontend-provenance.json',
    japan1Replacement:data.japan1Replacement,recordedVerification,
    noticeIndex:'license-index.html',pdfiumComponentNotices:'LICENSES/pdfium-third-party.md',
    upstreamReferences:[
      {component:'PDFium',commit:data.pdfiumCandidateSourceCommit,status:'candidate-source-not-historical-build-proof',url:`https://pdfium.googlesource.com/pdfium/+/${data.pdfiumCandidateSourceCommit}`},
      {component:'pdfium-lib',commit:data.buildRunReview.headSha,status:'release-build-recipe',url:`https://github.com/paulocoutinhox/pdfium-lib/tree/${data.buildRunReview.headSha}`},
      ...runtime.map(component=>{const {version,repository,commit,status}=runtimeSources[component];return {component,version,commit,status,url:`${repository}/tree/${commit}`};}),
      {component:'PDFKit glyph names',commit:'83f5f7243172a017adcf6a7faa5547c55982c57b',status:'matched-glyph-name-reference',url:'https://github.com/foliojs/pdfkit/tree/83f5f7243172a017adcf6a7faa5547c55982c57b'},
      {component:'Adobe CMap reference',commit:data.repositories['cmap-resources'].commit,status:'reference-not-exact-historical-input',url:`https://github.com/adobe-type-tools/cmap-resources/tree/${data.repositories['cmap-resources'].commit}`},
      {component:'Adobe Japan1 replacement source',commit:data.japan1Replacement.sourceCommit,status:'exact-replacement-data-source',url:`https://github.com/adobe-type-tools/mapping-resources-pdf/blob/${data.japan1Replacement.sourceCommit}/pdf2unicode/Adobe-Japan1-UCS2`},
      {component:'Adobe mapping reference',commit:data.repositories['mapping-resources-pdf'].commit,status:'reference-not-exact-historical-input',url:`https://github.com/adobe-type-tools/mapping-resources-pdf/tree/${data.repositories['mapping-resources-pdf'].commit}`},
      {component:'WHATWG Windows-1252',status:'mapping-reference',url:'https://encoding.spec.whatwg.org/index-windows-1252.txt'},
      {component:'Unicode Symbol',status:'mapping-reference',url:'https://www.unicode.org/Public/MAPPINGS/VENDORS/ADOBE/symbol.txt'},
      {component:'Unicode Zapf Dingbats',status:'mapping-reference',url:'https://www.unicode.org/Public/MAPPINGS/VENDORS/ADOBE/zdingbat.txt'}
    ],
    npmBuildInputs:runtime.map(name=>{const {version,resolved,integrity}=lock.packages[`node_modules/${name}`];return {name,version,url:resolved,integrity};}),
    scope:'Reference URLs and locked npm archives are not a verified complete corresponding-source offer. See the original notices and recorded nonblocking review notes.'
  };
}
export function sourceEvidence(root=rootDir,manifest){
  const {version}=json(root,'package.json');
  if(!manifest){
    const {legalUnresolved:unresolved,legalReviewNotes:reviewNotes}=json(root,'license-policy.json');
    const revision=readFileSync(join(root,'Makefile'),'utf8').match(/^PKG_RELEASE:=([1-9][0-9]*)$/m)?.[1];
    assert(revision,'Missing package revision');
    return {version,packageVersion:`${version}-r${revision}`,status:unresolved.length?'pending':'hub-review',message:'Final publication requires Hub review of licenses and corresponding source.',unresolved,reviewNotes,sourceReferences:sourceReferences(root)};
  }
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
  const wasm=actual.filter(f=>f.endsWith('.wasm'));assert.equal(wasm.length,1,'Expected exactly one PDFium WASM');assert.equal(hash(readFileSync(join(dist,wasm[0]))),policy.japan1Replacement.wasmSHA256,'Changed PDFium WASM');
  const inv=checkFonts(root,policy,readFileSync(join(dist,wasm[0])),{replacement:true});
  const provenance=json(dist,'frontend-provenance.json');
  assert.equal(provenance.pdfiumWasmSHA256,policy.japan1Replacement.wasmSHA256);
  assert.deepEqual(provenance.pdfiumJapan1Replacement,policy.japan1Replacement);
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
  assert.deepEqual(source,sourceEvidence(root),'Source review status differs from checked-in policy');
  return source;
}
// Build/package integrity is distinct from the existing Hub publication review.
export function release(root=rootDir,dist=join(root,'dist')){
  return checkPayload(root,dist);
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const args=process.argv.slice(2);
  if(args.length===2&&args[0]==='--source-evidence'){
    console.log(JSON.stringify(sourceEvidence(rootDir,args[1]),null,2));
  }else{
    assert.equal(args.length,0,'Unknown release argument');
    release();
    console.log('Package integrity checked; publication requires Hub review');
  }
}
