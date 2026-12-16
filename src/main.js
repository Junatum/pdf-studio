// SPDX-License-Identifier: GPL-3.0-or-later
import appIcon from '../icon.png?url';
import {version} from '../package.json';
import {PDFDocument} from 'pdf-lib';
import {zipSync} from 'fflate';
import {LIMITS,angle,move,ranges} from './model.js';
import {makePdf} from './engine.js';
import {openPdf,canvasFor,imageBytes} from './render.js';
import {languages,translate,copyrightText} from './i18n.js';
const app=document.querySelector('#app');
const get=k=>{try{return localStorage.getItem(k)}catch{return null}};const set=(k,v)=>{try{localStorage.setItem(k,v)}catch{}};
let lang=get('pdf-studio-lang')||navigator.language.slice(0,2);if(!languages.includes(lang))lang='en';let theme=get('pdf-studio-theme')|| (matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light');
let pages=[],sources=new Map(),selected=new Set(),thumbs=new Map(),busy=false,serial=0,drag=null,status='',range='',format='png';const t=k=>translate(lang,k);
function el(tag,attrs={},...children){const n=document.createElement(tag);for(const [k,v] of Object.entries(attrs)){if(k.startsWith('on'))n.addEventListener(k.slice(2),v);else if(k==='class')n.className=v;else if(k==='disabled'||k==='checked')n[k]=v;else n.setAttribute(k,v);}for(const child of children.flat())if(child!=null)n.append(child);return n;}
const button=(label,fn,disabled=false,cls='')=>el('button',{type:'button',onclick:fn,disabled,class:cls},label);
// Native dialog backdrop events target the dialog itself. Check the actual
// bounds and require the gesture to start outside to preserve text selection.
function showDialog(dialog){
  const outside=event=>{
    const rect=dialog.getBoundingClientRect();
    return event.target===dialog&&(event.clientX<rect.left||event.clientX>=rect.right||event.clientY<rect.top||event.clientY>=rect.bottom);
  };
  let backdropDown=false;
  dialog.addEventListener('pointerdown',event=>{backdropDown=event.isPrimary&&event.button===0&&outside(event);});
  dialog.addEventListener('pointercancel',()=>{backdropDown=false;});
  dialog.addEventListener('click',event=>{
    const dismiss=backdropDown&&outside(event);
    backdropDown=false;
    if(dismiss&&dialog.open)dialog.close();
  });
  document.body.append(dialog);
  dialog.showModal();
}
function themeIcon(mode){
  const ns='http://www.w3.org/2000/svg';
  const svg=document.createElementNS(ns,'svg');
  for(const [key,value] of Object.entries({viewBox:'0 0 24 24',width:'20',height:'20',fill:'none',stroke:'currentColor','stroke-width':'2','stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':'true',focusable:'false','data-icon':mode==='dark'?'sun':'moon'}))svg.setAttribute(key,value);
  const shape=(tag,attrs)=>{const node=document.createElementNS(ns,tag);for(const [key,value] of Object.entries(attrs))node.setAttribute(key,value);svg.append(node);};
  if(mode==='dark'){
    shape('circle',{cx:12,cy:12,r:4});
    shape('path',{d:'M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42'});
  }else{
    shape('path',{d:'M20.985 12.486a9 9 0 1 1-9.471-9.471 7 7 0 0 0 9.471 9.471Z'});
  }
  return svg;
}

function save(bytes,name,mime){const url=URL.createObjectURL(new Blob([bytes],{type:mime}));const a=el('a',{href:url,download:name});document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);}
function releaseThumb(id){if(thumbs.has(id))URL.revokeObjectURL(thumbs.get(id));thumbs.delete(id);}
async function thumbnail(p){releaseThumb(p.id);const canvas=await canvasFor(p,sources.get(p.source),360,130000);const bytes=await imageBytes(canvas,'image/png');thumbs.set(p.id,URL.createObjectURL(new Blob([bytes],{type:'image/png'})));}
async function job(fn){if(busy)return;busy=true;status='busy';draw();try{await fn();status='ready';}catch(e){console.error(e);status=['range','limit','unsupported'].includes(e.message)?e.message:'error';}finally{busy=false;draw();}}
async function add(files){if(!files.length)return;await job(async()=>{const batch=[...files];if(sources.size+batch.length>LIMITS.files||[...sources.values()].reduce((s,x)=>s+x.bytes.byteLength,0)+batch.reduce((s,x)=>s+x.size,0)>LIMITS.bytes)throw Error('limit');const staged=[];try{let total=pages.length;for(const file of batch){const bytes=new Uint8Array(await file.arrayBuffer());const pdf=bytes[0]===37&&bytes[1]===80&&bytes[2]===68&&bytes[3]===70;const png=bytes[0]===137&&bytes[1]===80&&bytes[2]===78&&bytes[3]===71;const jpg=bytes[0]===255&&bytes[1]===216;const id=++serial;let source={id,name:file.name,bytes,kind:pdf?'pdf':'image',mime:png?'image/png':'image/jpeg'};staged.push(source);if(pdf){source.edit=await PDFDocument.load(bytes,{updateMetadata:false});source.view=await openPdf(bytes);source.count=await source.view.getPageCount();if(source.count!==source.edit.getPageCount())throw Error('error');}else if(png||jpg){const bitmap=await createImageBitmap(new Blob([bytes],{type:source.mime}));try{if(bitmap.width*bitmap.height>LIMITS.pixels)throw Error('limit');}finally{bitmap.close();}source.count=1;}else throw Error('unsupported');total+=source.count;if(total>LIMITS.pages)throw Error('limit');}const incoming=[];for(const source of staged){sources.set(source.id,source);for(let i=0;i<source.count;i++){const p={id:++serial,source:source.id,index:i,rotation:0};incoming.push(p);await thumbnail(p);}}pages.push(...incoming);}catch(e){for(const source of staged){sources.delete(source.id);await source.view?.destroy().catch(()=>{});}for(const id of thumbs.keys())if(!pages.some(p=>p.id===id))releaseThumb(id);throw e;}});}
async function prune(){for(const [id,s] of sources)if(!pages.some(p=>p.source===id)){sources.delete(id);await s.view?.destroy().catch(()=>{});}}
function remove(ids){return job(async()=>{pages=pages.filter(p=>!ids.has(p.id));for(const id of ids){selected.delete(id);releaseThumb(id);}await prune();});}
function rotate(ids){return job(async()=>{for(const p of pages)if(ids.has(p.id)){p.rotation=angle(p.rotation+90);await thumbnail(p);}});}
function clear(){if(pages.length&&confirm(t('confirm')))remove(new Set(pages.map(p=>p.id)));}
function changeOrder(from,to){if(busy)return;pages=move(pages,from,to);draw();}
async function preview(p){if(busy)return;await job(async()=>{const canvas=await canvasFor(p,sources.get(p.source),1800);const dlg=el('dialog',{class:'preview'},el('header',{},el('strong',{},t('preview')),button(t('close'),()=>dlg.close())),canvas);dlg.addEventListener('close',()=>{canvas.width=canvas.height=0;dlg.remove();});showDialog(dlg);});}
function draw(){document.documentElement.lang=lang;document.documentElement.dataset.theme=theme;document.title=lang==='ko'?'PDF Studio': 'PDF Studio';app.replaceChildren();const picker=el('input',{type:'file',accept:'.pdf,.png,.jpg,.jpeg,application/pdf,image/png,image/jpeg',multiple:'',id:'files',onchange:e=>add([...e.target.files]),disabled:busy});const langs=el('select',{'aria-label':t('lang'),onchange:e=>{lang=e.target.value;set('pdf-studio-lang',lang);draw();}},...languages.map(l=>el('option',{value:l},({ko:'🇰🇷 한국어',en:'🇺🇸 English',ja:'🇯🇵 日本語'})[l])));langs.value=lang;
const header=el('header',{class:'top'},el('div',{class:'brand'},el('img',{src:appIcon,alt:'',width:'40',height:'40'}),el('div',{},el('h1',{},'PDF Studio'),el('small',{},'by SmartSafeHub'))),el('div',{class:'row'},langs,button(themeIcon(theme),()=>{theme=theme==='dark'?'light':'dark';set('pdf-studio-theme',theme);draw();},false,'theme-toggle'),button('?',()=>{const d=el('dialog',{},el('h2',{},t('help')),el('p',{},t('warning')),el('p',{},t('limit')),el('p',{},'GPL-3.0-or-later'),el('p',{},el('a',{class:'legal-link',href:'./legal.html',target:'_blank',rel:'noopener noreferrer'},t('license'))),button(t('close'),()=>d.close()));d.addEventListener('close',()=>d.remove());showDialog(d);})));
const [themeButton,helpButton]=header.querySelectorAll('button');themeButton.setAttribute('aria-label',t('theme'));themeButton.title=t('theme');helpButton.setAttribute('aria-label',t('help'));
const input=el('section',{class:'drop'+(pages.length?' compact':''),ondragover:e=>{e.preventDefault();if(!busy)e.currentTarget.classList.add('drag-over');},ondragleave:e=>{if(!e.currentTarget.contains(e.relatedTarget))e.currentTarget.classList.remove('drag-over');},ondrop:e=>{e.preventDefault();e.currentTarget.classList.remove('drag-over');if(!busy)add(e.dataTransfer.files);}},el('div',{class:'upload-copy'},el('img',{class:'upload-icon',src:appIcon,alt:'',width:'56',height:'56'}),el('h2',{},t(pages.length?'addMore':'start')),el('p',{},t('dropHint'))),el('div',{class:'upload-actions'},button(t('add'),()=>picker.click(),busy,'primary'),picker,el('small',{},t('limit'))));
const toolbar=el('div',{class:'toolbar'},el('strong',{},`${t('pages')} ${pages.length} · ${selected.size} ${t('selected')}`),button(t('all'),()=>{selected=new Set(pages.map(p=>p.id));draw();},busy||!pages.length),button(t('none'),()=>{selected.clear();draw();},busy||!selected.size),button(t('rotate'),()=>rotate(new Set(selected)),busy||!selected.size),button(t('remove'),()=>remove(new Set(selected)),busy||!selected.size),button(t('clear'),clear,busy||!pages.length));
const grid=el('div',{class:'pages'},...pages.map((p,i)=>{const s=sources.get(p.source);const card=el('article',{class:'page'+(selected.has(p.id)?' active':''),draggable:String(!busy),ondragstart:e=>{drag=i;e.dataTransfer.setData('text/plain',String(i));},ondragover:e=>e.preventDefault(),ondrop:e=>{e.preventDefault();e.stopPropagation();if(drag!==null)changeOrder(drag,i);drag=null;},ondragend:()=>{drag=null;}},el('div',{class:'pagehead'},el('label',{},el('input',{type:'checkbox',checked:selected.has(p.id),disabled:busy,onchange:e=>{e.target.checked?selected.add(p.id):selected.delete(p.id);draw();}}),` ${i+1}`),button('↗',()=>preview(p),busy)),el('button',{class:'thumb',type:'button',disabled:busy,onclick:()=>preview(p),'aria-label':`${t('preview')} ${i+1}`},thumbs.has(p.id)?el('img',{src:thumbs.get(p.id),alt:`${t('pages')} ${i+1}`}):'…'),el('small',{class:'filename',title:s.name},`${s.name} · ${p.index+1}`),el('div',{class:'row actions'},button('←',()=>changeOrder(i,i-1),busy||i===0),button('→',()=>changeOrder(i,i+1),busy||i===pages.length-1),button('↻',()=>rotate(new Set([p.id])),busy),button('×',()=>remove(new Set([p.id])),busy)));for(const [j,k] of ['left','right','rotate','remove'].entries()){const b=card.querySelector('.actions').children[j];b.title=t(k);b.setAttribute('aria-label',t(k));}return card;}));
const rangeInput=el('input',{type:'text',placeholder:'1-3, 4-6','aria-label':t('range'),value:range,oninput:e=>range=e.target.value,disabled:busy});const fmt=el('select',{'aria-label':t('format'),onchange:e=>format=e.target.value,disabled:busy},el('option',{value:'png'},'PNG'),el('option',{value:'jpg'},'JPG'));fmt.value=format;
const exports=el('aside',{class:'exports','aria-label':t('output')},el('h2',{},t('output')),el('small',{},t('saveHint')),button(t('export'),()=>job(async()=>save(await makePdf(pages,sources),'document.pdf','application/pdf')),busy||!pages.length,'primary'),el('div',{class:'export-group'},el('label',{},t('range'),rangeInput),el('small',{},t('splitHint')),button(t('split'),()=>job(async()=>{const groups=ranges(range,pages.length);if(groups.length>LIMITS.pages||groups.reduce((n,g)=>n+g.length,0)>LIMITS.pages)throw Error('limit');const out={};for(let i=0;i<groups.length;i++)out[`part-${i+1}.pdf`]=await makePdf(groups[i].map(j=>pages[j]),sources);save(zipSync(out,{level:0}),'pdf-parts.zip','application/zip');}),busy||!pages.length)),el('div',{class:'export-group'},el('label',{},t('format'),fmt),el('small',{},t('imageHint')),button(t('images'),()=>job(async()=>{const out={};let size=0;for(let i=0;i<pages.length;i++){const canvas=await canvasFor(pages[i],sources.get(pages[i].source),2048);const bytes=await imageBytes(canvas,format==='png'?'image/png':'image/jpeg');size+=bytes.length;if(size>LIMITS.bytes)throw Error('limit');out[`page-${String(i+1).padStart(3,'0')}.${format}`]=bytes;}save(zipSync(out,{level:0}),'pdf-images.zip','application/zip');}),busy||!pages.length)),el('small',{},t('warning')));
const tools=el('section',{class:'welcome-tools','aria-label':t('tools')},el('h2',{},t('tools')),el('div',{class:'tool-grid'},...['mergeTool','organizeTool','splitTool','convertTool'].map((key,i)=>el('article',{class:'tool-card'},el('span',{class:'tool-symbol','aria-hidden':'true'},['⊞','↕','✂','⇄'][i]),el('h3',{},t(key)),el('p',{},t(key+'Desc'))))));
const privacy=el('div',{class:'privacy-note'},el('span',{'aria-hidden':'true'},'✓'),el('div',{},el('strong',{},t('privateTitle')),el('p',{},t('privacy'))));
const workspace=el('div',{class:'workspace'},el('section',{class:'editor','aria-label':t('organizeTool')},el('h2',{},t('organizeTool')),toolbar,grid),exports);
app.append(header,el('main',{class:pages.length?'editing':'welcome'},input,el('div',{class:'status',role:'status','aria-live':'polite'},status?t(status):''),pages.length?workspace:tools,privacy),el('footer',{},el('span',{},copyrightText()),el('span',{},'v'+version.split('-')[0])));}
draw();
