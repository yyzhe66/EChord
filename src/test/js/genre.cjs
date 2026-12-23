const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const script=fs.readFileSync('src/main/resources/static/js/music.js','utf8');
const part=(a,b)=>script.slice(script.indexOf(a),script.indexOf(b,script.indexOf(a)));
const list=()=>({options:[],replaceChildren(...o){this.options=o}});
const genres=list(),choice=list(),notice={};genres.options=[{value:'Jazz'},{value:'Pop'}];
let answers=[],asked=[],sent=[];
const ctx={URLSearchParams,Error,Option:function(text,value){this.text=text;this.value=value},
 $:id=>id==='genres'?genres:notice,document:{querySelectorAll:()=>[choice]},
 ask:async title=>{asked.push(title);return answers.shift()},report:e=>{notice.textContent=e.message},
 request:async(path,body)=>sent.push([path,Object.fromEntries(body)]),refresh:async()=>{},
 data:{songs:[{genre:'Rock / Pop'},{genre:'Pop'},{genre:'K-Pop'},{genre:null}],genres:[]}};
vm.runInNewContext(part('const presetGenres=','let refreshSeq=')+part('async function editGenre','function render()'),ctx);
(async()=>{
 ctx.fillGenres();assert.deepEqual(genres.options.map(o=>o.value),['Jazz','Pop']);
 ctx.data.genres=[{id:1,name:'Pop'}];ctx.fillGenres();
 assert.deepEqual(genres.options.map(o=>o.value),['Pop']);
 assert.deepEqual(choice.options.map(o=>o.value),['','Pop']);

 answers=['流行',null];await ctx.editGenre('rename',{id:1,name:'Pop'});
 assert.match(asked[1],/全站 2 首歌曲/);assert.equal(sent.length,0);
 answers=['流行',true];await ctx.editGenre('rename',{id:1,name:'Pop'});
 assert.deepEqual(sent.pop(),['/genre',{op:'rename',id:'1',name:'流行'}]);
 asked=[];answers=['Blues'];await ctx.editGenre('rename',{id:2,name:'Jazz'});
 assert.equal(asked.length,1);assert.equal(sent.length,1);
 answers=['Jazz'];await ctx.editGenre('rename',{id:2,name:'Jazz'});assert.equal(sent.length,1);
 console.log('PASS');
})().catch(e=>{console.error(e);process.exitCode=1});
