// SPDX-License-Identifier: GPL-3.0-or-later
import {test,expect} from '@playwright/test';import {PDFDocument,degrees} from 'pdf-lib';import {unzipSync} from 'fflate';import {readFile} from 'node:fs/promises';
import {inspectWasmResponse} from './wasm-response.js';
const licensePaths=Object.keys(JSON.parse(await readFile(new URL('../license-policy.json',import.meta.url),'utf8')).licenseFiles);
const publicVersion='v'+JSON.parse(await readFile(new URL('../package.json',import.meta.url),'utf8')).version.split('-')[0];
test('local PDF workflow and no external requests',async({page})=>{const outside=[];page.on('request',r=>{if(!r.url().startsWith('http://127.0.0.1:4173')&&!/^(blob:|data:)/.test(r.url()))outside.push(r.url())});await page.goto('/');const a=await PDFDocument.create();a.addPage([100,200]);a.addPage([200,300]);const b=await PDFDocument.create();b.addPage([300,400]);await page.locator('#files').setInputFiles([{name:'a.pdf',mimeType:'application/pdf',buffer:Buffer.from(await a.save())},{name:'b.pdf',mimeType:'application/pdf',buffer:Buffer.from(await b.save())}]);await expect(page.locator('.page')).toHaveCount(3);await page.locator('.page').nth(2).getByRole('button',{name:'Move earlier'}).click();await page.locator('.page').nth(1).getByRole('button',{name:'Rotate 90°'}).click();await expect(page.getByRole('status')).toHaveText('Done');await page.locator('.page').nth(2).getByRole('button',{name:'Delete'}).click();await expect(page.locator('.page')).toHaveCount(2);await page.getByRole('button',{name:'Preview 1'}).click();await expect(page.locator('dialog canvas')).toBeVisible();await page.getByRole('button',{name:'Close'}).click();async function download(name){const [d]=await Promise.all([page.waitForEvent('download'),page.getByRole('button',{name,exact:true}).click()]);return new Uint8Array(await readFile(await d.path()));}const merged=await PDFDocument.load(await download('Save PDF'));expect(merged.getPageCount()).toBe(2);expect(merged.getPage(1).getWidth()).toBe(300);expect(merged.getPage(1).getRotation().angle).toBe(90);await page.getByRole('textbox',{name:'Page ranges'}).fill('1,2');const parts=unzipSync(await download('Split PDF'));expect(Object.keys(parts)).toEqual(['part-1.pdf','part-2.pdf']);expect((await PDFDocument.load(parts['part-2.pdf'])).getPageCount()).toBe(1);const images=unzipSync(await download('Save images'));expect(Object.keys(images)).toEqual(['page-001.png','page-002.png']);expect([...images['page-001.png'].slice(0,4)]).toEqual([137,80,78,71]);await page.getByRole('combobox',{name:'Language'}).selectOption('ja');await expect(page.getByRole('button',{name:'PDF保存'})).toBeVisible();expect(outside).toEqual([]);});

test('official branding, loaded icon and responsive welcome screen',async({page})=>{
  await page.setViewportSize({width:375,height:812});
  await page.goto('/');
  await expect(page.locator('.brand img')).toBeVisible();
  await expect.poll(()=>page.locator('.brand img').evaluate(img=>img.complete&&img.naturalWidth>0)).toBe(true);
  await expect(page.locator('footer')).toContainText('SmartSafeHub');
  await expect(page.locator('footer')).not.toContainText('Beomjun Kang');
  await expect(page.locator('footer > span').last()).toHaveText(publicVersion);
  await expect(page.locator('.tool-card')).toHaveCount(4);
  await expect(page.locator('.exports')).toHaveCount(0);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  const pdf=await PDFDocument.create();pdf.addPage();
  await page.locator('#files').setInputFiles({name:'test.pdf',mimeType:'application/pdf',buffer:Buffer.from(await pdf.save())});
  await expect(page.locator('.page')).toHaveCount(1);
  await expect(page.locator('.exports')).toBeVisible();
  await expect(page.locator('.tool-card')).toHaveCount(0);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  await page.getByRole('button',{name:'Toggle theme'}).click();
  await expect.poll(()=>page.locator('.brand img').evaluate(img=>img.complete&&img.naturalWidth>0)).toBe(true);
  await page.getByRole('combobox',{name:'Language'}).selectOption('ko');
  await expect(page.locator('footer > span').first()).toHaveText(`© ${await page.evaluate(()=>new Date().getFullYear())} SmartSafeHub`);
});


test('theme SVG icons, persistence and public version',async({page})=>{
  await page.emulateMedia({colorScheme:'light'});
  await page.goto('/');
  const toggle=page.getByRole('button',{name:'Toggle theme'});
  await expect(page.locator('html')).toHaveAttribute('data-theme','light');
  await expect(toggle.locator('svg[data-icon="moon"]')).toBeVisible();
  await toggle.click();
  await expect(page.locator('html')).toHaveAttribute('data-theme','dark');
  await expect(toggle.locator('svg[data-icon="sun"]')).toBeVisible();
  await page.reload();
  await expect(toggle.locator('svg[data-icon="sun"]')).toBeVisible();
  await toggle.click();
  await expect(toggle.locator('svg[data-icon="moon"]')).toBeVisible();
  await expect(page.locator('footer > span').last()).toHaveText(publicVersion);
});

test('language selector keeps arrow inset in both themes and viewport sizes', async ({page}) => {
  for (const width of [390, 1200]) {
    await page.setViewportSize({width, height: 800});
    for (const theme of ['light', 'dark']) {
      await page.emulateMedia({colorScheme: theme});
      await page.goto('/');
      const select = page.locator('.top select');
      await expect(select).toHaveCSS('appearance', 'none');
      const inset = await select.evaluate(el => getComputedStyle(el).backgroundPositionX);
      expect(inset).toMatch(width <= 520 ? /10px/ : /12px/);
      await expect(select).toHaveCSS('background-position-y', '50%');
      await expect(select).toHaveCSS('padding-right', width <= 520 ? '32px' : '36px');
      await select.selectOption('ja');
      await expect(select).toHaveValue('ja');
    }
  }
});


test('official PNG icon is shared by header, welcome screen and favicon', async ({page}) => {
  await page.goto('/');
  const favicon = page.locator('link[rel="icon"]');
  await expect(favicon).toHaveAttribute('type', 'image/png');
  const url = await favicon.evaluate(link => link.href);
  for (const selector of ['.brand img', '.upload-icon']) {
    const image = page.locator(selector);
    await expect(image).toBeVisible();
    await expect.poll(() => image.evaluate(img => ({loaded: img.complete, width: img.naturalWidth, height: img.naturalHeight, url: img.src}))).toEqual({loaded: true, width: 512, height: 512, url});
  }
  await page.getByRole('button', {name: 'Toggle theme'}).click();
  await expect.poll(() => page.locator('.brand img').evaluate(img => img.complete && img.naturalWidth === 512)).toBe(true);
  await expect(page.locator('footer > span').last()).toHaveText(publicVersion);
});


test('help dialog closes on backdrop click but not on internal clicks or drags', async ({page}) => {
  await page.goto('/');
  const help=page.getByRole('button',{name:'Help'});
  const dialog=page.locator('dialog');
  await help.click();
  await expect(dialog).toBeVisible();
  await dialog.locator('p').first().click();
  await expect(dialog).toBeVisible();
  const rect=await dialog.boundingBox();
  // Click the dialog padding itself, not a descendant.
  await page.mouse.click(rect.x+5,rect.y+5);
  await expect(dialog).toBeVisible();
  // Starting a selection inside and releasing outside must not dismiss.
  await page.mouse.move(rect.x+20,rect.y+30);
  await page.mouse.down();
  await page.mouse.move(2,2,{steps:8});
  await page.mouse.up();
  await expect(dialog).toBeVisible();
  await page.mouse.click(2,2);
  await expect(dialog).toHaveCount(0);
  await help.click();
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await help.click();
  await dialog.getByRole('button',{name:'Close'}).click();
  await expect(dialog).toHaveCount(0);
});

test('PDF preview closes on backdrop click without clearing the workspace', async ({page}) => {
  await page.goto('/');
  const pdf=await PDFDocument.create();pdf.addPage([100,200]);
  await page.locator('#files').setInputFiles({name:'preview.pdf',mimeType:'application/pdf',buffer:Buffer.from(await pdf.save())});
  const preview=page.getByRole('button',{name:'Preview 1'});
  await expect(preview).toBeEnabled();
  await preview.click();
  const dialog=page.locator('dialog.preview');
  await expect(dialog.locator('canvas')).toBeVisible();
  await dialog.locator('canvas').click();
  await expect(dialog).toBeVisible();
  await page.mouse.click(2,2);
  await expect(dialog).toHaveCount(0);
  await expect(page.locator('.page')).toHaveCount(1);
  await preview.click();
  await expect(dialog.locator('canvas')).toBeVisible();
  await dialog.getByRole('button',{name:'Close'}).click();
  await expect(dialog).toHaveCount(0);
});


test('welcome and editing share the same wide responsive shell', async ({page}) => {
  await page.setViewportSize({width:1920,height:1080});
  await page.goto('/');
  const main=page.locator('main');
  await expect(main).toHaveClass('welcome');
  const bounds=async()=>{
    const drop=await page.locator('.drop').boundingBox();
    const brand=await page.locator('.brand').boundingBox();
    const controls=await page.locator('.top > .row').boundingBox();
    const footerLeft=await page.locator('footer > span').first().boundingBox();
    const footerRight=await page.locator('footer > span').last().boundingBox();
    const near=(a,b)=>expect(Math.abs(a-b)).toBeLessThanOrEqual(1);
    near(drop.x,brand.x);
    near(drop.x,footerLeft.x);
    near(drop.x+drop.width,footerRight.x+footerRight.width);
    if(await page.evaluate(()=>innerWidth>750))near(drop.x+drop.width,controls.x+controls.width);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
    return {main:await main.boundingBox(),drop};
  };
  const widths=[2560,1920,1440,1024,768,390,320];
  const welcome=new Map();
  for(const width of widths){
    await page.setViewportSize({width,height:1080});
    welcome.set(width,await bounds());
  }
  expect(welcome.get(1920).main.width).toBeGreaterThanOrEqual(1880);
  expect(welcome.get(2560).main.width).toBe(1920);
  await page.setViewportSize({width:1920,height:1080});
  const pdf=await PDFDocument.create();
  for(let i=0;i<4;i++)pdf.addPage([595,842]);
  await page.locator('#files').setInputFiles({name:'layout.pdf',mimeType:'application/pdf',buffer:Buffer.from(await pdf.save())});
  await expect(page.locator('.page')).toHaveCount(4);
  await expect(main).toHaveClass('editing');
  expect((await main.boundingBox()).width).toBeGreaterThanOrEqual(1800);
  const editor=page.locator('.editor');
  const output=page.locator('.exports');
  const first=page.locator('.page').first();
  expect((await first.boundingBox()).width).toBeGreaterThan(200);
  expect((await first.locator('.thumb').boundingBox()).height).toBeGreaterThan(200);
  await expect(output).toHaveCSS('position','sticky');
  for(const width of widths){
    await page.setViewportSize({width,height:900});
    const editing=await bounds();
    expect(Math.abs(editing.main.width-welcome.get(width).main.width)).toBeLessThanOrEqual(1);
    expect(Math.abs(editing.drop.width-welcome.get(width).drop.width)).toBeLessThanOrEqual(1);
    expect(Math.abs(editing.drop.x-welcome.get(width).drop.x)).toBeLessThanOrEqual(1);
    const a=await editor.boundingBox(), b=await output.boundingBox();
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
    if(width>900){
      expect(b.x).toBeGreaterThanOrEqual(a.x+a.width);
    }else{
      expect(b.y).toBeGreaterThanOrEqual(a.y+a.height);
      await expect(output).not.toHaveCSS('position','sticky');
    }
    for(const card of await page.locator('.page').all()){
      expect(await card.evaluate(el=>el.scrollWidth<=el.clientWidth+1)).toBe(true);
    }
  }
  await page.setViewportSize({width:1920,height:650});
  await expect(output).not.toHaveCSS('position','sticky');
  await page.getByRole('button',{name:'Toggle theme'}).click();
  await expect(page.locator('.page')).toHaveCount(4);
  page.once('dialog',dialog=>dialog.accept());
  await page.getByRole('button',{name:'Clear all'}).click();
  await expect(main).toHaveClass('welcome');
  expect((await bounds()).main.width).toBe(welcome.get(1920).main.width);
});

test('local license page and release artifacts are accessible without losing the workspace',async({page,context})=>{
  await page.goto('/');
  const pdf=await PDFDocument.create();pdf.addPage();
  await page.locator('#files').setInputFiles({name:'test.pdf',mimeType:'application/pdf',buffer:Buffer.from(await pdf.save())});
  await expect(page.locator('.page')).toHaveCount(1);
  await page.getByRole('button',{name:'Help'}).click();
  const [legal]=await Promise.all([context.waitForEvent('page'),page.getByRole('link',{name:'Licenses',exact:true}).click()]);
  await legal.waitForLoadState('domcontentloaded');
  await expect(legal.locator('h1')).toContainText('PDF Studio');
  await expect(legal.locator('body')).toContainText(publicVersion);
  for(const file of [...licensePaths,'THIRD_PARTY_NOTICES.txt','license-index.html','source.tar.gz','source-release.json','frontend-lock.json','frontend-provenance.json','sbom.spdx.json']){
    const response=await legal.request.get(new URL(file,legal.url()).href);expect(response.ok()).toBe(true);expect((await response.body()).length).toBeGreaterThan(0);
  }
  await expect(legal.locator('a[href="LICENSES/pdfium-embedded-fonts.txt"]')).toBeVisible();
  await expect(legal.locator('a[href="LICENSES/pdfium-font-inventory.json"]')).toBeVisible();
  await legal.close();await page.getByRole('button',{name:'Close'}).click();await expect(page.locator('.page')).toHaveCount(1);
});

test('PDFium worker preserves original and edited rotation and reloads after clear',async({page})=>{
  const requests=[];page.on('request',r=>requests.push(r.url()));
  await page.goto('/');
  const doc=await PDFDocument.create();const p=doc.addPage([100,200]);
  p.setRotation(degrees(90));
  const file={name:'rotated.pdf',mimeType:'application/pdf',buffer:Buffer.from(await doc.save())};
  await page.locator('#files').setInputFiles(file);
  const thumb=page.locator('.thumb img');
  await expect.poll(()=>thumb.evaluate(img=>img.naturalWidth>img.naturalHeight)).toBe(true);
  await page.locator('.page').getByRole('button',{name:'Rotate 90°'}).click();
  await expect(page.getByRole('status')).toHaveText('Done');
  await expect.poll(()=>thumb.evaluate(img=>img.naturalHeight>img.naturalWidth)).toBe(true);
  await page.locator('.page').getByRole('button',{name:'Delete'}).click();
  await expect(page.locator('.page')).toHaveCount(0);
  await page.locator('#files').setInputFiles(file);
  await expect(page.locator('.page')).toHaveCount(1);
  expect(requests.some(url=>/\/assets\/[^/]+\.wasm$/.test(url))).toBe(true);
  expect(requests.filter(url=>/pdf-assets\/|pdf\.worker|pdfjs-dist/.test(url))).toEqual([]);
  expect(requests.filter(url=>!url.startsWith('http://127.0.0.1:4173')&&!/^(blob:|data:)/.test(url))).toEqual([]);
});

// CSS must be loaded from a same-origin stylesheet in both modes, not injected
// as an inline style by Vite's development CSS module runtime.
for (const [mode, url] of [['dev', 'http://127.0.0.1:5173/'], ['preview', 'http://127.0.0.1:4173/']]) {
  test(`${mode}: stylesheet loads under unchanged strict CSP`, async ({page}) => {
    await page.addInitScript(() => {
      window.styleCspViolations = [];
      document.addEventListener('securitypolicyviolation', event => {
        if (event.effectiveDirective.startsWith('style-src')) {
          window.styleCspViolations.push(event.violatedDirective);
        }
      });
    });
    await page.setViewportSize({width: 1280, height: 800});
    await page.goto(url);
    const csp = page.locator('meta[http-equiv="Content-Security-Policy"]');
    await expect(csp).toHaveAttribute('content', /(?:^|;)\s*style-src 'self';/);
    await expect(csp).not.toHaveAttribute('content', /unsafe-inline/);
    await expect(page.locator('.top')).toHaveCSS('display', 'flex');
    await expect(page.locator('.top select')).toHaveCSS('appearance', 'none');
    await expect.poll(() => page.evaluate(() => [...document.styleSheets].some(sheet =>
      sheet.href && new URL(sheet.href).origin === location.origin && sheet.cssRules.length > 0
    ))).toBe(true);
    await page.getByRole('button', {name: 'Toggle theme'}).click();
    await expect(page.locator('.top')).toHaveCSS('display', 'flex');
    expect(await page.evaluate(() => window.styleCspViolations)).toEqual([]);
  });
}


test('footer copyright follows the browser year in every language',async({page})=>{
  for(const year of [2026,2027]){
    await page.clock.setFixedTime(new Date(year,5,15,12));
    await page.goto('/');
    for(const lang of ['ko','en','ja']){
      await page.locator('.top select').selectOption(lang);
      await expect(page.locator('footer > span').first()).toHaveText(`© ${year} SmartSafeHub`);
      await expect(page.locator('footer > span').last()).toHaveText(publicVersion);
    }
  }
});


// Inspect the actual JavaScript delivered in both modes, including Vite's
// optimized dependency cache. An equivalent mapping alone does not prove substitution.
for(const [mode,url] of [['dev','http://127.0.0.1:5173/'],['preview','http://127.0.0.1:4173/']]){
  test(`${mode}: only the regenerated encoding payload reaches the browser`,async({page})=>{
    const {createHash}=await import('node:crypto');
    const {winAnsiReplacement:inv}=JSON.parse(await readFile(new URL('../LICENSES/font-data-inventory.json',import.meta.url),'utf8')).standardFonts;
    const hashes=new Set();
    const responses=[];
    page.on('response',response=>{
      if(response.request().resourceType()!=='script')return;
      responses.push(response.text().then(code=>{
        for(const value of code.match(/[A-Za-z0-9+/=]{100,}/g)||[])hashes.add(createHash('sha256').update(value).digest('hex'));
      }));
    });
    await page.goto(url);
    await expect(page.locator('.tool-card')).toHaveCount(4);
    await expect.poll(async()=>{await Promise.all(responses);return hashes.has(inv.replacementEncodedSHA256);}).toBe(true);
    expect(hashes.has(inv.originalEncodedSHA256)).toBe(false);
  });
}

for(const [mode,url] of [['dev','http://127.0.0.1:5173/'],['preview','http://127.0.0.1:4173/']]){
  test(`${mode}: only the official Japan1 replacement WASM reaches the browser`,async({page})=>{
    const {japan1Replacement:review}=JSON.parse(await readFile(new URL('../license-policy.json',import.meta.url),'utf8'));
    const responses=[];
    page.on('response',response=>{
      if(new URL(response.url()).pathname.endsWith('.wasm')){
        // Collect errors as values until the assertion, avoiding an unhandled
        // rejection while Playwright is still loading the document.
        responses.push(response.body().then(bytes=>({hash:inspectWasmResponse(response.url(),response.headers()['content-type']||'',bytes,review.wasmSHA256)})).catch(error=>({error:String(error)})));
      }
    });
    await page.goto(url);const pdf=await PDFDocument.create();pdf.addPage();
    await page.locator('#files').setInputFiles({name:'japan1-check.pdf',mimeType:'application/pdf',buffer:Buffer.from(await pdf.save())});
    await expect.poll(()=>page.locator('.thumb img').evaluate(img=>img.complete&&img.naturalWidth>0)).toBe(true);
    const results=await Promise.all(responses);
    expect(results.filter(result=>result.error)).toEqual([]);
    const seen=results.map(result=>result.hash).filter(hash=>hash!==null);
    expect(seen).toContain(review.wasmSHA256);
    expect(seen.every(hash=>hash===review.wasmSHA256)).toBe(true);
  });
}
