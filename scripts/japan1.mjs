// SPDX-License-Identifier: GPL-3.0-or-later
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync, mkdirSync, writeFileSync} from 'node:fs';
import {join, dirname} from 'node:path';
import {fileURLToPath} from 'node:url';

export const upstreamWasmPath='node_modules/@hyzyla/pdfium/dist/pdfium.wasm';
export const japan1WasmPath='node_modules/.cache/pdf-studio/pdfium-japan1.wasm';
export const adobePath='scripts/adobe-japan1.cmap';
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const count=15444;
const address=1003040;
const upstreamHash='beeaf5bbff216d555fecec7cd486072838c4632a2272d31b52ef1fd05008fe7c';
const originalTableHash='ee47b35622c5c7e4bd23e04fa9968a37c7c09ff01f6ce8547c80de7641f803ed';
const adobeHash='6a9693361647a37996312cc57071bb79f8c06411207be7c730a83fda1254cd82';
const decoder=new TextDecoder('utf-16be',{fatal:true,ignoreBOM:true});

// This parser deliberately accepts only the forms used by the pinned Adobe resource.
// A future resource revision is a new review, not an automatic update.
export function adobeTable(raw){
  assert.equal(sha(raw),adobeHash,'Changed official Adobe Japan1 source');
  const source=raw.toString('ascii');
  const entries=new Map();
  function add(cid,value){
    assert(Number.isInteger(cid)&&cid>=0&&cid<=23059&&!entries.has(cid),'Invalid or duplicate Adobe CID');
    assert(/^(?:[0-9a-f]{4})+$/i.test(value),'Invalid UTF-16BE mapping');
    entries.set(cid,[...decoder.decode(Buffer.from(value,'hex'))].map(c=>c.codePointAt(0)));
  }
  const blocks=[...source.matchAll(/^(\d+) begin(bfchar|bfrange)\r?\n([\s\S]*?)^end\2\s*$/gm)];
  assert.equal(blocks.length,(source.match(/\bbegin(?:bfchar|bfrange)\b/g)||[]).length,'Unsupported Adobe mapping block');
  for(const [,n,kind,body] of blocks){
    const lines=body.trim().split(/\r?\n/);assert.equal(lines.length,Number(n),'Incorrect mapping block length');
    for(const line of lines){
      const match=line.match(kind==='bfchar'?/^<([0-9a-f]{4})>\s+<([0-9a-f]+)>\s*$/i:/^<([0-9a-f]{4})>\s+<([0-9a-f]{4})>\s+<([0-9a-f]+)>\s*$/i);
      assert(match,'Unsupported Adobe mapping line');
      if(kind==='bfchar'){add(parseInt(match[1],16),match[2]);continue;}
      const first=parseInt(match[1],16),last=parseInt(match[2],16),hex=match[3];
      assert(last>=first&&last<=23059);
      for(let cid=first;cid<=last;cid++){
        const value=(BigInt('0x'+hex)+BigInt(cid-first)).toString(16).padStart(hex.length,'0');
        assert.equal(value.length,hex.length);add(cid,value);
      }
    }
  }
  assert.equal(entries.size,23060,'Incomplete Adobe Japan1 map');
  const table=Buffer.alloc(count*2),stats={singleBMP:0,variationBaseBMP:0,unrepresentable:0};
  for(let cid=0;cid<count;cid++){
    const values=entries.get(cid);assert(values,'Missing Adobe CID');
    const bmp=values[0]<=0xffff;
    const variation=values.length>1&&values.slice(1).every(v=>(v>=0xfe00&&v<=0xfe0f)||(v>=0xe0100&&v<=0xe01ef));
    if(bmp&&values.length===1){stats.singleBMP++;table.writeUInt16LE(values[0],cid*2);}
    else if(bmp&&variation){stats.variationBaseBMP++;table.writeUInt16LE(values[0],cid*2);}
    else stats.unrepresentable++; // zero is PDFium's unavailable CID fallback; do not truncate surrogate pairs or ligatures.
  }
  return {table,stats};
}

function readLEB(bytes,pos,signed=false){
  let value=0,shift=0;
  for(let i=0;i<5;i++){
    assert(pos<bytes.length,'Truncated WASM LEB');const b=bytes[pos++];value+=(b&127)*2**shift;shift+=7;
    if(!(b&128)){if(signed&&(b&64))value-=2**shift;assert(Number.isSafeInteger(value));return [value,pos];}
  }
  throw Error('Invalid WASM LEB');
}
function leb(n){assert(Number.isSafeInteger(n)&&n>=0);const b=[];do{let v=n%128;n=Math.floor(n/128);b.push(v|(n?128:0));}while(n);return Buffer.from(b);}
function sections(wasm){
  assert(wasm.subarray(0,8).equals(Buffer.from([0,97,115,109,1,0,0,0])),'Invalid WASM header');
  let p=8;const result=[];
  while(p<wasm.length){const start=p,id=wasm[p++];let size;[size,p]=readLEB(wasm,p);const end=p+size;assert(end<=wasm.length,'Truncated WASM section');result.push({id,start,p,end});p=end;}
  assert.equal(result.filter(s=>s.id===11).length,1,'Expected one WASM data section');return result;
}
function dataSegments(wasm,section){
  let p=section.p,n;[n,p]=readLEB(wasm,p);const segments=[];let last=0;
  for(let i=0;i<n;i++){
    const start=p;let flags,offset,size;[flags,p]=readLEB(wasm,p);assert.equal(flags,0,'Expected active memory-0 segments');
    assert.equal(wasm[p++],0x41);[offset,p]=readLEB(wasm,p,true);assert.equal(wasm[p++],0x0b);
    const prefix=wasm.subarray(start,p);[size,p]=readLEB(wasm,p);assert(p+size<=section.end&&offset>=last,'Overlapping/truncated WASM data');
    segments.push({offset,prefix,bytes:wasm.subarray(p,p+size)});p+=size;last=offset+size;
  }
  assert.equal(p,section.end);return segments;
}
export function wasmDataMemory(wasm){
  const section=sections(wasm).find(s=>s.id===11),segments=dataSegments(wasm,section);
  const last=segments.at(-1);assert(last&&last.offset+last.bytes.length<=16*1024*1024);
  const memory=Buffer.alloc(last.offset+last.bytes.length);for(const s of segments)s.bytes.copy(memory,s.offset);return memory;
}

// Replace only the initializer bytes of one identified table in the exact upstream
// WASM. Preserve segment count/addresses and every non-data section. No C++ rebuild
// is claimed; this intentionally leaves the upstream code and unknown build inputs intact.
export function replaceJapan1(wasm,raw){
  assert.equal(sha(wasm),upstreamHash,'Unreviewed upstream PDFium WASM');
  const {table,stats}=adobeTable(raw);const end=address+table.length;
  const oldMemory=wasmDataMemory(wasm);
  assert.equal(sha(oldMemory.subarray(address,end)),originalTableHash,'Original Japan1 table mismatch');
  const section=sections(wasm).find(s=>s.id===11),segments=dataSegments(wasm,section);
  assert.equal(segments.length,3294);
  const encoded=[leb(segments.length)];
  for(const [i,s] of segments.entries()){
    const stop=s.offset+s.bytes.length,next=segments[i+1]?.offset??stop;
    // Fill implicit zero gaps only inside the table, while preserving all existing bytes outside it.
    const expandedEnd=Math.max(stop,Math.min(next,end));
    if(s.offset>=end||expandedEnd<=address){encoded.push(s.prefix,leb(s.bytes.length),s.bytes);continue;}
    const bytes=Buffer.alloc(expandedEnd-s.offset);s.bytes.copy(bytes);
    const from=Math.max(s.offset,address),to=Math.min(expandedEnd,end);
    if(from<to)table.copy(bytes,from-s.offset,from-address,to-address);
    encoded.push(s.prefix,leb(bytes.length),bytes);
  }
  const body=Buffer.concat(encoded),result=Buffer.concat([wasm.subarray(0,section.start),Buffer.from([11]),leb(body.length),body,wasm.subarray(section.end)]);
  const expected=Buffer.from(oldMemory);table.copy(expected,address);
  assert(wasmDataMemory(result).equals(expected),'WASM memory differs outside replacement table');
  const after=sections(result).find(s=>s.id===11);assert(wasm.subarray(0,section.start).equals(result.subarray(0,after.start))&&wasm.subarray(section.end).equals(result.subarray(after.end)),'WASM code/other sections changed');
  assert(WebAssembly.validate(result),'Invalid replacement WASM');
  return {wasm:result,table,stats};
}
export function nativeJapan1Include(raw){
  const {table}=adobeTable(raw);
  const notice=raw.toString('ascii').split(/\r?\n/).filter(l=>l.startsWith('%%Copyright:')).map(l=>'//'+l.slice('%%Copyright:'.length).trimEnd()).join('\n');
  const values=Array.from({length:count},(_,i)=>'0x'+table.readUInt16LE(i*2).toString(16).toUpperCase().padStart(4,'0'));
  const rows=[];for(let i=0;i<values.length;i+=9)rows.push('    '+values.slice(i,i+9).join(', ')+',');
  return '// Copyright 2014 The PDFium Authors\n// Use of this source code is governed by a BSD-style license that can be\n// found in the LICENSE file.\n\n// Original code copyright 2014 Foxit Software Inc. http://www.foxitsoftware.com\n// Replaced with independently generated Adobe-Japan1-UCS2 10.002 data.\n'+notice+'\n\ninline constexpr uint16_t kJapan1CID2Unicode_4[] = {\n'+rows.join('\n')+'\n};\n';
}
export function checkJapan1Source(root,policy){
  const review=policy.japan1Replacement,raw=readFileSync(join(root,adobePath));const {table,stats}=adobeTable(raw);
  const originalNotice=raw.toString('ascii').match(/^%%Copyright:.*(?:\r?\n|$)/gm).map(line=>line.replace(/^%%Copyright: ?/,'')).join('');
  assert.deepEqual(readFileSync(join(root,'LICENSES/adobe-japan1-notice.txt')),Buffer.from(originalNotice),'Adobe Japan1 original notice differs');
  assert.equal(review.adobeVersion,'10.002');assert.equal(review.method,'pinned-wasm-active-data-segment-replacement-not-native-rebuild');
  assert.equal(review.adobeSHA256,adobeHash);assert.equal(review.sourceCommit,'2dd5e53fb74a01718b9dfd448a0d1cce6fff2aa5');
  assert.equal(review.upstreamWasmSHA256,upstreamHash);assert.equal(review.originalTableSHA256,originalTableHash);assert.equal(review.memoryOffset,address);assert.equal(review.entries,count);
  assert.equal(sha(table),review.tableSHA256,'Japan1 replacement table hash mismatch');assert.deepEqual(stats,review.stats);
  assert(/^[a-f0-9]{64}$/.test(review.wasmSHA256)&&review.wasmSHA256!==upstreamHash,'Invalid replacement WASM hash');
  return review;
}
export function replacementWasm(root,policy){
  const review=checkJapan1Source(root,policy),result=replaceJapan1(readFileSync(join(root,upstreamWasmPath)),readFileSync(join(root,adobePath)));
  assert.equal(sha(result.wasm),review.wasmSHA256,'Japan1 replacement WASM hash mismatch');return result.wasm;
}
export function prepareJapan1Wasm(root,policy){
  const bytes=replacementWasm(root,policy),path=join(root,japan1WasmPath);mkdirSync(dirname(path),{recursive:true});writeFileSync(path,bytes);return path;
}
if(process.argv[1]===fileURLToPath(import.meta.url)){
  const root=fileURLToPath(new URL('..',import.meta.url));const policy=JSON.parse(readFileSync(join(root,'license-policy.json'),'utf8'));
  const args=process.argv.slice(2);
  if(args.length===1&&args[0]==='--source')process.stdout.write(nativeJapan1Include(readFileSync(join(root,adobePath))));
  else {assert.equal(args.length,0,'Unknown Japan1 argument');console.log(prepareJapan1Wasm(root,policy));}
}
