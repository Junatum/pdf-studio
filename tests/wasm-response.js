// SPDX-License-Identifier: GPL-3.0-or-later
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';

const replacementPath='/node_modules/.cache/pdf-studio/pdfium-japan1.wasm';

// Vite's ?url import is a JS module exporting a URL, not a WASM payload.
// Only that specific reviewed module is exempt from binary hashing. Every
// binary response (even with a query string) must match the reviewed hash.
export function inspectWasmResponse(url,contentType,bytes,expectedHash){
  const parsed=new URL(url);
  assert(parsed.pathname.endsWith('.wasm'),`Unexpected WASM response URL: ${url}`);
  const hash=createHash('sha256').update(bytes).digest('hex');
  if(bytes.subarray(0,4).equals(Buffer.from([0,97,115,109]))){
    assert.equal(hash,expectedHash,`Unreviewed WASM binary: ${url}`);
    return hash;
  }
  assert(parsed.pathname.endsWith(replacementPath)&&parsed.searchParams.has('url'),`Unexpected non-WASM response: ${url} (${contentType}, SHA-256 ${hash})`);
  assert(/^(?:text|application)\/(?:javascript|ecmascript)(?:\s*;|$)/i.test(contentType),`Invalid Vite asset module content type: ${url} (${contentType})`);
  const match=bytes.toString('utf8').match(/^\s*export\s+default\s+("(?:[^"\\]|\\.)*")\s*;?/);
  assert(match,`Invalid Vite WASM URL module: ${url}`);
  const target=new URL(JSON.parse(match[1]),parsed);
  assert(target.origin===parsed.origin&&target.pathname.endsWith(replacementPath)&&!target.searchParams.has('url')&&!target.searchParams.has('import'),`Unexpected WASM URL module target: ${target.href}`);
  return null;
}
