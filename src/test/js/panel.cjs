const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const js=fs.readFileSync('src/main/resources/static/js/music.js','utf8'),html=fs.readFileSync('src/main/resources/templates/index.html','utf8');
assert.match(html,/id="volume"[^>]*><button id="lyricsBtn"/);
const nodes={art:{},lyricPanel:{hidden:true},lyricsBtn:{setAttribute(k,v){this[k]=v}}};
const ctx={$:id=>nodes[id],icon:(b,k)=>b.key=k,syncLyrics(){},active:-1};
vm.runInNewContext(js.slice(js.indexOf('function setLyricPanel'),js.indexOf("$('hideLyrics').onclick")),ctx);
for(const open of [true,false,true]){
 nodes.lyricsBtn.onclick();assert.equal(nodes.lyricPanel.hidden,!open);
 assert.equal(nodes.lyricsBtn.key,open?'collapse':'expand');
 assert.equal(nodes.lyricsBtn['aria-expanded'],String(open));
}
ctx.setLyricPanel(false);assert.equal(nodes.lyricsBtn.key,'expand');
assert.match(html,/<button id="likeNow"[^>]*><\/button><button id="soundButton"/);
(async()=>{
 const like={setAttribute(k,v){this[k]=v}},calls=[];
 const songs=new Map([[1,{id:1,liked:0}],[2,{id:2,liked:1}]]);
 const c={$:()=>like,icon:(b,k,label)=>b.label=label,data:{byId:songs},queue:[],index:0,
  act:async(op,id)=>{calls.push(op+id);assert(like.disabled);if(op==='like')songs.set(id,{id,liked:1})}};
 vm.runInNewContext(js.slice(js.indexOf('function syncLike'),js.indexOf('let page=0, pageKey')),c);
 c.syncLike();assert(like.disabled);await like.onclick();assert.equal(calls.length,0);
 c.queue=[{id:1},{id:2}];c.syncLike();assert(!like.disabled);assert.equal(like['aria-pressed'],'false');
 await like.onclick();assert.equal(calls[0],'like1');assert.equal(like['aria-pressed'],'true');assert(!like.disabled);
 c.index=1;c.syncLike();assert.equal(like.label,'取消收藏当前歌曲');await like.onclick();assert.equal(calls[1],'unlike2');
 console.log('PASS lyric toggle, footer order, close state and current-song like');
})().catch(e=>{console.error(e);process.exitCode=1});
