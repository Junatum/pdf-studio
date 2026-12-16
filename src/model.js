// SPDX-License-Identifier: GPL-3.0-or-later
export const LIMITS={files:30,bytes:100*1024*1024,pages:300,pixels:12_000_000};
export const angle = n => ((n%360)+360)%360;
export function move(items,from,to){if(!Number.isInteger(from)||!Number.isInteger(to)||from<0||to<0||from>=items.length||to>=items.length)return items.slice();const result=items.slice();result.splice(to,0,result.splice(from,1)[0]);return result;}
export function ranges(value,count){const groups=value.split(',').map(s=>s.trim());if(!groups.length||groups.some(s=>!/^\d+(?:\s*-\s*\d+)?$/.test(s)))throw Error('range');return groups.map(s=>{const [a,b=a]=s.split('-').map(Number);if(a<1||b<a||b>count)throw Error('range');return Array.from({length:b-a+1},(_,i)=>a+i-1);});}
export function dimensions(width,height,scale=1,max=LIMITS.pixels){if(!(width>0&&height>0&&scale>0))throw Error('size');const factor=Math.min(scale,Math.sqrt(max/(width*height)),8192/width,8192/height);return {width:Math.max(1,Math.floor(width*factor)),height:Math.max(1,Math.floor(height*factor)),scale:factor};}
