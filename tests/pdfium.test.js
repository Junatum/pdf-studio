// SPDX-License-Identifier: GPL-3.0-or-later
import test from 'node:test';
import assert from 'node:assert/strict';
import {PDFDocument,degrees,rgb,StandardFonts,PDFName,PDFString} from 'pdf-lib';
import {PDFiumLibrary} from '@hyzyla/pdfium';
import {readFile} from 'node:fs/promises';
import {rootDir,json,hash} from '../scripts/license.mjs';
import {replacementWasm,replaceJapan1,wasmDataMemory,adobeTable,nativeJapan1Include} from '../scripts/japan1.mjs';
import {inspectWasmResponse} from './wasm-response.js';
const policy=json(rootDir,'license-policy.json');
const upstream=await readFile(new URL('../node_modules/@hyzyla/pdfium/dist/pdfium.wasm',import.meta.url));
const official=await readFile(new URL('../scripts/adobe-japan1.cmap',import.meta.url));
const wasm=replacementWasm(rootDir,policy);
test('actual PDFium WASM renders page colors and respects original PDF rotation',async()=>{
  const lib=await PDFiumLibrary.init({wasmBinary:wasm});
  try{
    const pdf=await PDFDocument.create();
    const p=pdf.addPage([100,200]);p.drawRectangle({x:0,y:0,width:100,height:200,color:rgb(1,0,0)});
    const rotated=pdf.addPage([100,200]);rotated.setRotation(degrees(90));
    rotated.drawText('PDF Studio',{x:10,y:30,font:await pdf.embedFont(StandardFonts.Helvetica),size:12});
    const bytes=await pdf.save();const doc=await lib.loadDocument(bytes);
    try{
      assert.equal(doc.getPageCount(),2);
      const page=doc.getPage(0);
      try{const rendered=await page.render({width:50,height:100,scale:1,colorSpace:'RGBA'});assert.equal(rendered.data.length,50*100*4);assert.deepEqual([...rendered.data.slice(0,4)],[255,0,0,255]);}finally{page.close();}
      const second=doc.getPage(1);
      try{assert.deepEqual(second.getOriginalSize(),{originalWidth:200,originalHeight:100});assert.match(second.getText(),/PDF Studio/);}finally{second.close();}
    }finally{doc.destroy();}
    const reopened=await lib.loadDocument(bytes);assert.equal(reopened.getPageCount(),2);reopened.destroy();
    await assert.rejects(lib.loadDocument(new Uint8Array([1,2,3])));
  }finally{lib.destroy();}
});

test('official Japan1 replaces only the original table in the actual WASM',()=>{
  const r=policy.japan1Replacement, {table,stats}=adobeTable(official);
  assert.deepEqual(stats,r.stats);assert.equal(hash(table),r.tableSHA256);
  const before=wasmDataMemory(upstream),after=wasmDataMemory(wasm);
  assert.equal(hash(before.subarray(r.memoryOffset,r.memoryOffset+table.length)),r.originalTableSHA256);
  assert.deepEqual(after.subarray(r.memoryOffset,r.memoryOffset+table.length),table);
  assert.notDeepEqual(before,after);table.copy(before,r.memoryOffset);assert.deepEqual(before,after);
  const inv=json(rootDir,'LICENSES/font-data-inventory.json');
  for(const a of inv.cmaps.filter(a=>a.array!=='kJapan1CID2Unicode_4'))assert.equal(hash(after.subarray(a.memoryOffset,a.memoryOffset+a.bytes)),a.dataSHA256,a.array);
  assert.equal(hash(wasm),r.wasmSHA256);assert(WebAssembly.validate(wasm));
  assert.throws(()=>replaceJapan1(wasm,official),/Unreviewed upstream/);
  assert.throws(()=>replaceJapan1(upstream,Buffer.concat([official,Buffer.from('x')])),/Changed official/);
});

// A synthetic CID font without a ToUnicode stream exercises PDFium's actual
// CID-to-Unicode fallback rather than the PDF library's own Unicode conversion.
async function cidPDF(ordering,base,cids){
  const doc=await PDFDocument.create(),page=doc.addPage([300,100]),ctx=doc.context;
  const fd=ctx.register(ctx.obj({Type:'FontDescriptor',FontName:base,Flags:4,FontBBox:[-100,-200,1000,900],ItalicAngle:0,Ascent:880,Descent:-120,CapHeight:700,StemV:80}));
  const cid=ctx.register(ctx.obj({Type:'Font',Subtype:'CIDFontType2',BaseFont:base,CIDSystemInfo:{Registry:PDFString.of('Adobe'),Ordering:PDFString.of(ordering),Supplement:4},FontDescriptor:fd,DW:1000,CIDToGIDMap:'Identity'}));
  const font=ctx.register(ctx.obj({Type:'Font',Subtype:'Type0',BaseFont:base,Encoding:'Identity-H',DescendantFonts:[cid]}));
  page.node.setFontDictionary(PDFName.of('F1'),font);
  page.node.addContentStream(ctx.register(ctx.flateStream(`BT /F1 24 Tf 20 50 Td <${cids.map(n=>n.toString(16).padStart(4,'0')).join('')}> Tj ET`)));
  return doc.save();
}
async function renderCID(binary,bytes){
  const lib=await PDFiumLibrary.init({wasmBinary:binary});
  try{const doc=await lib.loadDocument(bytes);try{const page=doc.getPage(0);try{const rendered=await page.render({width:300,height:100,scale:1,colorSpace:'RGBA'});return {text:page.getText(),pixels:Buffer.from(rendered.data)};}finally{page.close();}}finally{doc.destroy();}}finally{lib.destroy();}
}
test('actual Japan1 CID fallback uses official mappings; Korea1, GB1 and CNS1 controls are unchanged',async()=>{
  const cids=[1,34,394,395,580,665];const bytes=await cidPDF('Japan1','HeiseiMin-W3',cids);
  const old=await renderCID(upstream,bytes),updated=await renderCID(wasm,bytes);
  assert.equal(old.text,' Aカケと～');assert.equal(updated.text,' Aヵヶじ〜');
  assert.equal(updated.pixels.length,300*100*4);assert(updated.pixels.some(x=>x!==255));
  for(const [ordering,base] of [['Korea1','HYSMyeongJo-Medium'],['GB1','STSong-Light'],['CNS1','MSung-Light']]){
    const control=await cidPDF(ordering,base,[1,34,100,394,1000]);
    assert.deepEqual(await renderCID(wasm,control),await renderCID(upstream,control),ordering);
  }
});
test('native source generator and browser asset point to the same replacement',async()=>{
  const include=nativeJapan1Include(official);const values=[...include.matchAll(/0x([0-9A-F]{4})/g)].map(m=>parseInt(m[1],16));
  const table=Buffer.alloc(values.length*2);values.forEach((v,i)=>table.writeUInt16LE(v,i*2));
  assert.equal(hash(table),policy.japan1Replacement.tableSHA256);assert.match(include,/Copyright 1990-2023 Adobe/);
  const render=await readFile(new URL('../src/render.js',import.meta.url),'utf8');assert(render.includes('../node_modules/.cache/pdf-studio/pdfium-japan1.wasm?url'));assert(!render.includes('@hyzyla/pdfium/pdfium.wasm?url'));
});


test('WASM network verification distinguishes only the reviewed Vite URL module from binary responses',()=>{
  const expected=policy.japan1Replacement.wasmSHA256;
  const base='http://127.0.0.1:5173';
  const path='/node_modules/.cache/pdf-studio/pdfium-japan1.wasm';
  const moduleURL=base+path+'?import&url';
  const module=Buffer.from(`export default "${path}";\n//# sourceMappingURL=example`);
  const js='text/javascript; charset=utf-8';
  assert.equal(inspectWasmResponse(moduleURL,js,module,expected),null);
  assert.equal(inspectWasmResponse(base+path+'?t=123','application/wasm',wasm,expected),expected);
  assert.equal(inspectWasmResponse(base+'/assets/pdfium-japan1-test.wasm','application/wasm',wasm,expected),expected);
  assert.throws(()=>inspectWasmResponse(moduleURL,js,upstream,expected),/Unreviewed WASM binary/);
  assert.throws(()=>inspectWasmResponse(base+'/node_modules/@hyzyla/pdfium/dist/pdfium.wasm','application/wasm',upstream,expected),/Unreviewed WASM binary/);
  assert.throws(()=>inspectWasmResponse(base+path,js,module,expected),/Unexpected non-WASM response/);
  assert.throws(()=>inspectWasmResponse(moduleURL,'application/wasm',module,expected),/Invalid Vite asset module content type/);
  assert.throws(()=>inspectWasmResponse(moduleURL,js,Buffer.from('export default "/node_modules/@hyzyla/pdfium/dist/pdfium.wasm"'),expected),/Unexpected WASM URL module target/);
  assert.throws(()=>inspectWasmResponse(moduleURL,js,Buffer.from(`export default "https://example.com${path}"`),expected),/Unexpected WASM URL module target/);
  assert.throws(()=>inspectWasmResponse(moduleURL,js,Buffer.from('invalid'),expected),/Invalid Vite WASM URL module/);
});
