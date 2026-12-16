// SPDX-License-Identifier: GPL-3.0-or-later
import test from 'node:test';
import assert from 'node:assert/strict';
import {PDFDocument,degrees,rgb,StandardFonts} from 'pdf-lib';
import {PDFiumLibrary} from '@hyzyla/pdfium';
import {readFile} from 'node:fs/promises';
const wasm=await readFile(new URL('../node_modules/@hyzyla/pdfium/dist/pdfium.wasm',import.meta.url));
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
