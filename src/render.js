// SPDX-License-Identifier: GPL-3.0-or-later
import {PDFiumWorkerClient} from '@hyzyla/pdfium/worker';
import wasmUrl from '../node_modules/.cache/pdf-studio/pdfium-japan1.wasm?url';
import {angle,dimensions,LIMITS} from './model.js';
let clientPromise;
let openDocuments=0;
// UI operations are serialized by job(). Keep one worker per workspace and
// terminate it after the last document is closed to reclaim WASM memory.
async function getClient(){
  if(!clientPromise)clientPromise=PDFiumWorkerClient.spawn({wasmUrl:new URL(wasmUrl,document.baseURI).href}).catch(error=>{clientPromise=undefined;throw error;});
  return clientPromise;
}
async function releaseClient(client){
  if(openDocuments===0){clientPromise=undefined;await client.destroy();}
}
export async function openPdf(bytes){
  const client=await getClient();
  let doc;
  try{doc=await client.loadDocument(bytes.slice());openDocuments++;}
  catch(error){await releaseClient(client).catch(()=>{});throw error;}
  let closed=false;
  return {
    getPageCount:()=>doc.getPageCount(),
    getPage:index=>doc.getPage(index),
    async destroy(){if(closed)return;closed=true;try{await doc.destroy();}finally{openDocuments--;await releaseClient(client);}}
  };
}
function rotatedCanvas(image,width,height,rotation){
  const canvas=document.createElement('canvas');const r=angle(rotation);
  canvas.width=r%180?height:width;canvas.height=r%180?width:height;
  const ctx=canvas.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);
  ctx.translate(canvas.width/2,canvas.height/2);ctx.rotate(r*Math.PI/180);
  ctx.drawImage(image,-width/2,-height/2,width,height);return canvas;
}
export async function canvasFor(page,source,target=1400,max=LIMITS.pixels){
  if(source.kind==='pdf'){
    const p=await source.view.getPage(page.index);let raw;
    try{
      // PDFium's page dimensions already include the original PDF rotation.
      const {originalWidth:w,originalHeight:h}=await p.getOriginalSize();
      const d=dimensions(w,h,target/Math.max(w,h),max);
      const result=await p.render({width:d.width,height:d.height,scale:1,colorSpace:'RGBA',transparent:false,renderFormFields:false});
      if(result.width!==d.width||result.height!==d.height||result.data.length!==d.width*d.height*4)throw Error('image');
      raw=document.createElement('canvas');raw.width=d.width;raw.height=d.height;
      raw.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(result.data.buffer,result.data.byteOffset,result.data.byteLength),d.width,d.height),0,0);
      if(!angle(page.rotation)){const canvas=raw;raw=undefined;return canvas;}
      return rotatedCanvas(raw,d.width,d.height,page.rotation);
    }finally{if(raw)raw.width=raw.height=0;await p.close();}
  }
  const img=await createImageBitmap(new Blob([source.bytes],{type:source.mime}));
  try{const d=dimensions(img.width,img.height,target/Math.max(img.width,img.height),max);return rotatedCanvas(img,d.width,d.height,page.rotation);}finally{img.close();}
}
export async function imageBytes(canvas,mime){try{const blob=await new Promise((ok,fail)=>canvas.toBlob(b=>b?ok(b):fail(Error('image')),mime,.92));return new Uint8Array(await blob.arrayBuffer());}finally{canvas.width=canvas.height=0;}}
