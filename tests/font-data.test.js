// SPDX-License-Identifier: GPL-3.0-or-later
import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,cpSync,readFileSync,writeFileSync,mkdirSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,dirname} from 'node:path';
import {inflateSync} from 'node:zlib';
import {rootDir,json,hash} from '../scripts/license.mjs';
import {checkDataNotices,dataBanner,dataSBOM,checkDataPayload,dataExtractedLicenses,dataRelationships,winAnsiFromWHATWG,replacementEncoding,prepareReplacementEncoding,checkEncodingChunks,replacementPath,reviewedEncodingOptimizer} from '../scripts/font-data.mjs';
const policy=json(rootDir,'license-policy.json');
const replacement=replacementEncoding(rootDir);
const original=json(rootDir,'node_modules/@pdf-lib/standard-fonts/es/all-encodings.compressed.json');
const replacementJS=`const encodings=${JSON.stringify(replacement)};`;
const decode=encoded=>JSON.parse(inflateSync(Buffer.from(encoded,'base64')).toString('utf8'));
function fixture(fn){const dir=mkdtempSync(join(tmpdir(),'pdf-font-data-'));try{for(const f of [...Object.keys(policy.fontDataNotices),'package-lock.json','legal.html']){mkdirSync(dirname(join(dir,f)),{recursive:true});cpSync(join(rootDir,f),join(dir,f));}return fn(dir);}finally{rmSync(dir,{recursive:true,force:true});}}
test('pinned AFM, CMap and encoding notices reflect reviewed evidence',()=>{const inv=checkDataNotices(rootDir,policy);assert.equal(inv.cmaps.filter(x=>x.array.includes('DWord')).length,3);assert.equal(inv.cmaps.filter(x=>x.directMatching===x.entries).length,55);assert.equal(inv.standardFonts.metrics.length,14);assert.equal(dataSBOM(rootDir).find(p=>p.SPDXID==='SPDXRef-Adobe-AFM').licenseDeclared,'APAFML');assert.equal(dataSBOM(rootDir).find(p=>p.SPDXID==='SPDXRef-WinAnsi-Data').licenseConcluded,'NOASSERTION');assert(dataExtractedLicenses(rootDir)[0].extractedText.includes('1991-2011 Unicode'));});
test('source notice tampering is rejected',()=>fixture(dir=>{const f='LICENSES/adobe-afm-MustRead.html';writeFileSync(join(dir,f),'changed');assert.throws(()=>checkDataNotices(dir,policy),/Changed font data notice/);}));
test('payload attribution, original notices and SBOM cannot be omitted',()=>fixture(dir=>{const paths=[...Object.keys(policy.fontDataNotices),'assets/app.js','legal.html','license-index.html'];mkdirSync(join(dir,'assets'));const js=join(dir,'assets/app.js');writeFileSync(js,dataBanner(rootDir)+'\n'+replacementJS);writeFileSync(join(dir,'license-index.html'),Object.keys(policy.fontDataNotices).map(f=>`<a href="${f}">notice</a>`).join(''));const sbom={packages:dataSBOM(rootDir),hasExtractedLicensingInfos:dataExtractedLicenses(rootDir),relationships:dataRelationships()};assert.doesNotThrow(()=>checkDataPayload(rootDir,dir,policy,paths,sbom));writeFileSync(js,'void 0;');assert.throws(()=>checkDataPayload(rootDir,dir,policy,paths,sbom),/Missing font data banner/);writeFileSync(js,dataBanner(rootDir)+'\n'+replacementJS);assert.throws(()=>checkDataPayload(rootDir,dir,policy,paths.filter(f=>f!=='LICENSES/adobe-afm-MustRead.html'),sbom),/Missing font data disclosure/);const f='LICENSES/adobe-afm-MustRead.html';writeFileSync(join(dir,f),'changed');assert.throws(()=>checkDataPayload(rootDir,dir,policy,paths,sbom),/Changed font data disclosure/);cpSync(join(rootDir,f),join(dir,f));sbom.packages.pop();assert.throws(()=>checkDataPayload(rootDir,dir,policy,paths,sbom),/Font data SBOM mismatch/);}));

test('PDFKit glyph names and WHATWG source-code attribution are preserved',()=>{const inv=checkDataNotices(rootDir,policy);assert.equal(inv.standardFonts.pdfkitGlyphNameReview.glyphNameCount,256);assert.equal(inv.standardFonts.pdfkitGlyphNameReview.regeneratedWinAnsiEntries,218);const components=dataSBOM(rootDir);assert.equal(components.find(p=>p.SPDXID==='SPDXRef-PDFKit-WinAnsi-Glyphs').licenseConcluded,'MIT');assert.equal(components.find(p=>p.SPDXID==='SPDXRef-WinAnsi-Data').licenseConcluded,'NOASSERTION');assert(dataBanner(rootDir).includes('Copyright (c) 2014 Devon Govett'));assert(dataRelationships().some(r=>r.spdxElementId==='SPDXRef-WinAnsi-Data'&&r.relatedSpdxElement==='SPDXRef-PDFKit-WinAnsi-Glyphs'));fixture(dir=>{writeFileSync(join(dir,'LICENSES/pdfkit-winansi-license.txt'),'changed');assert.throws(()=>checkDataNotices(dir,policy),/Changed font data notice/);});});


test('WHATWG WinAnsi regeneration is independent and matches every original entry',()=>{
  const map=winAnsiFromWHATWG();
  assert.equal(Object.keys(map).length,218);
  assert.deepEqual(map,decode(original).win1252);
  assert.deepEqual(map[0x20ac],[128,'Euro']);
  assert.deepEqual(map[0x2019],[146,'quoteright']);
  assert.equal(map[0x81],undefined);
  assert.equal(map[0x7f],undefined);
  assert.notEqual(replacement,original);
  assert.deepEqual(decode(replacement),decode(original));
  const component=dataSBOM(rootDir).find(p=>p.SPDXID==='SPDXRef-WinAnsi-Data');
  assert.equal(component.licenseDeclared,'BSD-3-Clause AND MIT');
  assert(dataBanner(rootDir).includes('Copyright © WHATWG'));
});

test('generated module is used instead of the immutable upstream encoding input',()=>{
  const path=prepareReplacementEncoding(rootDir);
  assert.equal(path,join(rootDir,replacementPath));
  assert.equal(JSON.parse(readFileSync(path,'utf8')),replacement);
  assert.equal(json(rootDir,'node_modules/@pdf-lib/standard-fonts/es/all-encodings.compressed.json'),original);
  assert.doesNotThrow(()=>checkEncodingChunks(rootDir,[replacementJS]));
  assert.throws(()=>checkEncodingChunks(rootDir,['void 0;']),/Missing WHATWG replacement/);
  assert.throws(()=>checkEncodingChunks(rootDir,[replacementJS,JSON.stringify(original)]),/Original CP1252 encoding payload/);
});


test('historical CMap attribution and Unicode permission are distributed without claiming historical build proof',()=>{
  const inv=checkDataNotices(rootDir,policy);
  assert.equal(inv.historicalCMapReview.referenceNotices.length,5);
  assert.equal(inv.historicalCMapReview.japanExploratoryUnexplainedEntries,144);
  assert.equal(inv.buildRunReview.runId,34435296619);
  assert.equal(inv.buildRunReview.exactBuildCommitConfirmed,false);
  assert.match(inv.buildRunReview.logStatus,/410/);
  const notice=readFileSync(join(rootDir,'LICENSES/adobe-cmap-resource-notices.txt'),'utf8');
  assert.match(notice,/Copyright 1990-2015 Adobe Systems Incorporated/);
  assert.match(notice,/Original code copyright 2014 Foxit Software Inc/);
  assert.match(notice,/Redistributions in binary form/);
  for(const name of ['symbol','zapfdingbats'])assert(dataBanner(rootDir).includes(readFileSync(join(rootDir,`LICENSES/encoding-${name}-notice.txt`),'utf8')));
  assert.equal(dataSBOM(rootDir).find(p=>p.SPDXID==='SPDXRef-Unicode-Adobe-Mappings').licenseConcluded,'LicenseRef-Unicode-Adobe-Mapping-2011');
  assert(!policy.legalUnresolved.some(x=>x.includes('Japan1')));
  assert.deepEqual(policy.legalUnresolved,[]);
  assert(policy.legalReviewNotes.items.some(x=>x.includes('corresponding source')));
  assert(!policy.legalUnresolved.some(x=>x.includes('derived Unicode Symbol/Zapf')));
});


test('dev dependency optimizer substitutes reviewed encoding and rejects stale or mixed payloads',()=>{
  const path=prepareReplacementEncoding(rootDir);
  const plugin=reviewedEncodingOptimizer(rootDir,path);
  const input='./all-encodings.compressed.json';
  const es=join(rootDir,'node_modules/@pdf-lib/standard-fonts/es/Encoding.js');
  const cjs=join(rootDir,'node_modules/@pdf-lib/standard-fonts/lib/Encoding.js');
  for(const importer of [es,cjs,es.replaceAll('/','\\')])assert.equal(plugin.resolveId(input,importer),path);
  assert.equal(plugin.resolveId(input,join(rootDir,'src/main.js')),null);
  assert.equal(plugin.resolveId('./Helvetica.compressed.json',es),null);
  assert.equal(plugin.resolveId(input,undefined),null);
  const bundle=(code,modules={})=>({'dep.js':{type:'chunk',code,modules}});
  assert.doesNotThrow(()=>plugin.generateBundle({},bundle(replacementJS,{[es]:{},[path]:{}})));
  assert.doesNotThrow(()=>plugin.generateBundle({},bundle('void 0;')));
  assert.throws(()=>plugin.generateBundle({},bundle('void 0;',{[es]:{}})),/Missing WHATWG replacement/);
  assert.throws(()=>plugin.generateBundle({},bundle(JSON.stringify(original))),/Original CP1252 encoding payload/);
  assert.throws(()=>plugin.generateBundle({},bundle(replacementJS+';'+JSON.stringify(original),{[es]:{}})),/Original CP1252 encoding payload/);
  const config=readFileSync(join(rootDir,'vite.config.js'),'utf8');
  assert.match(config,/optimizeDeps:\{force:true,rolldownOptions:\{plugins:\[reviewedEncodingOptimizer\(rootDir,replacement\)\]/);
});
