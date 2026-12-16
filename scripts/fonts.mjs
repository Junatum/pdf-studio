// SPDX-License-Identifier: GPL-3.0-or-later
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
const ids=['FoxitFixed','FoxitFixedBold','FoxitFixedBoldItalic','FoxitFixedItalic','FoxitSans','FoxitSansBold','FoxitSansBoldItalic','FoxitSansItalic','FoxitSerif','FoxitSerifBold','FoxitSerifBoldItalic','FoxitSerifItalic','FoxitSymbol','FoxitDingbats','FoxitSansMM','FoxitSerifMM'];
export const fontNoticePath='LICENSES/pdfium-embedded-fonts.txt';
export const fontInventoryPath='LICENSES/pdfium-font-inventory.json';
const wasmPath='node_modules/@hyzyla/pdfium/dist/pdfium.wasm';
export function checkFonts(root,policy,wasm,{replacement=false}={}){
  const f=policy.embeddedFonts;
  assert.equal(f.inventory,fontInventoryPath);assert.equal(f.notice,fontNoticePath);
  const inventoryBytes=readFileSync(join(root,f.inventory)),notice=readFileSync(join(root,f.notice));
  assert.equal(hash(inventoryBytes),f.inventorySHA256,'Embedded font inventory changed');
  assert.equal(hash(notice),f.noticeSHA256,'Embedded font notice changed');
  const inv=JSON.parse(inventoryBytes);
  assert.equal(inv.schema,1);assert.equal(inv.package,'@hyzyla/pdfium');assert.equal(inv.version,policy.dependencies[inv.package]);
  assert.equal(inv.wasmSHA256,policy.runtimeTrees['node_modules/@hyzyla/pdfium'][wasmPath]);
  assert.equal(inv.referenceLicense,'BSD-3-Clause');assert.equal(inv.reviewStatus,'source-arrays-verified-build-provenance-pending');
  assert.deepEqual(inv.fonts.map(x=>x.id),ids,'Missing or unexpected font inventory entries');
  let end=null;
  for(const font of inv.fonts){
    assert.equal(font.sourceFile,`core/fxge/fontdata/chromefontdata/${font.id}.cpp`);
    assert(Number.isSafeInteger(font.offset)&&font.offset>=0&&Number.isSafeInteger(font.length)&&font.length>0);
    assert(end===null||end===font.offset,'Unexpected embedded font range');end=font.offset+font.length;
    assert(/^[a-f0-9]{64}$/.test(font.sha256));
    if(wasm){assert(end<=wasm.length);assert.equal(hash(wasm.subarray(font.offset,end)),font.sha256,`Embedded font bytes changed: ${font.id}`);}
  }
  if(wasm)assert.equal(hash(wasm),replacement?policy.japan1Replacement.wasmSHA256:inv.wasmSHA256,'Embedded font WASM changed');
  return inv;
}
export function fontSBOM(policy,inv){return {name:'PDFium embedded Foxit substitute fonts',SPDXID:'SPDXRef-PDFium-Embedded-Fonts',versionInfo:`${inv.pdfiumBranch} / ${inv.pdfiumLibRelease}`,downloadLocation:'NOASSERTION',filesAnalyzed:false,licenseConcluded:'BSD-3-Clause',licenseDeclared:'BSD-3-Clause',copyrightText:'Copyright 2014 The PDFium Authors\nOriginal code copyright 2014 Foxit Software Inc. http://www.foxitsoftware.com',comment:`16 identified font programs match the BSD-attributed source arrays at ${inv.matchedSourceCommit}; historical build provenance and other linked data require separate review. Inventory SHA-256: ${policy.embeddedFonts.inventorySHA256}; see ${fontNoticePath} and ${fontInventoryPath}.`};}
// Only read named archive members; never extract an untrusted archive to disk.
export function verifyFontSource(root,policy,archive,review){
  const inv=checkFonts(root,policy);
  assert(review&&typeof review==='object','PDFium font source review required');
  assert(/^[a-f0-9]{40}$/.test(review.commit)&&!/^0+$/.test(review.commit),'Exact PDFium commit required');
  const prefix=review.sourceRoot;
  assert(typeof prefix==='string'&&(prefix==='.'||prefix.split('/').every(x=>/^[A-Za-z0-9._-]+$/.test(x)&&x!=='.'&&x!=='..')),'Unsafe PDFium source archive path');
  assert.equal(review.wasmSHA256,inv.wasmSHA256,'Font review WASM mismatch');
  assert.equal(review.inventorySHA256,policy.embeddedFonts.inventorySHA256,'Font review inventory mismatch');
  assert.equal(review.noticeSHA256,policy.embeddedFonts.noticeSHA256,'Font review notice mismatch');
  const member=path=>{try{return execFileSync('tar',['-xOf',archive,'--',`${prefix}/${path}`],{encoding:'utf8',maxBuffer:4*1024*1024,stdio:['ignore','pipe','pipe']});}catch{throw Error(`Missing/unreadable exact PDFium source: ${path}`);}};
  const license=member('LICENSE');
  // The root license must contain all three BSD conditions and disclaimer.
  const normalized=license.replace(/^\s*\/\/\s?/gm,'').replace(/\s+/g,' ');
  const reference=readFileSync(join(root,fontNoticePath),'utf8').split('// Redistribution and use')[1].split('\n\nReview scope:')[0];
  const terms=('Redistribution and use'+reference).replace(/^\s*\/\/\s?/gm,'').replace(/\s+/g,' ').trim();
  assert(normalized.includes(terms),'Exact PDFium source BSD terms differ; review required');
  for(const font of inv.fonts){
    const source=member(font.sourceFile);
    assert(/Copyright\s+2014\s+(?:The\s+)?PDFium Authors/i.test(source)&&/Original code copyright\s+2014\s+Foxit Software Inc\./i.test(source)&&/BSD-style license/i.test(source),'Missing expected source attribution: '+font.id);
    const re=new RegExp(`\\b(?:k|g_)${font.id}FontData\\s*(?:\\[\\s*\\d+\\s*\\])?\\s*=\\s*\\{\\s*\\{?([\\s\\S]*?)\\}\\s*\\}?\\s*;`);
    const match=source.match(re);assert(match,`Missing font array: ${font.id}`);
    const body=match[1].replace(/\/\*[\s\S]*?\*\//g,'').replace(/\/\/[^\n]*/g,'').trim();
    const tokens=body.split(',').map(x=>x.trim());if(tokens.at(-1)==='')tokens.pop();
    assert(tokens.every(x=>/^0x[0-9a-f]{1,2}$/i.test(x)),`Unrecognized font array encoding: ${font.id}`);
    const bytes=Buffer.from(tokens.map(x=>Number.parseInt(x,16)));
    assert.equal(bytes.length,font.length,`Font source length mismatch: ${font.id}`);
    assert.equal(hash(bytes),font.sha256,`Font source bytes mismatch: ${font.id}`);
  }
  return {commit:review.commit,wasmSHA256:inv.wasmSHA256,inventorySHA256:review.inventorySHA256,noticeSHA256:review.noticeSHA256,matchedFonts:inv.fonts.length};
}
