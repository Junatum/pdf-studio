// SPDX-License-Identifier: GPL-3.0-or-later
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {lstatSync, readFileSync, readdirSync} from 'node:fs';
import {join, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {checkFonts} from './fonts.mjs';
import {checkJapan1Source,replacementWasm,japan1WasmPath} from './japan1.mjs';
import {checkDataNotices,replacementEncoding,replacementPath} from './font-data.mjs';

export const rootDir=fileURLToPath(new URL('..',import.meta.url));
export const hash=(bytes,algorithm='sha256')=>createHash(algorithm).update(bytes).digest('hex');
export const json=(root,name)=>JSON.parse(readFileSync(join(root,name),'utf8'));
export const canonical=value=>JSON.stringify(value,(_key,v)=>v&&typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])):v);
export const runtime=['pdf-lib','@pdf-lib/standard-fonts','@pdf-lib/upng','pako','tslib','fflate','@hyzyla/pdfium'];
const ignored=new Set(['.git','node_modules','dist','playwright-report','test-results','.DS_Store']);
export function files(root, prefix='', source=false){
  const out=[];
  for(const name of readdirSync(join(root,prefix)).sort()){
    const path=prefix?`${prefix}/${name}`:name;
    const stat=lstatSync(join(root,path));
    if(!prefix&&source&&(name==='hyzyla-pdfium-3.0.1.tgz'||ignored.has(name)||/\.(patch|orig|rej)$/.test(name))){assert(!stat.isSymbolicLink(),`Symlink: ${path}`);continue;}
    if(source&&path==='public/pdf-assets'){assert(stat.isDirectory()&&!stat.isSymbolicLink(),`Unsafe asset directory: ${path}`);continue;}
    assert(!stat.isSymbolicLink(),`Symlink: ${path}`);
    if(stat.isDirectory())out.push(...files(root,path,source));
    else {assert(stat.isFile(),`Non-regular file: ${path}`);out.push(path);}
  }
  return out.sort();
}
export function dependencyInventory(lock){return Object.fromEntries(Object.entries(lock.packages).filter(([k])=>k));}
// LICENSES/ is the canonical, checked-in collection for the app and its shipped runtime.
export function checkLicenseDirectory(root,policy){
  const dir=join(root,'LICENSES');assert(lstatSync(dir).isDirectory()&&!lstatSync(dir).isSymbolicLink(),'LICENSES must be a real directory');
  const paths=readdirSync(dir).sort().map(name=>`LICENSES/${name}`);
  assert.deepEqual(paths,Object.keys(policy.licenseFiles).sort(),'Missing/unreviewed LICENSES files');
  for(const f of paths){
    const stat=lstatSync(join(root,f));assert(stat.isFile()&&!stat.isSymbolicLink()&&stat.size>0,`Invalid license file: ${f}`);
    assert.equal(hash(readFileSync(join(root,f))),policy.licenseFiles[f],`Changed LICENSES file: ${f}`);
  }
  const required=Object.values(policy.notices).map(name=>`LICENSES/${name}`);
  assert.equal(new Set(required).size,required.length,'Duplicate runtime notice destination');
  for(const [from,to] of Object.entries(policy.notices)){
    assert(/^[a-zA-Z0-9_.-]+$/.test(to),'Invalid notice destination');
    const expected=Object.values(policy.runtimeTrees).find(tree=>Object.hasOwn(tree,from))?.[from];
    assert(expected,`Unreviewed upstream notice: ${from}`);
    assert.equal(policy.licenseFiles[`LICENSES/${to}`],expected,`Vendored notice differs from pinned runtime: ${from}`);
  }
  for(const tree of Object.values(policy.runtimeTrees))for(const f of Object.keys(tree)){
    if(/\/(?:license|copyrightnotice|third_party_notices|notice|copying)(?:\.[^/]+)?$/i.test(f))assert(Object.hasOwn(policy.notices,f),`Missing upstream license mapping: ${f}`);
  }
  for(const f of ['LICENSES/GPL-3.0-or-later.txt','LICENSES/THIRD_PARTY_NOTICES.md','LICENSES/pako-zlib.txt',...Object.keys(policy.fontDataNotices),...required])assert(paths.includes(f),`Missing mandatory license: ${f}`);
  assert.deepEqual(readFileSync(join(root,'LICENSES/THIRD_PARTY_NOTICES.md')),readFileSync(join(root,'THIRD_PARTY_NOTICES.md')),'Root third-party notice mirror differs');
  return paths;
}
// Validate recorded evidence against the locked inputs, without fetching sources
// or treating the owner's previous verification as a new approval.
export function checkSourceVerification(root,policy,lock){
  const record=policy.sourceVerification;
  const data=json(root,'LICENSES/font-data-inventory.json');
  assert(record&&typeof record.verifiedPackage==='string'&&/^\d+\.\d+\.\d+-r[1-9]\d*$/.test(record.verifiedPackage),'Missing recorded source verification');
  assert.deepEqual(Object.keys(record.runtimeSources??{}).sort(),[...runtime].sort(),'Missing or unexpected runtime source reference');
  for(const name of runtime){
    const ref=record.runtimeSources[name];
    assert.equal(ref.version,lock.packages['node_modules/'+name].version,`Source reference version mismatch: ${name}`);
    assert(/^https:\/\/github\.com\/[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(ref.repository)&&/^[a-f0-9]{40}$/.test(ref.commit),`Invalid pinned source reference: ${name}`);
    assert(typeof ref.status==='string'&&ref.status.trim(),`Missing source evidence status: ${name}`);
  }
  assert.equal(record.runtimeSources['@pdf-lib/standard-fonts'].commit,data.repositories['standard-fonts'].commit,'Standard fonts source reference mismatch');
  const {wrapperProvenance,releaseArchiveSHA256,wasmEntries,exactHistoricalBuildConfirmed,completeLinkedInventoryConfirmed}=record.pdfium;
  const wrapper=record.runtimeSources['@hyzyla/pdfium'];
  assert.equal(wrapperProvenance.sourceCommit,wrapper.commit,'Wrapper provenance source mismatch');
  assert.equal(wrapperProvenance.subjectSHA512,Buffer.from(lock.packages['node_modules/@hyzyla/pdfium'].integrity.slice(7),'base64').toString('hex'),'Wrapper provenance digest mismatch');
  assert.equal(releaseArchiveSHA256,data.officialWasmZipSHA256,'Official WASM ZIP evidence mismatch');
  for(const path of ['release/node/pdfium.esm.wasm','release/node/pdfium.wasm'])assert.equal(wasmEntries[path],policy.japan1Replacement.upstreamWasmSHA256,'Upstream WASM evidence mismatch');
  assert(/^[a-f0-9]{64}$/.test(wasmEntries['release/node/pdfium.std.wasm'])&&wasmEntries['release/node/pdfium.std.wasm']!==policy.japan1Replacement.upstreamWasmSHA256,'Invalid distinct standard WASM evidence');
  assert.equal(exactHistoricalBuildConfirmed,data.buildRunReview.exactBuildCommitConfirmed,'Historical native source status mismatch');
  assert.equal(completeLinkedInventoryConfirmed,false,'Complete native link inventory has not been established');
  return record;
}
export function checkLicense(root=rootDir,{installed=true}={}){
  const policy=json(root,'license-policy.json'),pkg=json(root,'package.json'),lock=json(root,'package-lock.json');
  assert.equal(pkg.name,'pdf-studio');assert.equal(pkg.license,'GPL-3.0-or-later');assert.equal(policy.license,pkg.license);
  assert.equal(lock.lockfileVersion,3);assert.equal(lock.version,pkg.version);assert.equal(lock.name,pkg.name);
  for(const k of ['name','version','license','dependencies','devDependencies','engines'])assert.deepEqual(lock.packages[''][k],pkg[k],`Lock root mismatch: ${k}`);
  assert.deepEqual(pkg.dependencies,policy.dependencies);assert.deepEqual(pkg.devDependencies,policy.devDependencies);
  assert.equal(hash(canonical(dependencyInventory(lock))),policy.lockInventorySHA256,'Unreviewed dependency lock entries');
  for(const [path,entry] of Object.entries(dependencyInventory(lock))){
    assert(path.startsWith('node_modules/')&&entry.integrity?.startsWith('sha512-')&&entry.resolved?.startsWith('https://registry.npmjs.org/'),`Unreviewed dependency archive: ${path}`);
    assert(policy.allowedLockLicenses.includes(entry.license),`Unreviewed license: ${path}`);
    if(entry.license==='MPL-2.0')assert(entry.dev&&/^node_modules\/lightningcss(?:-|$)/.test(path),'MPL only allowed for host Lightning CSS');
  }
  assert.deepEqual(files(root,'',true),[...policy.sourceFiles].sort(),'Unreviewed/missing source paths');
  for(const f of ['LICENSE','LICENSES/GPL-3.0-or-later.txt'])assert.equal(hash(readFileSync(join(root,f))),policy.gplSHA256,'Modified GPL text');
  for(const f of policy.sourceFiles.filter(f=>(/\.(?:js|mjs|css|html|yml)$/.test(f)||f==='Makefile')&&f!=='LICENSES/adobe-afm-MustRead.html'))assert(readFileSync(join(root,f),'utf8').includes('SPDX-License-Identifier: GPL-3.0-or-later'),`Missing SPDX header: ${f}`);
  const make=readFileSync(join(root,'Makefile'),'utf8');assert.match(make,new RegExp(`^PKG_VERSION:=${pkg.version.replaceAll('.','\\.')}\\s*$`,'m'));assert.match(make,/^PKG_RELEASE:=[1-9][0-9]*$/m);assert.match(make,/^PKG_LICENSE:=GPL-3\.0-or-later$/m);assert.match(make,/^PKGARCH:=all$/m);assert.match(make,/^  DEPENDS:=\+uhttpd$/m);
  checkDataNotices(root,policy);
  checkJapan1Source(root,policy);
  checkFonts(root,policy,installed?readFileSync(join(root,'node_modules/@hyzyla/pdfium/dist/pdfium.wasm')):undefined);
  const licensePaths=checkLicenseDirectory(root,policy);
  const declared=make.match(/^PKG_LICENSE_FILES:=(.*)$/m)?.[1].trim().split(/\s+/);
  assert.deepEqual(declared,licensePaths.filter(f=>!f.endsWith('.json')&&!f.endsWith('/font-data-banner.txt')).map(f=>'source/'+f),'PKG_LICENSE_FILES must list all LICENSES legal documents');
  const records=policy.licenseNotices;
  assert.deepEqual(Object.keys(records).sort(),declared.map(f=>f.slice(7)).sort(),'Missing/unexpected license classification');
  for(const [f,record] of Object.entries(records)){
    assert.deepEqual(Object.keys(record).sort(),['copyright_notice','sha256','spdx_id']);
    assert(/^[A-Za-z0-9][A-Za-z0-9.+-]{0,127}$/.test(record.spdx_id)&&record.spdx_id!=='NOASSERTION','Invalid license classification');
    assert(typeof record.copyright_notice==='string'&&record.copyright_notice.trim()&&record.copyright_notice.length<=4096,'Invalid copyright notice');
    assert.equal(record.sha256,policy.licenseFiles[f],'License classification hash mismatch');
  }
  assert(Array.isArray(policy.legalUnresolved)&&policy.legalUnresolved.every(item=>typeof item==='string'&&item.trim()&&item.length<=4096),'Invalid unresolved license list');
  checkSourceVerification(root,policy,lock);
  if(installed){
    assert(!Object.keys(lock.packages).some(k=>k.includes('pdfjs-dist')||k.includes('@napi-rs/canvas')),'Obsolete renderer in lock');
    for(const name of runtime){
      const dir=join(root,'node_modules',name);assert(!lstatSync(dir).isSymbolicLink(),`Linked runtime: ${name}`);
      const installedPkg=json(dir,'package.json'),locked=lock.packages[`node_modules/${name}`];assert.equal(installedPkg.name,name);assert.equal(installedPkg.version,locked.version,`Installed version mismatch: ${name}`);assert.equal(installedPkg.license,locked.license,`Installed license mismatch: ${name}`);
    }
    for(const [dir,entries] of Object.entries(policy.runtimeTrees)){
      assert.deepEqual(files(root,dir),Object.keys(entries).sort(),`Unreviewed runtime files: ${dir}`);
      for(const [f,sha] of Object.entries(entries))assert.equal(hash(readFileSync(join(root,f))),sha,`Runtime input changed: ${f}`);
    }
    for(const [f,sha] of Object.entries(policy.runtimeFiles))assert.equal(hash(readFileSync(join(root,f))),sha,`Runtime input changed: ${f}`);
    for(const [from,to] of Object.entries(policy.notices))assert.deepEqual(readFileSync(join(root,'LICENSES',to)),readFileSync(join(root,from)),`Installed upstream notice differs: ${from}`);
    replacementEncoding(root);
    replacementWasm(root,policy);
    const zlib=readFileSync(join(root,'node_modules/pako/lib/zlib/deflate.js'),'utf8').split('\n').slice(2,21).join('\n')+'\n';
    assert.deepEqual(readFileSync(join(root,'LICENSES/pako-zlib.txt')),Buffer.from(zlib),'Installed pako Zlib notice differs');


  }
  return {policy,pkg,lock};
}
export function checkBrowserModules(bundle){
  for(const item of Object.values(bundle))if(item.type==='chunk')for(const id of Object.keys(item.modules)){
    const path=id.replaceAll('\\','/');
    if(path.endsWith('/'+replacementPath)||path.split('?')[0].endsWith('/'+japan1WasmPath))continue;
    assert(!/\/node_modules\/@hyzyla\/pdfium\/dist\/(?:pdfium\.wasm(?:\?|$|\.base64-)|index\.esm\.base64\.js)/.test(path),'Original PDFium WASM is not allowed');
    if(!path.includes('/node_modules/'))continue;
    assert(!/\/node_modules\/@pdf-lib\/standard-fonts\/(?:dist\/|(?:es|lib)\/all-encodings\.compressed\.json(?:\?|$))/.test(path),'Original standard-fonts payload is not allowed');
    assert(!/\/node_modules\/pdf-lib\/dist\//.test(path),'Prebundled pdf-lib is not allowed');
    const rest=path.split('/node_modules/').at(-1);
    const name=rest.startsWith('@')?rest.split('/').slice(0,2).join('/'):rest.split('/')[0];
    assert(runtime.includes(name),`Unreviewed browser module: ${id}`);
  }
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){const args=process.argv.slice(2);assert(args.length===0||(args.length===1&&args[0]==='--source-only'),'Unknown license argument');checkLicense(rootDir,{installed:args.length===0});console.log('PDF Studio license policy checks passed (not publication approval)');}
