// SPDX-License-Identifier: GPL-3.0-or-later
import assert from 'node:assert/strict';
import {cpSync, mkdirSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {join, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {rootDir,hash,files,checkLicense,json,runtime} from './license.mjs';
import {sourceEvidence,checkPayload} from './release.mjs';
import {checkFonts,fontSBOM} from './fonts.mjs';
import {dataSBOM,dataExtractedLicenses,dataRelationships} from './font-data.mjs';
const text=(root,f)=>readFileSync(join(root,f),'utf8');
const writeJSON=(file,value)=>writeFileSync(file,JSON.stringify(value,null,2)+'\n');
const esc=value=>String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
export function sourceArchive(root,dist,policy){
  const args=['-czf',join(dist,'source.tar.gz'),'-C',root,'-T','-'];
  if(process.platform==='linux')args.unshift('--sort=name','--mtime=@0','--owner=0','--group=0','--numeric-owner');
  const r=spawnSync('tar',args,{input:policy.sourceFiles.join('\n')+'\n',encoding:'utf8'});
  if(r.error||r.status!==0)throw r.error||Error(`source archive failed: ${r.stderr}`);
}
export function writeArtifacts(root=rootDir,dist=join(root,'dist'),evidenceFile=process.env.PDF_STUDIO_SOURCE_MANIFEST){
  const {pkg,policy,lock}=checkLicense(root);
  // No unreviewed public files, map files, native packages or host executables.
  const payload=files(dist);
  assert(payload.includes('index.html'),'Missing application entry point');
  for(const f of payload)assert(f==='index.html'||/^assets\/[^/]+\.(js|mjs|css|png|wasm)$/.test(f),`Unexpected Vite output: ${f}`);
  const wasm=payload.filter(f=>f.endsWith('.wasm'));
  assert.equal(wasm.length,1,'Expected exactly one PDFium WASM');
  assert.equal(hash(readFileSync(join(dist,wasm[0]))),policy.runtimeTrees['node_modules/@hyzyla/pdfium']['node_modules/@hyzyla/pdfium/dist/pdfium.wasm'],'Changed PDFium WASM');
  mkdirSync(join(dist,'LICENSES'),{recursive:true});
  cpSync(join(root,'LICENSES'),join(dist,'LICENSES'),{recursive:true});
  // Only copy the checked-in canonical directory; never assemble legal texts at build time.
  cpSync(join(root,'LICENSES/THIRD_PARTY_NOTICES.md'),join(dist,'THIRD_PARTY_NOTICES.txt'));
  cpSync(join(root,'package-lock.json'),join(dist,'frontend-lock.json'));
  const sourceIndex=sourceEvidence(root,evidenceFile);
  writeJSON(join(dist,'source-release.json'),sourceIndex);
  sourceArchive(root,dist,policy);
  writeFileSync(join(dist,'legal.html'),text(root,'legal.html').replaceAll('__APP_VERSION__',pkg.version));
  writeFileSync(join(dist,'legal.css'),'/* SPDX-License-Identifier: GPL-3.0-or-later */\n:root{color-scheme:light dark;font:16px/1.65 system-ui,sans-serif}body{margin:0}main{max-width:900px;margin:auto;padding:28px}a{color:inherit;text-underline-offset:3px}li{margin:8px 0}a:focus-visible{outline:2px solid currentColor}\n');
  const licenses=files(dist).filter(f=>f.startsWith('LICENSES/'));
  writeFileSync(join(dist,'license-index.html'),`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none';style-src 'self';base-uri 'none'"><link rel="stylesheet" href="legal.css"><title>PDF Studio · License texts</title><main><a href="legal.html">← Licenses</a><h1>License texts</h1><ul>${licenses.map(f=>`<li><a href="${esc(f)}">${esc(f)}</a></li>`).join('')}</ul><h2>Corresponding source</h2>${sourceIndex.status==='reviewed'?`<p><a href="${esc(sourceIndex.url)}">Third-party source archive</a> · SHA-256: ${esc(sourceIndex.sha256)}</p>`:'<p>QA build — third-party source evidence pending. Not for public distribution.</p>'}</main></html>`);
  writeJSON(join(dist,'frontend-provenance.json'),{name:pkg.name,version:pkg.version,lockSHA256:hash(readFileSync(join(root,'package-lock.json'))),dependencyInventorySHA256:policy.lockInventorySHA256,sourceSHA256:hash(readFileSync(join(dist,'source.tar.gz'))),pdfiumBuild:'8046d',pdfiumBranch:'chromium/8046',pdfiumWasmSHA256:policy.runtimeTrees['node_modules/@hyzyla/pdfium']['node_modules/@hyzyla/pdfium/dist/pdfium.wasm'],sourceStatus:sourceIndex.status,runtime:runtime.map(name=>({name,...lock.packages[`node_modules/${name}`]}))});
  const paths=files(dist),fileEntries=paths.map((f,i)=>({SPDXID:`SPDXRef-File-${i+1}`,fileName:`./${f}`,checksums:['sha1','sha256'].map(algorithm=>({algorithm:algorithm.toUpperCase(),checksumValue:hash(readFileSync(join(dist,f)),algorithm)})),licenseConcluded:'NOASSERTION',licenseInfoInFiles:['NOASSERTION'],copyrightText:'NOASSERTION'}));
  const packageVerificationCodeValue=hash(fileEntries.map(f=>f.checksums[0].checksumValue).sort().join(''),'sha1');
  const packages=[{name:pkg.name,SPDXID:'SPDXRef-App',versionInfo:pkg.version,downloadLocation:'NOASSERTION',filesAnalyzed:true,packageVerificationCode:{packageVerificationCodeValue,packageVerificationCodeExcludedFiles:['./sbom.spdx.json']},licenseConcluded:'NOASSERTION',licenseDeclared:pkg.license,licenseInfoFromFiles:['NOASSERTION'],copyrightText:'NOASSERTION'}, {name:'uhttpd',SPDXID:'SPDXRef-uhttpd',downloadLocation:'NOASSERTION',filesAnalyzed:false,licenseConcluded:'NOASSERTION',licenseDeclared:'ISC',copyrightText:'NOASSERTION'}];
  for(const [i,name] of runtime.entries())packages.push({name,SPDXID:`SPDXRef-Dependency-${i}`,versionInfo:lock.packages[`node_modules/${name}`].version,downloadLocation:lock.packages[`node_modules/${name}`].resolved,filesAnalyzed:false,licenseConcluded:'NOASSERTION',licenseDeclared:lock.packages[`node_modules/${name}`].license,copyrightText:'NOASSERTION'});
  for(const [i,component] of policy.pdfiumComponents.entries())packages.push({name:component.name,SPDXID:`SPDXRef-PDFium-${i}`,versionInfo:component.version,downloadLocation:'NOASSERTION',filesAnalyzed:false,licenseConcluded:'NOASSERTION',licenseDeclared:component.license,copyrightText:'NOASSERTION',comment:'Declared by the supplied upstream notices; build provenance and full inventory require release review.'});
  packages.push(fontSBOM(policy,checkFonts(root,policy)),...dataSBOM(root));
  const epoch=process.env.SOURCE_DATE_EPOCH;const created=new Date(epoch===undefined?Date.now():Number(epoch)*1000).toISOString().replace(/\.\d{3}Z$/,'Z');
  writeJSON(join(dist,'sbom.spdx.json'),{spdxVersion:'SPDX-2.3',dataLicense:'CC0-1.0',SPDXID:'SPDXRef-DOCUMENT',name:`${pkg.name}-${pkg.version}`,documentNamespace:`https://spdx.org/spdxdocs/${pkg.name}-${pkg.version}-${hash(fileEntries.map(f=>f.checksums[1].checksumValue).join(''))}`,creationInfo:{created,creators:['Tool: PDF Studio build']},packages,files:fileEntries,hasExtractedLicensingInfos:dataExtractedLicenses(root),relationships:[{spdxElementId:'SPDXRef-DOCUMENT',relationshipType:'DESCRIBES',relatedSpdxElement:'SPDXRef-App'},...packages.slice(1).filter(p=>p.SPDXID!=='SPDXRef-PDFium-Embedded-Fonts'&&!dataSBOM(root).some(d=>d.SPDXID===p.SPDXID)).map(p=>({spdxElementId:'SPDXRef-App',relationshipType:'DEPENDS_ON',relatedSpdxElement:p.SPDXID})),{spdxElementId:'SPDXRef-PDFium-0',relationshipType:'CONTAINS',relatedSpdxElement:'SPDXRef-PDFium-Embedded-Fonts'},...dataRelationships(),...fileEntries.map(f=>({spdxElementId:'SPDXRef-App',relationshipType:'CONTAINS',relatedSpdxElement:f.SPDXID}))]});
  checkPayload(root,dist);
}
export function build(root=rootDir){
  checkLicense(root);const dist=join(root,'dist');rmSync(dist,{recursive:true,force:true});
  try{
    const result=spawnSync(process.execPath,[join(root,'node_modules/vite/bin/vite.js'),'build'],{cwd:root,stdio:'inherit'});
    if(result.error||result.status!==0)throw result.error||Error(`Vite failed (${result.status})`);
    writeArtifacts(root,dist);
  }catch(error){rmSync(dist,{recursive:true,force:true});throw error;}
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))build();
