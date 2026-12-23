const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const script=fs.readFileSync('src/main/resources/static/js/music.js','utf8');
const part=(a,b)=>script.slice(script.indexOf(a),script.indexOf(b,script.indexOf(a)));
const ctx={};vm.runInNewContext(part('function vivid','$(\'art\').onload')+part('function createBeat','const trackBeat')+';Object.assign(globalThis,{vivid,createBeat})',ctx);
const run=(gap,base,kick,fps=60)=>{
 const beat=ctx.createBeat(),hits=[],levels=[];
 for(let t=0;t<10000;t+=1000/fps){const r=beat(base+kick*Math.exp(-(t%gap)/70),t+1000);if(t>2000){if(r.hit)hits.push(t);levels.push(r.level)}}
 return {hits,span:Math.max(...levels)-Math.min(...levels)};
};
const loud=run(500,.7,.25),quiet=run(500,.45,.25);
assert(Math.abs(loud.hits.length-16)<=1&&Math.abs(quiet.hits.length-16)<=1);
assert(loud.span>.5&&quiet.span>.5);
assert(Math.abs(run(500,.7,.25,144).hits.length-16)<=1);
const fast=run(200,.6,.35);
for(let i=1;i<fast.hits.length;i++)assert(fast.hits[i]-fast.hits[i-1]>=340);
assert.equal(run(500,.8,0).hits.length,0);
const light=s=>s.match(/\d+/g).map(v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4}).reduce((n,v,i)=>n+v*[.2126,.7152,.0722][i],0);
for(const c of [[250,240,60],[20,16,40],[128,128,128],[90,200,255],[255,255,255]]){
 const l=light(ctx.vivid(c,.13,.07));assert(l<.14&&l>.06,c+' '+l);
}
console.log('PASS');
