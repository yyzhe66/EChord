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
console.log('PASS lyric toggle, footer order and close state');
