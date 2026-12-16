// SPDX-License-Identifier: GPL-3.0-or-later
import {defineConfig} from 'vite';
import {rootDir,checkLicense,checkBrowserModules} from './scripts/license.mjs';
import {dataBanner,prepareReplacementEncoding,checkEncodingChunks,reviewedEncodingOptimizer} from './scripts/font-data.mjs';
import {prepareJapan1Wasm} from './scripts/japan1.mjs';
// Never copy the obsolete PDF.js public assets from an old checkout.
const {policy}=checkLicense();
prepareJapan1Wasm(rootDir,policy);
const replacement=prepareReplacementEncoding(rootDir);
const output={postBanner:dataBanner(rootDir)};
export default defineConfig({
  base:'./',publicDir:false,
  resolve:{alias:[{find:'./all-encodings.compressed.json',replacement}]},
  // Do not reuse dependency caches produced before the reviewed substitution.
  optimizeDeps:{force:true,rolldownOptions:{plugins:[reviewedEncodingOptimizer(rootDir,replacement)]}},
  plugins:[{name:'reviewed-pdfium',buildStart(){checkLicense();},generateBundle(_options,bundle){checkBrowserModules(bundle);checkEncodingChunks(rootDir,Object.values(bundle).filter(item=>item.type==='chunk').map(item=>item.code));}}],
  worker:{rolldownOptions:{output}},
  build:{rolldownOptions:{output},target:'es2022',sourcemap:false,assetsInlineLimit:0}
});
