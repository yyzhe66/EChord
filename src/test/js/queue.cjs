const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const script=fs.readFileSync('src/main/resources/static/js/music.js','utf8');
const nodes={},db=new Map();
const $=id=>nodes[id]??={replaceChildren(){},showModal(){}};
let attached=[];
const ctx={base:"/api/music",$,FormData,fetch:async(url,opt)=>{attached.push(opt.body.get("id"));return {ok:true}},element(){},
 document:{body:{dataset:{owner:"test"}}},localStorage:{getItem:k=>db.get(k)},
 data:{songs:[{id:1,title:'A',editable:true,liked:1},{id:2,title:'B',editable:true,liked:1}],items:[],lists:[{id:4,name:'jp'}]}};
vm.runInNewContext('let queue=[],index=0,mode=0;'+script.slice(script.indexOf('function pickSong'),script.indexOf('let lyricRequest='))+script.slice(script.indexOf('const orders='),script.indexOf('function setMode')),ctx);
(async()=>{
 await $('late').onchange({target:{files:['A.lrc','B.LRC','Missing.lrc'].map(n=>new File(['sample'],n))}});
 assert.deepEqual(attached,['1','2']);
 for(const view of ['收藏','曲库']){
  db.set(ctx.orderKey(view),'[2,1]');
  assert.equal(ctx.listSongs(view)[0].id,2);
 }
 vm.runInNewContext('sourceView=4;queue=data.songs;planNext()',ctx);
 assert.match($('origin').title,/jp/);assert.equal(vm.runInNewContext('queue[nextIndex].title',ctx),'B');
 console.log('PASS lyrics selection, custom lists, source and next track');
ctx.play=ctx.planNext;
vm.runInNewContext('queue=data.songs.slice();planNext()',ctx);
ctx.playNext({id:3,title:'C'});
ctx.playNext({id:3,title:'C'});
assert.equal(vm.runInNewContext('queue.length',ctx),3);
assert.equal(vm.runInNewContext('queue[nextIndex].title',ctx),'C');
ctx.advance(true);
assert.equal(vm.runInNewContext('queue[index].id',ctx),3);
assert.equal(vm.runInNewContext('queue[nextIndex].title',ctx),'B');
vm.runInNewContext('mode=2;planNext()',ctx);
const expected=vm.runInNewContext('upcoming[0].id',ctx);
ctx.advance(false);
assert.equal(vm.runInNewContext('queue[index].id',ctx),expected);
vm.runInNewContext('mode=1;planNext()',ctx);
ctx.playNext({id:4,title:'D'});
ctx.advance(true);
assert.equal(vm.runInNewContext('queue[index].id',ctx),4);
console.log('PASS play next, dedup, shuffle preview and repeat override');

})();
const player={audio:{currentTime:30},queue:[{id:1},{id:2},{id:3}],index:2,played:[1],priority:new Set(),upcoming:[],play(){}};
vm.runInNewContext(script.slice(script.indexOf('function previousTrack'),script.indexOf("$('prev').onclick"))+script.slice(script.indexOf('function outsideDialog'),script.indexOf('for(const dialog of')),player);
player.previousTrack();
assert.equal(player.index,0);
assert.equal(player.upcoming[0].id,3);
player.previousTrack();
assert.equal(player.index,2);
const dialog={getBoundingClientRect:()=>({left:10,right:50,top:10,bottom:50})};
assert.equal(player.outsideDialog(dialog,{target:dialog,clientX:30,clientY:30}),false);
assert.equal(player.outsideDialog(dialog,{target:dialog,clientX:5,clientY:30}),true);
console.log('PASS previous and dialog bounds');
