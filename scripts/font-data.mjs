// SPDX-License-Identifier: GPL-3.0-or-later
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,mkdirSync,writeFileSync} from 'node:fs';
import {join,dirname} from 'node:path';
import {inflateSync,deflateSync} from 'node:zlib';
export const bannerPath='LICENSES/font-data-banner.txt';
export const inventoryPath='LICENSES/font-data-inventory.json';
const sha=b=>createHash('sha256').update(b).digest('hex');
const text=(root,path)=>readFileSync(join(root,path),'utf8');
const noticePaths=['adobe-afm-license.txt','adobe-afm-MustRead.html','adobe-afm-copyrights.txt','adobe-cmap-license.txt','adobe-mapping-license.txt','adobe-japan1-notice.txt','adobe-cmap-resource-notices.txt','encoding-symbol-notice.txt','encoding-zapfdingbats-notice.txt','encoding-whatwg-notice.txt','pdfkit-winansi-license.txt','font-data-banner.txt','font-data-inventory.json'].map(f=>'LICENSES/'+f);
// WHATWG Windows-1252 index (2024-09-18), incorporated into source code.
// Copyright © WHATWG (Apple, Google, Mozilla, Microsoft). BSD-3-Clause.
// PDFKit glyph names: Copyright (c) 2014 Devon Govett. MIT.
// Full terms: LICENSES/encoding-whatwg-notice.txt and pdfkit-winansi-license.txt.
const windows1252High=[0x20AC,0x0081,0x201A,0x0192,0x201E,0x2026,0x2020,0x2021,0x02C6,0x2030,0x0160,0x2039,0x0152,0x008D,0x017D,0x008F,0x0090,0x2018,0x2019,0x201C,0x201D,0x2022,0x2013,0x2014,0x02DC,0x2122,0x0161,0x203A,0x0153,0x009D,0x017E,0x0178];
const glyphNames=`.notdef .notdef .notdef .notdef .notdef .notdef .notdef .notdef
.notdef .notdef .notdef .notdef .notdef .notdef .notdef .notdef
.notdef .notdef .notdef .notdef .notdef .notdef .notdef .notdef
.notdef .notdef .notdef .notdef .notdef .notdef .notdef .notdef
space exclam quotedbl numbersign dollar percent ampersand quotesingle
parenleft parenright asterisk plus comma hyphen period slash
zero one two three four five six seven
eight nine colon semicolon less equal greater question
at A B C D E F G
H I J K L M N O
P Q R S T U V W
X Y Z bracketleft backslash bracketright asciicircum underscore
grave a b c d e f g
h i j k l m n o
p q r s t u v w
x y z braceleft bar braceright asciitilde .notdef
Euro .notdef quotesinglbase florin quotedblbase ellipsis dagger daggerdbl
circumflex perthousand Scaron guilsinglleft OE .notdef Zcaron .notdef
.notdef quoteleft quoteright quotedblleft quotedblright bullet endash emdash
tilde trademark scaron guilsinglright oe .notdef zcaron ydieresis
space exclamdown cent sterling currency yen brokenbar section
dieresis copyright ordfeminine guillemotleft logicalnot hyphen registered macron
degree plusminus twosuperior threesuperior acute mu paragraph periodcentered
cedilla onesuperior ordmasculine guillemotright onequarter onehalf threequarters questiondown
Agrave Aacute Acircumflex Atilde Adieresis Aring AE Ccedilla
Egrave Eacute Ecircumflex Edieresis Igrave Iacute Icircumflex Idieresis
Eth Ntilde Ograve Oacute Ocircumflex Otilde Odieresis multiply
Oslash Ugrave Uacute Ucircumflex Udieresis Yacute Thorn germandbls
agrave aacute acircumflex atilde adieresis aring ae ccedilla
egrave eacute ecircumflex edieresis igrave iacute icircumflex idieresis
eth ntilde ograve oacute ocircumflex otilde odieresis divide
oslash ugrave uacute ucircumflex udieresis yacute thorn ydieresis`.split(/\s+/);
export const replacementPath='node_modules/.cache/pdf-studio/standard-fonts-encodings.json';
export function winAnsiFromWHATWG(){
  const mappings={};
  for(const [byte,name] of glyphNames.entries()){
    if(name==='.notdef')continue;
    const point=byte>=128&&byte<160?windows1252High[byte-128]:byte;
    mappings[point]=[byte,name];
  }
  return mappings;
}
function decodeEncodings(encoded){return JSON.parse(inflateSync(Buffer.from(encoded,'base64')).toString('utf8'));}
function upstreamEncoding(root,kind){return JSON.parse(text(root,`node_modules/@pdf-lib/standard-fonts/${kind}/all-encodings.compressed.json`));}
export function replacementEncoding(root){
  const inv=JSON.parse(text(root,inventoryPath)).standardFonts.winAnsiReplacement;
  const original=upstreamEncoding(root,'es');
  assert.equal(upstreamEncoding(root,'lib'),original,'Different upstream encoding copies');
  assert.equal(sha(original),inv.originalEncodedSHA256,'Changed original encoding input');
  const {symbol,zapfdingbats,win1252:oldWinAnsi}=decodeEncodings(original);
  const win1252=winAnsiFromWHATWG();
  assert.deepEqual(win1252,oldWinAnsi,'WHATWG replacement changes WinAnsi semantics');
  // Only Symbol and Zapf Dingbats are carried over. WinAnsi is generated above.
  const encoded=deflateSync(Buffer.from(JSON.stringify({symbol,zapfdingbats,win1252})),{level:0}).toString('base64');
  assert.notEqual(encoded,original,'Original compressed payload must not be shipped');
  assert.equal(sha(encoded),inv.replacementEncodedSHA256,'Changed replacement encoding payload');
  return encoded;
}
export function prepareReplacementEncoding(root){
  const path=join(root,replacementPath);
  const encoded=replacementEncoding(root);
  mkdirSync(dirname(path),{recursive:true});
  writeFileSync(path,JSON.stringify(encoded)+'\n');
  return path;
}
// Check emitted JS, not just the lock or source attribution. Require the new
// compressed payload and reject the old payload even if accidentally bundled.
export function checkEncodingChunks(root,chunks,{requireReplacement=true}={}){
  const inv=JSON.parse(text(root,inventoryPath)).standardFonts.winAnsiReplacement;
  const candidates=chunks.flatMap(code=>code.match(/[A-Za-z0-9+/=]{100,}/g)||[]).map(sha);
  assert(!candidates.includes(inv.originalEncodedSHA256),'Original CP1252 encoding payload in JS');
  if(requireReplacement)assert(candidates.includes(inv.replacementEncodedSHA256),'Missing WHATWG replacement encoding in JS');
}

const isStandardEncodingModule=id=>/\/node_modules\/@pdf-lib\/standard-fonts\/(?:es|lib)\/Encoding\.js$/.test(id.replaceAll('\\','/'));
// Vite's dependency optimizer is a separate Rolldown invocation. Its own
// resolver must replace the relative import before the immutable npm input
// is read; a production resolve.alias alone does not cover this invocation.
export function reviewedEncodingOptimizer(root,replacement){
  assert.equal(replacement,join(root,replacementPath));
  return {
    name:'reviewed-standard-fonts-optimizer',
    resolveId(source,importer){
      if(source==='./all-encodings.compressed.json'&&importer&&isStandardEncodingModule(importer))return replacement;
      return null;
    },
    generateBundle(_options,bundle){
      const chunks=Object.values(bundle).filter(item=>item.type==='chunk');
      const requiresReplacement=chunks.some(chunk=>Object.keys(chunk.modules).some(id=>isStandardEncodingModule(id)||id.replaceAll('\\','/').endsWith('/'+replacementPath)));
      // A batch containing only unrelated dependencies need not include the
      // regenerated data, but no optimizer output may contain the old data.
      checkEncodingChunks(root,chunks.map(chunk=>chunk.code),{requireReplacement:requiresReplacement});
    }
  };
}

export function dataBanner(root){
  const value=text(root,bannerPath);assert(!value.includes('*/'),'Unsafe attribution comment');return '/*!\n'+value+'*/';
}
export function checkDataNotices(root,policy){
  assert.deepEqual(Object.keys(policy.fontDataNotices).sort(),[...noticePaths].sort(),'Missing font data notice policy');
  for(const [f,expected] of Object.entries(policy.fontDataNotices))assert.equal(sha(readFileSync(join(root,f))),expected,`Changed font data notice: ${f}`);
  const inv=JSON.parse(text(root,inventoryPath));
  assert.equal(inv.wasmSHA256,policy.runtimeTrees['node_modules/@hyzyla/pdfium']['node_modules/@hyzyla/pdfium/dist/pdfium.wasm']);
  assert.deepEqual(inv.japan1Replacement,policy.japan1Replacement);
  assert.equal(inv.cmaps.length,60);assert.equal(new Set(inv.cmaps.map(x=>x.array)).size,60);
  assert(inv.cmaps.every(x=>x.memoryOffset>=0&&x.archiveOffset>=0));
  assert.equal(inv.standardFonts.metrics.length,14);assert.deepEqual(inv.standardFonts.encodings.map(e=>e.name).sort(),['symbol','win1252','zapfdingbats']);
  const reviewed=inv.standardFonts.pdfkitGlyphNameReview;
  assert.equal(reviewed.commit,'83f5f7243172a017adcf6a7faa5547c55982c57b');
  assert.equal(reviewed.license,'MIT');assert.equal(reviewed.glyphNameCount,256);assert.equal(reviewed.allGlyphNamesMatch,true);
  assert.equal(reviewed.regeneratedWinAnsiEntries,218);assert.equal(reviewed.regeneratedWinAnsiMatchesNpm,true);
  assert.equal(reviewed.licenseSHA256,sha(readFileSync(join(root,'LICENSES/pdfkit-winansi-license.txt'))));
  assert(text(root,bannerPath).includes(text(root,'LICENSES/pdfkit-winansi-license.txt')),'Missing PDFKit MIT notice in JS banner');
  const replacement=inv.standardFonts.winAnsiReplacement;
  assert.equal(sha(JSON.stringify(glyphNames)),reviewed.glyphNamesSHA256,'Changed PDFKit glyph names');
  assert.equal(replacement.indexIdentifier,'e56d49d9176e9a412283cf29ac9bd613f5620462f2a080a84eceaf974cfa18b7');
  assert.equal(replacement.license,'BSD-3-Clause');
  assert.equal(Object.keys(winAnsiFromWHATWG()).length,218);
  assert.equal(replacement.noticeSHA256,sha(readFileSync(join(root,'LICENSES/encoding-whatwg-notice.txt'))));
  assert(text(root,bannerPath).includes(text(root,'LICENSES/encoding-whatwg-notice.txt')),'Missing WHATWG notice in JS banner');
  for(const name of ['symbol','zapfdingbats'])assert(text(root,bannerPath).includes(text(root,`LICENSES/encoding-${name}-notice.txt`)),`Missing Unicode source notice in JS banner: ${name}`);
  assert.equal(inv.historicalCMapReview.directReferenceArrays,56);
  assert.equal(inv.historicalCMapReview.inferredNormalizationArrays,3);
  assert.equal(inv.historicalCMapReview.japanExploratoryUnexplainedEntries,144);
  assert.equal(inv.buildRunReview.exactBuildCommitConfirmed,false);
  const lock=JSON.parse(text(root,'package-lock.json'));assert.equal(inv.standardFonts.npmIntegrity,lock.packages['node_modules/@pdf-lib/standard-fonts'].integrity);
  return inv;
}
export function dataSBOM(root){
  const inv=JSON.parse(text(root,inventoryPath));
  const common={downloadLocation:'NOASSERTION',filesAnalyzed:false,licenseConcluded:'NOASSERTION'};
  return [
    {...common,name:'Adobe Core 14 AFM-derived metrics',SPDXID:'SPDXRef-Adobe-AFM',versionInfo:'@pdf-lib/standard-fonts 1.0.0',licenseDeclared:'APAFML',licenseConcluded:'APAFML',copyrightText:inv.standardFonts.metrics.flatMap(m=>m.copyright).join('\n'),comment:'14 metric datasets matched to supplied AFM sources. Original MustRead and notices are shipped; transformed data is attributed in JS. Final distribution review is separate.'},
    {...common,name:'PDFium embedded Adobe CMap and CID-to-Unicode data',SPDXID:'SPDXRef-Adobe-CMap',versionInfo:'chromium/8046 candidate source',licenseDeclared:'BSD-3-Clause',copyrightText:'Copyright 2014 The PDFium Authors; original code copyright 2014 Foxit Software Inc.\n'+[...new Set(inv.cmaps.flatMap(x=>x.adobeCopyright))].join('\n'),comment:'The original input has 60 verified arrays; the delivered WASM retains 59 and replaces the Japan1 CID-to-Unicode table with independently generated Adobe 10.002 data. The other upstream build inputs remain under review.'},
    {...common,name:'Adobe Japan1 CID-to-Unicode replacement',SPDXID:'SPDXRef-Adobe-Japan1-Replacement',versionInfo:'10.002',downloadLocation:`https://github.com/adobe-type-tools/mapping-resources-pdf/blob/${inv.japan1Replacement.sourceCommit}/pdf2unicode/Adobe-Japan1-UCS2`,licenseDeclared:'BSD-3-Clause',licenseConcluded:'BSD-3-Clause',copyrightText:'Copyright 1990-2023 Adobe. All rights reserved.',comment:'15444 entries independently generated from the pinned official source. Single BMP and BMP variation bases are retained; other mappings use zero fallback. Only this WASM data table changes; no native rebuild is claimed.'},
    {...common,name:'Unicode Adobe Symbol and Zapf Dingbats mappings',SPDXID:'SPDXRef-Unicode-Adobe-Mappings',versionInfo:'2011-07-12',licenseDeclared:'LicenseRef-Unicode-Adobe-Mapping-2011',licenseConcluded:'LicenseRef-Unicode-Adobe-Mapping-2011',copyrightText:'Copyright (c) 1991-2011 Unicode, Inc. All Rights reserved.',comment:'The 2011 file-specific permission covers Unicode-supporting products and copies in any form with the notice attached. Original notices are preserved in LICENSES and JS; overall publication review remains separate.'},
    {...common,name:'WHATWG Windows-1252 and PDFKit WinAnsi glyph names',SPDXID:'SPDXRef-WinAnsi-Data',versionInfo:'WHATWG 2024-09-18; PDFKit 83f5f7243172a017adcf6a7faa5547c55982c57b',downloadLocation:inv.standardFonts.winAnsiReplacement.source,licenseDeclared:'BSD-3-Clause AND MIT',copyrightText:'Copyright © WHATWG (Apple, Google, Mozilla, Microsoft).\nCopyright (c) 2014 Devon Govett',comment:'218 mappings regenerated from WHATWG source-code implementation and PDFKit glyph names. Original npm CP1252 mapping is not bundled; final Hub review remains separate.'},
    {...common,name:'PDFKit WinAnsi glyph-name list',SPDXID:'SPDXRef-PDFKit-WinAnsi-Glyphs',versionInfo:inv.standardFonts.pdfkitGlyphNameReview.commit,downloadLocation:'https://github.com/foliojs/pdfkit/tree/'+inv.standardFonts.pdfkitGlyphNameReview.commit,licenseDeclared:'MIT',licenseConcluded:'MIT',copyrightText:inv.standardFonts.pdfkitGlyphNameReview.copyright,comment:'256 glyph names matched to exact PDFKit source; only the glyph-name list, not the PDFKit library, is incorporated in derived WinAnsi data.'}
  ];
}
export function dataExtractedLicenses(root){
  const notice=text(root,'LICENSES/encoding-symbol-notice.txt');const start=notice.indexOf('#  Copyright (c)');const end=notice.indexOf('#  attached.',start);assert(start>=0&&end>start);return [{licenseId:'LicenseRef-Unicode-Adobe-Mapping-2011',name:'Unicode Adobe mapping notice (2011)',extractedText:notice.slice(start,end+'#  attached.'.length).split('\n').map(l=>l.replace(/^#\s?/, '')).join('\n'),seeAlsos:['https://www.unicode.org/Public/MAPPINGS/VENDORS/ADOBE/symbol.txt','https://www.unicode.org/Public/MAPPINGS/VENDORS/ADOBE/zdingbat.txt']}];
}
export function dataRelationships(){return [
  {spdxElementId:'SPDXRef-PDFium-0',relationshipType:'CONTAINS',relatedSpdxElement:'SPDXRef-Adobe-CMap'},
  {spdxElementId:'SPDXRef-Adobe-CMap',relationshipType:'CONTAINS',relatedSpdxElement:'SPDXRef-Adobe-Japan1-Replacement'},
  {spdxElementId:'SPDXRef-WinAnsi-Data',relationshipType:'CONTAINS',relatedSpdxElement:'SPDXRef-PDFKit-WinAnsi-Glyphs'},
  ...['SPDXRef-Adobe-AFM','SPDXRef-Unicode-Adobe-Mappings','SPDXRef-WinAnsi-Data'].map(id=>({spdxElementId:'SPDXRef-Dependency-1',relationshipType:'CONTAINS',relatedSpdxElement:id}))
];}
export function checkDataPayload(root,dist,policy,paths,sbom){
  const banner=dataBanner(root);
  const chunks=paths.filter(f=>/^assets\/.*\.(?:js|mjs)$/.test(f));assert(chunks.length,'Missing JS payload for font data attribution');
  for(const f of chunks)assert(text(dist,f).includes(banner),`Missing font data banner: ${f}`);
  checkEncodingChunks(root,chunks.map(f=>text(dist,f)));
  for(const f of noticePaths){assert(paths.includes(f),`Missing font data disclosure: ${f}`);assert.equal(sha(readFileSync(join(dist,f))),policy.fontDataNotices[f],`Changed font data disclosure: ${f}`);assert(text(dist,'license-index.html').includes(`href="${f}"`),`Missing font data index link: ${f}`);}
  for(const f of ['LICENSES/adobe-afm-MustRead.html','LICENSES/adobe-cmap-resource-notices.txt','LICENSES/adobe-japan1-notice.txt','LICENSES/pdfkit-winansi-license.txt','LICENSES/encoding-whatwg-notice.txt','LICENSES/encoding-symbol-notice.txt','LICENSES/encoding-zapfdingbats-notice.txt',inventoryPath])assert(text(dist,'legal.html').includes(`href="${f}"`),`Missing font data license link: ${f}`);
  for(const expected of dataSBOM(root))assert.deepEqual(sbom.packages.filter(p=>p.SPDXID===expected.SPDXID),[expected],`Font data SBOM mismatch: ${expected.SPDXID}`);
  assert.deepEqual(sbom.hasExtractedLicensingInfos,dataExtractedLicenses(root),'Font data extracted license mismatch');
  for(const expected of dataRelationships())assert(sbom.relationships.some(r=>Object.keys(expected).every(k=>r[k]===expected[k])),`Missing font data SBOM relationship: ${expected.relatedSpdxElement}`);
}
