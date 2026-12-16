// SPDX-License-Identifier: GPL-3.0-or-later
import {defineConfig} from 'vite';
import {rootDir,checkLicense,checkBrowserModules} from './scripts/license.mjs';
import {dataBanner} from './scripts/font-data.mjs';
// Never copy the obsolete PDF.js public assets from an old checkout.
const output={postBanner:dataBanner(rootDir)};
export default defineConfig({base:'./',publicDir:false,plugins:[{name:'reviewed-pdfium',buildStart(){checkLicense();},generateBundle(_options,bundle){checkBrowserModules(bundle);}}],worker:{rolldownOptions:{output}},build:{rolldownOptions:{output},target:'es2022',sourcemap:false,assetsInlineLimit:0}});
