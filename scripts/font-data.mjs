// SPDX-License-Identifier: GPL-3.0-or-later
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
export const bannerPath='LICENSES/font-data-banner.txt';
export const inventoryPath='LICENSES/font-data-inventory.json';
const sha=b=>createHash('sha256').update(b).digest('hex');
const text=(root,path)=>readFileSync(join(root,path),'utf8');
const noticePaths=['adobe-afm-license.txt','adobe-afm-MustRead.html','adobe-afm-copyrights.txt','adobe-cmap-license.txt','adobe-mapping-license.txt','adobe-cmap-resource-notices.txt','encoding-symbol-notice.txt','encoding-zapfdingbats-notice.txt','encoding-win1252-notice.txt','pdfkit-winansi-license.txt','font-data-banner.txt','font-data-inventory.json'].map(f=>'LICENSES/'+f);
export function dataBanner(root){
  const value=text(root,bannerPath);assert(!value.includes('*/'),'Unsafe attribution comment');return '/*!\n'+value+'*/';
}
export function checkDataNotices(root,policy){
  assert.deepEqual(Object.keys(policy.fontDataNotices).sort(),[...noticePaths].sort(),'Missing font data notice policy');
  for(const [f,expected] of Object.entries(policy.fontDataNotices))assert.equal(sha(readFileSync(join(root,f))),expected,`Changed font data notice: ${f}`);
  const inv=JSON.parse(text(root,inventoryPath));
  assert.equal(inv.wasmSHA256,policy.runtimeTrees['node_modules/@hyzyla/pdfium']['node_modules/@hyzyla/pdfium/dist/pdfium.wasm']);
  assert.equal(inv.cmaps.length,60);assert.equal(new Set(inv.cmaps.map(x=>x.array)).size,60);
  assert(inv.cmaps.every(x=>x.memoryOffset>=0&&x.archiveOffset>=0));
  assert.equal(inv.standardFonts.metrics.length,14);assert.deepEqual(inv.standardFonts.encodings.map(e=>e.name).sort(),['symbol','win1252','zapfdingbats']);
  const reviewed=inv.standardFonts.pdfkitGlyphNameReview;
  assert.equal(reviewed.commit,'83f5f7243172a017adcf6a7faa5547c55982c57b');
  assert.equal(reviewed.license,'MIT');assert.equal(reviewed.glyphNameCount,256);assert.equal(reviewed.allGlyphNamesMatch,true);
  assert.equal(reviewed.regeneratedWinAnsiEntries,218);assert.equal(reviewed.regeneratedWinAnsiMatchesNpm,true);
  assert.equal(reviewed.licenseSHA256,sha(readFileSync(join(root,'LICENSES/pdfkit-winansi-license.txt'))));
  assert(text(root,bannerPath).includes(text(root,'LICENSES/pdfkit-winansi-license.txt')),'Missing PDFKit MIT notice in JS banner');
  const lock=JSON.parse(text(root,'package-lock.json'));assert.equal(inv.standardFonts.npmIntegrity,lock.packages['node_modules/@pdf-lib/standard-fonts'].integrity);
  return inv;
}
export function dataSBOM(root){
  const inv=JSON.parse(text(root,inventoryPath));
  const common={downloadLocation:'NOASSERTION',filesAnalyzed:false,licenseConcluded:'NOASSERTION'};
  return [
    {...common,name:'Adobe Core 14 AFM-derived metrics',SPDXID:'SPDXRef-Adobe-AFM',versionInfo:'@pdf-lib/standard-fonts 1.0.0',licenseDeclared:'APAFML',licenseConcluded:'APAFML',copyrightText:inv.standardFonts.metrics.flatMap(m=>m.copyright).join('\n'),comment:'14 metric datasets matched to supplied AFM sources. Original MustRead and notices are shipped; transformed data is attributed in JS. Final distribution review is separate.'},
    {...common,name:'PDFium embedded Adobe CMap and CID-to-Unicode data',SPDXID:'SPDXRef-Adobe-CMap',versionInfo:'chromium/8046 candidate source',licenseDeclared:'BSD-3-Clause',copyrightText:'Copyright 2014 The PDFium Authors; original code copyright 2014 Foxit Software Inc.\n'+[...new Set(inv.cmaps.flatMap(x=>x.adobeCopyright))].join('\n'),comment:'60 arrays match supplied PDFium source and WASM; 55 directly match current Adobe tables. Exact historic Adobe data origin remains pending.'},
    {...common,name:'Unicode Adobe Symbol and Zapf Dingbats mappings',SPDXID:'SPDXRef-Unicode-Adobe-Mappings',versionInfo:'2011-07-12',licenseDeclared:'LicenseRef-Unicode-Adobe-Mapping-2011',copyrightText:'Copyright (c) 1991-2011 Unicode, Inc. All Rights reserved.',comment:'Source-specific permission is preserved. Transformed data review remains pending.'},
    {...common,name:'CP1252 and PDFKit WinAnsi glyph names',SPDXID:'SPDXRef-WinAnsi-Data',versionInfo:'CP1252 2.01; PDFKit 83f5f7243172a017adcf6a7faa5547c55982c57b',licenseDeclared:'NOASSERTION',copyrightText:'NOASSERTION',comment:'218 mappings regenerated exactly. PDFKit glyph names are separately attributed under MIT; CP1252 and combined-data redistribution remain pending.'},
    {...common,name:'PDFKit WinAnsi glyph-name list',SPDXID:'SPDXRef-PDFKit-WinAnsi-Glyphs',versionInfo:inv.standardFonts.pdfkitGlyphNameReview.commit,downloadLocation:'https://github.com/foliojs/pdfkit/tree/'+inv.standardFonts.pdfkitGlyphNameReview.commit,licenseDeclared:'MIT',licenseConcluded:'MIT',copyrightText:inv.standardFonts.pdfkitGlyphNameReview.copyright,comment:'256 glyph names matched to exact PDFKit source; only the glyph-name list, not the PDFKit library, is incorporated in derived WinAnsi data.'}
  ];
}
export function dataExtractedLicenses(root){
  const notice=text(root,'LICENSES/encoding-symbol-notice.txt');const start=notice.indexOf('#  Copyright (c)');const end=notice.indexOf('#  attached.',start);assert(start>=0&&end>start);return [{licenseId:'LicenseRef-Unicode-Adobe-Mapping-2011',name:'Unicode Adobe mapping notice (2011)',extractedText:notice.slice(start,end+'#  attached.'.length).split('\n').map(l=>l.replace(/^#\s?/, '')).join('\n'),seeAlsos:['https://www.unicode.org/Public/MAPPINGS/VENDORS/ADOBE/symbol.txt','https://www.unicode.org/Public/MAPPINGS/VENDORS/ADOBE/zdingbat.txt']}];
}
export function dataRelationships(){return [
  {spdxElementId:'SPDXRef-PDFium-0',relationshipType:'CONTAINS',relatedSpdxElement:'SPDXRef-Adobe-CMap'},
  {spdxElementId:'SPDXRef-WinAnsi-Data',relationshipType:'CONTAINS',relatedSpdxElement:'SPDXRef-PDFKit-WinAnsi-Glyphs'},
  ...['SPDXRef-Adobe-AFM','SPDXRef-Unicode-Adobe-Mappings','SPDXRef-WinAnsi-Data'].map(id=>({spdxElementId:'SPDXRef-Dependency-1',relationshipType:'CONTAINS',relatedSpdxElement:id}))
];}
export function checkDataPayload(root,dist,policy,paths,sbom){
  const banner=dataBanner(root);
  const chunks=paths.filter(f=>/^assets\/.*\.(?:js|mjs)$/.test(f));assert(chunks.length,'Missing JS payload for font data attribution');
  for(const f of chunks)assert(text(dist,f).includes(banner),`Missing font data banner: ${f}`);
  for(const f of noticePaths){assert(paths.includes(f),`Missing font data disclosure: ${f}`);assert.equal(sha(readFileSync(join(dist,f))),policy.fontDataNotices[f],`Changed font data disclosure: ${f}`);assert(text(dist,'license-index.html').includes(`href="${f}"`),`Missing font data index link: ${f}`);}
  for(const f of ['LICENSES/adobe-afm-MustRead.html','LICENSES/adobe-cmap-resource-notices.txt','LICENSES/pdfkit-winansi-license.txt',inventoryPath])assert(text(dist,'legal.html').includes(`href="${f}"`),`Missing font data license link: ${f}`);
  for(const expected of dataSBOM(root))assert.deepEqual(sbom.packages.filter(p=>p.SPDXID===expected.SPDXID),[expected],`Font data SBOM mismatch: ${expected.SPDXID}`);
  assert.deepEqual(sbom.hasExtractedLicensingInfos,dataExtractedLicenses(root),'Font data extracted license mismatch');
  for(const expected of dataRelationships())assert(sbom.relationships.some(r=>Object.keys(expected).every(k=>r[k]===expected[k])),`Missing font data SBOM relationship: ${expected.relatedSpdxElement}`);
}
