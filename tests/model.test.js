// SPDX-License-Identifier: GPL-3.0-or-later
import test from 'node:test';import assert from 'node:assert/strict';import {angle,move,ranges,dimensions} from '../src/model.js';import {translate,languages,copyrightText} from '../src/i18n.js';
test('rotation wraps',()=>{assert.equal(angle(450),90);assert.equal(angle(-90),270)});
test('reorder is immutable',()=>{const a=[1,2,3];assert.deepEqual(move(a,0,2),[2,3,1]);assert.deepEqual(a,[1,2,3]);assert.deepEqual(move(a,0,3),a)});
test('split uses current order, validates ranges',()=>{assert.deepEqual(ranges('1-2, 3, 4-5',5),[[0,1],[2],[3,4]]);for(const value of ['','0','3-1','1-9','1,','a','1.2'])assert.throws(()=>ranges(value,5))});
test('canvas limits',()=>{const d=dimensions(20000,10000,2);assert.ok(d.width*d.height<=12000000);assert.ok(d.width<=8192);assert.throws(()=>dimensions(0,1))});
test('all supported languages have labels',()=>{for(const l of languages)for(const k of ['add','export','split','preview','warning'])assert.notEqual(translate(l,k),k)});

// Keep the HTML stylesheet entry and the strict policy together. JS CSS
// imports inject inline style elements in Vite dev and violate this policy.
test('stylesheet entry is external and CSP stays strict', async()=>{
  const {readFile}=await import('node:fs/promises');
  const html=await readFile(new URL('../index.html',import.meta.url),'utf8');
  const main=await readFile(new URL('../src/main.js',import.meta.url),'utf8');
  assert.match(html,/<link rel="stylesheet" href="\/src\/style\.css">/);
  assert.match(html,/style-src 'self';/);
  assert.doesNotMatch(html,/unsafe-inline/);
  assert.doesNotMatch(main,/import\s*['"][^'"]+\.css['"]/);
});

test('copyright uses the current local year',()=>{
  assert.equal(copyrightText(new Date(2026,11,31,23,59)),'© 2026 SmartSafeHub');
  assert.equal(copyrightText(new Date(2027,0,1,0,0)),'© 2027 SmartSafeHub');
  assert.equal(copyrightText(),`© ${new Date().getFullYear()} SmartSafeHub`);
});
