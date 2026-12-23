'use strict';
const $=id=>document.getElementById(id); let audio=$('player'); const base='/api/music';
const guest=document.body.dataset.guest==='true';

const decks=[audio,new Audio()],filters=[],gains=new Map();
let fadeLength=0,fadeTimer;
function listen(type,fn){
 for(const d of decks)d.addEventListener(type,e=>{if(d===audio)fn(e)});
}
function setupSound(){
 for(const id of ['transitionMode','fadeSeconds','visual']){
  const input=$(id);input.value=pref(id)??input.value;
  input.oninput=()=>{pref(id,input.value);$('fadeLabel').textContent=$('fadeSeconds').value+' 秒';$('fadeSeconds').disabled=$('transitionMode').value!=='fade';preloadNext()};
  input.oninput();
 }
 for(const hz of [60,250,1000,4000,12000]){
  const label=element('label',hz>=1000?hz/1000+' kHz':hz+' Hz',$('eq'));
  const input=element('input','',label);input.type='range';input.min=-12;input.max=12;input.value=pref('band'+hz)??0;
  const out=element('output','',label);
  const band={hz,input};filters.push(band);
  input.oninput=()=>{out.textContent=input.value+' dB';pref('band'+hz,+input.value);if(band.node)band.node.gain.setTargetAtTime(+input.value,context.currentTime,.02)};
  input.oninput();
 }
 $('flat').onclick=()=>filters.forEach(({input})=>{input.value=0;input.oninput()});
 listen('pause',()=>{if(audio.paused){stopFade();remember()}});
 listen('play',()=>{analyse();preloadNext()});
 listen('seeking',()=>{if(audio.currentTime>.1)stopFade()});
 listen('volumechange',()=>{for(const d of decks){if(d!==audio){d.volume=audio.volume;d.muted=audio.muted}}});
}
function wireSound(){
 let output=context.destination;
 for(const band of filters){
  const node=band.node=context.createBiquadFilter();
  node.type='peaking';node.frequency.value=band.hz;node.gain.value=+band.input.value;
  node.connect(output);output=node;
 }
 analyser=context.createAnalyser();analyser.fftSize=1024;analyser.smoothingTimeConstant=.45;
 bins=new Uint8Array(analyser.frequencyBinCount);
 for(const d of decks){
  const gain=context.createGain();gains.set(d,gain);
  context.createMediaElementSource(d).connect(gain);gain.connect(output);gain.connect(analyser);
 }
}
function standby(){return decks.find(d=>d!==audio)}
function stopFade(){
 clearTimeout(fadeTimer);standby().pause();
 for(const g of gains.values()){g.gain.cancelScheduledValues(0);g.gain.value=1}
}
function preloadNext(){
 const d=standby(),song=queue[nextIndex];
 if(!song||!d.paused||$('transitionMode').value==='normal')return;
 if(d.dataset.track!==String(song.id)){
  d.preload='auto';d.dataset.track=song.id;d.src=base+'/audio/'+song.id;
 }
}
function switchDeck(s){
 const old=audio,d=standby(),duration=fadeLength;fadeLength=0;
 if(!duration)stopFade();
 old.onpause?.();old.onplaying=old.onpause=old.onseeking=old.onseeked=old.onwaiting=null;
 audio=d;
 if(!duration)old.pause();
 if(d.dataset.track!==String(s.id)||!d.getAttribute('src')){
  d.dataset.track=s.id;d.src=base+'/audio/'+s.id;
 }else if(d.currentTime>0)d.currentTime=0;
 d.volume=old.volume;d.muted=old.muted;d.defaultPlaybackRate=d.playbackRate=+$('speed').value;
 if(duration){
  const t=context.currentTime;
  for(const [deck,node] of gains){
    node.gain.cancelScheduledValues(t);node.gain.setValueAtTime(deck===d?0:1,t);
    node.gain.linearRampToValueAtTime(deck===d?1:0,t+duration);
  }
  fadeTimer=setTimeout(()=>{stopFade();preloadNext()},duration*1000+30);
 }
}
function transition(){
 if(audio.paused||audio.seeking||!audio.duration||!standby().paused||standby().readyState<3||
   standby().dataset.track!==String(queue[nextIndex]?.id))return;
 const left=(audio.duration-audio.currentTime)/audio.playbackRate;
 if($('transitionMode').value==='fade'&&gains.size===2&&left>0&&left<=Math.min(+$('fadeSeconds').value,audio.duration/2/audio.playbackRate)){
   fadeLength=left;advance(true);
 }else if($('transitionMode').value==='gapless'&&left<=.018)advance(true);
}
function spectrum(){
 analyser.getByteFrequencyData(bins);
 const mirror=$('visual').value==='mirror';
 pen.fillStyle='#ebceff';
 for(let i=0;i<60;i++){
  const h=2+bins[Math.floor(i*i/10)]*.47;
  pen.fillRect(i*15,mirror?65-h/2:130-h,10,h);
 }
}

// Personal workspace, isolated by account
function pref(k,v){
 const key=JSON.stringify(['studio',document.body.dataset.owner,k]);
 try{if(v===undefined)return JSON.parse(localStorage.getItem(key));localStorage.setItem(key,JSON.stringify(v));
}
 catch{report(Error('浏览器存储空间不足或不可用'));return false}
}
function remember(){
 if(guest||pref('resumeEnabled')===false)return;
 pref('session',queue.length?{id:queue[index].id,sourceView,mode,time:audio.currentTime,
 ids:queue.map(x=>x.id),next:upcoming.map(x=>x.id),priority:[...priority]}:null);
}
let restored=false;
function restoreSession(){
 if(restored||guest||pref('resumeEnabled')===false)return;
 restored=true;
 const saved=pref('session');if(!saved)return;
 const songs=new Map(data.songs.filter(x=>x.ready).map(x=>[x.id,x]));
 if(!songs.has(saved.id))return;
 queue=saved.ids.map(id=>songs.get(id)).filter(Boolean);index=queue.indexOf(songs.get(saved.id));
 sourceView=saved.sourceView;lastQueue=queue;lastMode=saved.mode;
 upcoming=saved.next.map(id=>songs.get(id)).filter(Boolean);
 saved.priority.filter(id=>songs.has(id)).forEach(id=>priority.add(id));
 setMode(saved.mode);play(saved.time||0);
}
function saveDescription(list,tools){
 const key='description-'+list.id;
 const note=element('p',pref(key)||'',tools);note.className='description';
 button(tools,'歌单描述',async()=>{
   const d=$('descriptionBox');$('descriptionText').value=note.textContent;d.returnValue='cancel';
   d.onclose=()=>{if(d.returnValue==='save'){note.textContent=$('descriptionText').value.trim();pref(key,note.textContent)}};
   d.showModal();
 });
}
function daily(ready,recent){
 const day=new Date().toDateString(),artists=new Set([...recent.slice(0,8),...ready.filter(x=>x.liked)].map(x=>x.artist));
 const score=s=>[...s.id+day].reduce((n,c)=>Math.imul(n^c.charCodeAt(0),16777619)>>>0,2166136261)/4294967296
  +.45*artists.has(s.artist)+.25*!!s.liked-.65*recent.slice(0,3).includes(s);
 const picks=ready.slice().sort((a,b)=>score(b)-score(a)).slice(0,6);
 if(picks[0]&&!queue[index])$('discArt').src=base+'/cover/'+picks[0].id;
 const box=$('daily');box.replaceChildren();$('dailyTitle').hidden=!picks.length;
 for(const s of picks){
  const b=button(box,'',()=>{sourceView='首页';queue=picks.slice();index=queue.indexOf(s);play()});
  element('img','',b).src=base+'/cover/'+s.id;
  element('strong',s.title,b);element('small',s.artist,b);
  b.oncontextmenu=e=>songMenu(e,s);
 }
}
function appendSong(s){
 if(!queue.length)return playNext(s);
 if(queue[index].id===s.id)return report(Error('正在播放这首歌'));
 if(!queue.some(x=>x.id===s.id))queue.push(s);
 priority.delete(s.id);
 upcoming=upcoming.filter(x=>x.id!==s.id&&x!==queue[index]);
 upcoming.push(queue.find(x=>x.id===s.id));planNext();remember();
 $('notice').textContent='已放到队尾 · '+s.title;
}
function queueTools(box){
 button(box.lastElementChild,'清空待播',()=>{queue=[queue[index]];index=0;planNext();remember()});
}
function queueRow(box,song,i){
 const row=element('div','',box);row.className='qrow';
 const move=j=>{
  if(j<0||j>=upcoming.length)return;
  upcoming.splice(j,0,...upcoming.splice(i,1));priority.clear();planNext();remember();
 };
 row.draggable=true;
 row.ondragstart=e=>e.dataTransfer.setData('text/plain',String(i));
 row.ondragover=e=>e.preventDefault();
 row.ondrop=e=>{e.preventDefault();const from=Number(e.dataTransfer.getData('text/plain'));
 if(Number.isInteger(from)&&upcoming[from]){upcoming.splice(i,0,...upcoming.splice(from,1));priority.clear();planNext();remember()}};
 button(row,'↑',()=>move(i-1)).title='上移';
 button(row,'↓',()=>move(i+1)).title='下移';
 button(row,'×',()=>{
   const current=queue[index];upcoming.splice(i,1);priority.delete(song.id);
   if(song!==current)queue.splice(queue.indexOf(song),1);
   index=queue.indexOf(current);planNext();remember();
 }).title='从队列移除';
 return row;
}
function songMenu(e,s,actions=[]){
 e.preventDefault();const d=$('songMenu');d.replaceChildren();
 element('strong',s.title,d);
 const item=(label,fn)=>button(d,label,()=>{d.close();fn()});
 if(s.ready){
  item('下一首播放',()=>playNext(s));item('添加到队列末尾',()=>appendSong(s));
 }
 item(s.liked?'取消收藏':'收藏',()=>act(s.liked?'unlike':'like',s.id));
 for(const a of actions){
  if(a.tagName==='SELECT'){const select=a.cloneNode(true);select.onchange=()=>{d.close();a.value=select.value;a.onchange()};d.append(select)}
  else item(a.textContent,()=>a.click());
 }
 d.showModal();
 d.style.left=Math.max(6,Math.min(e.clientX,innerWidth-d.offsetWidth-8))+'px';
 d.style.top=Math.max(6,Math.min(e.clientY,innerHeight-d.offsetHeight-8))+'px';
}
function setupProfile(summary){
 const panel=$('profileBox'),name=document.querySelector('#account .menu strong');
 const fallback='/images/Echord_logo_borderless.png';
 let photo,revision=0;
 function preview(url){photo=url;$('portrait').src=url||fallback}
 function showAvatar(url){
  summary.style.backgroundImage=url?'url('+url+')':'';
  summary.style.backgroundSize='cover';
  summary.querySelector('svg').style.visibility=url?'hidden':'';
 }
 showAvatar(pref('avatar'));
 $('profile').textContent='个人资料';
 $('profile').onclick=()=>{
  if(!data)return report(Error('曲库加载中，请稍后再试'));
  $('account').open=false;
  revision++;preview(pref('avatar'));
  $('profileError').textContent='';
  $('nick').value=name.textContent;
  $('bio').value=pref('bio')||'';
  const select=$('signature');
  select.replaceChildren(new Option('暂不设置',''));
  for(const s of data.songs.filter(x=>x.ready))select.add(new Option(s.title+' · '+s.artist,s.id));
  select.value=pref('signature')||'';
  select.onchange=()=>{$('hearSignature').hidden=!select.value};select.onchange();
  const stats=$('myStats');stats.replaceChildren();
  for(const [label,n] of [['收藏',data.songs.filter(x=>x.liked).length],['我的歌单',data.lists.length],['最近播放',new Set(data.history.map(x=>x.id)).size]]){
   const cell=element('div','',stats);element('b',n,cell);element('small',label,cell);
  }
  panel.showModal();
 };
 $('hearSignature').onclick=()=>{
  const s=data.songs.find(x=>x.ready&&x.id===Number($('signature').value));
  if(!s)return;
  sourceView='曲库';queue=listSongs('曲库').filter(x=>x.ready);index=queue.findIndex(x=>x.id===s.id);
  if(index>=0)play();
 };
 $('changeAvatar').onclick=()=>$('avatarFile').click();
 const submit=$('identity').querySelector('[type=submit]');
 $('avatarFile').onchange=async e=>{
  const file=e.target.files[0];e.target.value='';if(!file)return;
  const token=++revision;submit.disabled=true;
  try{
   if(file.size>10485760||!['image/png','image/jpeg','image/webp'].includes(file.type))throw Error();
   const img=await createImageBitmap(file),n=Math.min(img.width,img.height),c=document.createElement('canvas');
   c.width=c.height=256;c.getContext('2d').drawImage(img,(img.width-n)/2,(img.height-n)/2,n,n,0,0,256,256);
   img.close();
   if(token===revision){preview(c.toDataURL('image/jpeg',.88));$('profileError').textContent=''}
  }catch{if(token===revision)$('profileError').textContent='请选择 10 MB 以内的 JPG、PNG 或 WebP 图片'}
  finally{if(token===revision)submit.disabled=false}
 };
 $('resetAvatar').onclick=()=>{revision++;preview(null);submit.disabled=false;$('profileError').textContent=''};
 $('security').ontoggle=()=>{
  $('identity').hidden=$('security').open;
  $('profileTitle').textContent=$('security').open?'修改密码':'个人资料';
  $('security').querySelector('summary').textContent=$('security').open?'‹ 返回个人资料':'修改密码';
  panel.scrollTop=0;
 };
 panel.onclose=()=>{revision++;submit.disabled=false;$('passwordForm').reset();$('security').open=false;$('passwordError').textContent=''};
 $('passwordForm').onsubmit=async e=>{
  e.preventDefault();
  const form=e.currentTarget,fields=new FormData(form),message=$('passwordError');
  if(fields.get('next')!==fields.get('confirm')){message.textContent='两次新密码不一致';return}
  const save=form.querySelector('button');save.disabled=true;
  try{
   await request('/password',new URLSearchParams(fields));
   form.reset();location.replace('/login');
  }catch(err){message.textContent=err.message}
  finally{save.disabled=false}
 };
 $('identity').onsubmit=async e=>{
  e.preventDefault();
  const nick=$('nick').value.trim();if(!nick){$('profileError').textContent='请填写昵称';return}
  submit.disabled=true;
  const draft={avatar:photo||'',bio:$('bio').value.trim(),signature:$('signature').value};
  try{
   if(nick!==name.textContent){
    await request('/action',new URLSearchParams({op:'profile',id:0,list:0,name:nick}));
    name.textContent=nick;
   }

   for(const [key,value] of Object.entries(draft))if(pref(key,value)===false)throw Error('无法保存本机资料，请检查浏览器存储空间');
   showAvatar(draft.avatar);panel.close();$('notice').textContent='资料已更新';
  }catch(err){$('profileError').textContent=err.message}
  finally{submit.disabled=false}
 };
}
function setupPreferences(historyList){
 for(const key of ['resumeEnabled','privateListen','saveSearch','useKeys']){
  const box=$(key);box.checked=pref(key)??(key!=='privateListen');
  box.onchange=()=>{
   pref(key,box.checked);
   if(key==='resumeEnabled'&&!box.checked)pref('session',null);
   if(key==='saveSearch')historyList();
  };
 }
 $('seekStep').value=pref('seekStep')||'5';
 $('seekStep').onchange=()=>pref('seekStep',$('seekStep').value);
}
function openKeys(fromSettings=false){
 $('keysOff').hidden=$('useKeys').checked;
 for(const [id,text] of [['backText','快退'],['aheadText','快进']])$(id).textContent=text+' '+$('seekStep').value+' 秒';
 if(fromSettings)$('settings').close();
 $('keysBox').onclose=()=>{if(fromSettings){$('settings').showModal();$('showKeys').focus()}};
 $('keysBox').showModal();
}
function setupAudioPanel(){
 icon($('soundButton'),'sliders','音效与衔接');
 $('soundButton').onclick=()=>$('soundBox').showModal();
 const presets={flat:[0,0,0,0,0],bass:[5,3,0,-1,0],voice:[-2,-1,3,2,0],bright:[-1,0,0,3,4]};
 const preset=$('eqPreset');
 function identify(){
  preset.value=Object.keys(presets).find(k=>filters.every((b,i)=>+b.input.value===presets[k][i]))||'custom';
 }
 for(const b of filters)b.input.addEventListener('input',identify);
 identify();
 preset.onchange=()=>{const gains=presets[preset.value];if(gains)filters.forEach(({input},i)=>{input.value=gains[i];input.oninput()})};
 $('flat').onclick=()=>{preset.value='flat';preset.onchange()};
}

function setupWorkspace(){
 const collapse=()=>{document.body.classList.toggle('compact',!!pref('compact'))};
 collapse();$('fold').onclick=()=>{pref('compact',!pref('compact'));collapse()};
 if(guest)return;
 const summary=document.querySelector('#account summary');
 setupProfile(summary);
 setupPreferences(historyList);
 const search=$('search');
 function historyList(){
  $('queries').replaceChildren();if(!$('saveSearch').checked)return;
  for(const q of pref('queries')||[])$('queries').append(new Option(q,q));
 }
 historyList();
 search.addEventListener('change',()=>{
  const q=search.value.trim();if($('saveSearch').checked&&q){pref('queries',[q,...(pref('queries')||[]).filter(x=>x!==q)].slice(0,12));historyList()}
 });
 $('showKeys').onclick=()=>openKeys(true);
 $('clearQueries').onclick=()=>{pref('queries',[]);historyList();$('queryStatus').textContent='已清空'};
 document.addEventListener('keydown',e=>{
  if(!$('useKeys').checked||e.altKey||e.ctrlKey||e.metaKey||document.querySelector('dialog[open]')||e.target.closest('input,textarea,select,[contenteditable]'))return;
  const commands={Space:()=>$('pause').click(),KeyM:()=>$('mute').click(),KeyQ:()=>$('showQueue').click(),
   KeyN:()=>$('next').click(),KeyP:()=>$('prev').click(),KeyL:()=>$('lyricsBtn').click(),
   Slash:()=>search.focus(),ArrowRight:()=>audio.currentTime=Math.min(audio.duration||0,audio.currentTime+Number($('seekStep').value)),
   ArrowLeft:()=>audio.currentTime=Math.max(0,audio.currentTime-Number($('seekStep').value))};
  if(e.code==='Space'&&e.target.closest('button,summary')&&e.target.matches(':focus-visible'))return;
  if(e.key==='?'||e.key==='？'){e.preventDefault();return openKeys()}
  if(commands[e.code]){e.preventDefault();commands[e.code]()}
 });
 window.addEventListener('pagehide',remember);
 setInterval(()=>{if(!audio.paused)remember()},4000);
}

let data,view=location.pathname==='/library'?'曲库':'首页',queue=[],index=0,lines=[],active=-1,generation=0;
function element(tag,text,parent){
  const node=document.createElement(tag);
  node.textContent=text;
  parent.append(node);
  return node;
}
function button(parent,text,fn){
  const b=element('button',text,parent);
  b.onclick=fn;
  return b;
}
function report(e){$('notice').textContent=e.message}
async function request(path='',body){
  const r=await fetch(base+path,body?{method:'POST',headers:{'X-CSRF':$('token').value},body}:{});
  if(r.redirected){remember();location.assign('/login');throw Error('登录已失效，请重新登录')}
  if(path==='/genre'&&r.status===409)throw Error('流派已存在、已被歌曲使用或已变更，请刷新后检查');
  if(path==='/password'&&r.status===400)throw Error('请核对当前密码，并使用不同的新密码（至少 8 个字符、最多 72 字节）');
  if(!r.ok)throw Error(({400:'请检查输入、音频格式及歌词时间标签',403:'权限不足，请重新登录核对身份',409:'记录已存在，请检查重名或重复音频',413:'文件过大'})[r.status]||'操作失败，请检查数据库连接及文件');
  if(!body||path==='/metadata'||path==='/scan')return r.json();
}
let ranking=[],requestId=0;
async function chart(){
  const version=++requestId;
  ranking=[];if(locateSong==null)render();
  try{
    const rows=await request('/chart?days='+$('days').value+'&top='+$('top').value);
    if(version===requestId&&view==="热门排行"){ranking=rows;render()}
  }catch(e){report(e)}
}
$('days').onchange=$('top').onchange=chart;
// 数据库中的流派为准；数据库还没有流派时使用页面内置建议
const presetGenres=Array.from($('genres').options||[],o=>o.value);
function fillGenres(){
  const names=data.genres?.length?data.genres.map(g=>g.name):presetGenres;
  $('genres').replaceChildren(...names.map(name=>new Option(name,name)));
  for(const select of document.querySelectorAll('.genreChoices'))
    select.replaceChildren(new Option('选择流派…',''),...names.map(name=>new Option(name,name)));
}
let refreshSeq=0;
async function refresh(){
  const seq=++refreshSeq;
  if(guest){data={songs:[],history:[],lists:[],items:[]};render();return}
  const fresh=await request();
  if(seq!==refreshSeq)return;
  data=fresh;
  fillGenres();
  data.byId=new Map(data.songs.map(s=>[s.id,s]));
  for(const s of data.songs)s.searchText=[s.title,s.artist,s.album,s.genre].join(' ').toLowerCase();
  restoreSession();
  if(view==="热门排行")return chart();
  render();
}
async function act(op,id=0,list=0,name=''){
  if(name===null)return;
  try{
    await request('/action',new URLSearchParams({op,id,list,name}));

    if(op==='add')orders.delete(Number(list));
    if(op==='delete')view='曲库';
    await refresh();
    $('notice').textContent='已保存';
  }catch(e){report(e)}
}
let page=0, pageKey='', locateSong, searchTimer;
const coverObserver=window.IntersectionObserver && new IntersectionObserver(entries=>{
  for(const entry of entries)if(entry.isIntersecting){
    const b=entry.target;
    b.style.backgroundImage='url('+base+'/cover/'+b.dataset.song+')';
    coverObserver.unobserve(b);
  }
},{rootMargin:'220px'});
async function editGenre(op,genre){
  const id=genre?.id??0;
  let name='';
  if(op==='delete'){
    if(!await ask('删除流派「'+genre.name+'」？仅能删除未使用的流派。'))return;
  }else{
    name=await ask(op==='create'?'新增流派':'重命名流派',genre?.name??'');
    if(name==null)return;
    name=name.trim();
    if(!name||name.length>50||name.includes('/'))return report(Error('请输入 1–50 个字符，不能包含 /'));
    if(op==='rename'){
      if(name===genre.name)return;
      const used=data.songs.filter(s=>(s.genre||'').split(' / ').includes(genre.name)).length;
      if(used&&!await ask('将「'+genre.name+'」改为「'+name+'」？全站 '+used+' 首歌曲的流派会一起改变，对所有用户生效。'))return;
    }
  }
  try{
    await request('/genre',new URLSearchParams({op,id,name}));
    await refresh();
    $('notice').textContent='流派已更新';
  }catch(e){report(e)}
}
function render(){
  coverObserver?.disconnect();
  $('pagination').replaceChildren();
  const tabs=$('tabs'),tools=$('tools'),rows=$('rows');
  $('filters').hidden=view!=='热门排行';
  tabs.replaceChildren();tools.replaceChildren();rows.replaceChildren();
  const tab=(label,key)=>{
    const b=button(tabs,label,()=>navigate(key));b.className=view===key?'active':'';if(view===key)b.setAttribute('aria-current','page');
    const mark={'首页':'home','曲库':'music','收藏':'heart','最近播放':'clock','热门排行':'chart','后台管理':'manage'}[key];
    if(mark)b.insertAdjacentHTML('afterbegin',glyph(mark));
  };
  const home=view==='首页';
  $('home').hidden=!home;
  $('imports').hidden=view!=='曲库';
  $('heading').textContent=home?'新入库':data.lists.find(p=>p.id===view)?.name||view;
  $('library').hidden=home;
  $('heading').hidden=true;
  $('page').textContent=home?'发现音乐':$('heading').textContent;
  if(home)renderHome();
  element('small','发现',tabs);
  for(const v of ['首页','曲库','收藏','最近播放','热门排行'])tab(v,v);
  if(data.users)tab('后台管理','后台管理');
  const group=element('div','我的歌单',tabs);group.className='group';
  icon(button(group,'',async()=>guest?location.assign('/login'):act('create',0,0,await ask('歌单名',''))),'plus','创建歌单');
  data.lists.forEach(p=>{
    tab(p.name,p.id);
    const b=tabs.lastElementChild,wrap=element('div','',tabs);wrap.className='listLink';wrap.append(b);
    playlistButtons(wrap,p.id);
  });
  if(home)return;
  const q=$('search').value.trim().toLowerCase();
  if(view==='后台管理'){
    const stats=data.stats;
    if(stats)element('strong','全站 · '+stats.songs+' 首歌曲 · '+stats.accounts+' 个账号 · '+stats.listens+' 次有效播放',tools);
    const group=element('section','',rows);
    group.className='genreAdmin';
    element('strong','音乐类型',group);
    const pick=element('select','',group);
    pick.setAttribute('aria-label','管理流派');
    const genres=data.genres||[];
    for(const g of genres)pick.add(new Option(g.name,g.id));
    button(group,'新增',()=>editGenre('create'));
    for(const [op,title] of [['rename','改名'],['delete','删除']]){
      button(group,title,()=>editGenre(op,genres[pick.selectedIndex])).disabled=!genres.length;
    }
    element('h3','用户管理',rows);
    if(data.scanner)button(tools,'扫描 MusicBee 目录',async e=>{
      if(!await ask('将配置目录及子目录中的 MP3、WAV 加入共享曲库？原文件保持只读。'))return;
      e.target.disabled=true;
      try{
        const result=await request('/scan',new URLSearchParams());
        $('notice').textContent='新增 '+result.added+' 首，重复 '+result.duplicates+' 首，失败 '+result.failed+' 首';
        await refresh();
      }catch(err){report(err)}finally{e.target.disabled=false}
    });
    else element('small','配置 ECHORD_MUSICBEE 音乐目录并重启后可扫描导入。',tools);
    for(const u of data.users.filter(u=>u.username.toLowerCase().includes(q))){
      const row=element('div',u.username,rows);row.className='row';
      button(row,u.status==='ACTIVE'?'停用':'启用',async()=>await ask('更改 '+u.username+' 的状态？')&&act('status',u.id));
    }
    return;
  }
  let songs=data.songs;
  const lookup=id=>data.byId.get(id);
  const list=data.lists.find(p=>p.id===view);
  const sortable=list||view==='曲库'||view==='收藏';
  if(sortable){
    const full=listSongs(view);
    element('small',full.length+' 首 · '+durationText(full.reduce((sum,x)=>sum+x.seconds,0)),tools);
    playlistButtons(tools,view);
    const sort=element('select','',tools);sort.setAttribute('aria-label','排序方式');
    for(const [key,label] of Object.entries({custom:'自定义顺序',title:'歌名',artist:'歌手',album:'专辑',seconds:'时长',added:'加入时间'}))sort.add(new Option(label,key));
    sort.value=orders.get(view)||'custom';sort.onchange=()=>{orders.set(view,sort.value);render()};
    button(tools,reverse.has(view)?'降序':'升序',()=>{reverse.has(view)?reverse.delete(view):reverse.add(view);render()}).disabled=sort.value==='custom';
    if(list)saveDescription(list,tools);if(list)button(tools,'重命名',async()=>act('rename',0,view,await ask('歌单名',list.name)));
    if(list)button(tools,'删除歌单',async()=>await ask('确定删除歌单？')&&act('delete',0,view));
    songs=full;
  }
  if(view==='收藏')songs=songs.filter(s=>s.liked);
  if(view==='最近播放')songs=data.history.map(h=>({...lookup(h.id),stamp:h.stamp+' UTC'}));
  if(view==='热门排行')songs=ranking.filter(r=>r.play_count>0&&lookup(r.song_id)).map(r=>({...lookup(r.song_id),plays:r.play_count}));
  if(q)songs=songs.filter(s=>s.searchText?.includes(q));
  if(home&&!q)songs=songs.filter(s=>s.ready).slice(0,6);
  if(!songs.length)rows.textContent='暂无歌曲，可从曲库导入或添加。';
  const size=50, pages=Math.ceil(songs.length/size);
  const key=JSON.stringify([view,q,orders.get(view),reverse.has(view)]);
  if(key!==pageKey){page=0;pageKey=key}
  const target=locateSong;
  if(locateSong!=null){page=Math.floor(songs.findIndex(s=>s.id===locateSong)/size);locateSong=null}
  page=Math.max(0,Math.min(page,pages-1));
  if(pages>1){
    const nav=element('div','',$('pagination'));nav.className='pager';
    const go=n=>{page=n;render();window.scrollTo(0,0)};
    button(nav,'上一页',()=>go(page-1)).disabled=!page;
    const select=element('select','',nav);select.setAttribute('aria-label','曲库页码');
    for(let n=0;n<pages;n++)select.add(new Option((n+1)+' / '+pages,n));
    select.value=page;select.onchange=()=>go(+select.value);
    button(nav,'下一页',()=>go(page+1)).disabled=page===pages-1;
    element('small',songs.length+' 首',nav);
  }
  for(let i=page*size;i<Math.min(songs.length,(page+1)*size);i++){
    const s=songs[i];
    const row=element('div','',rows);row.className='row';
    const cover=button(row,s.ready?'':'缺文件',()=>{
      sourceView=view;queue=songs.filter(x=>x.ready);index=queue.indexOf(s);play();
    });cover.disabled=!s.ready;cover.className='cover';cover.title='播放 '+s.title;cover.dataset.song=s.id;
    if(s.ready&&coverObserver)coverObserver.observe(cover);else if(s.ready)cover.style.backgroundImage='url('+base+'/cover/'+s.id+')';
    const info=element('div',(view==='热门排行'?i+1+' · ':'')+s.title,row);info.className='info';
    element('small',[view==='热门排行'?s.plays+' 次':'',view==='最近播放'?'我播放了 '+s.plays+' 次':'',s.artist,s.album,s.genre,Math.floor(s.seconds/60)+':'+String(s.seconds%60).padStart(2,'0'),s.stamp].filter(Boolean).join(' · '),info);
    if(s.ready){const insert=button(row,'',()=>playNext(s));insert.className='insertSong';icon(insert,'insert','下一首播放 · '+s.title)}
    const like=button(row,s.liked?'♥':'♡',()=>act(s.liked?'unlike':'like',s.id));
    like.className='likeSong';like.title=(s.liked?'取消收藏':'收藏')+' · '+s.title;like.setAttribute('aria-label',like.title);
    if(home)continue;
    if(sortable&&!q&&(orders.get(view)||'custom')==='custom')movable(row,songs,i,view);
    const startActions=row.children.length;
    if(list)button(row,'移出',()=>act('remove',s.id,list.id));
    else if(data.lists.length){
      const select=element('select','',row);select.setAttribute('aria-label','加入歌单');
      select.add(new Option('加入歌单',''));
      data.lists.forEach(p=>select.add(new Option(p.name,p.id)));
      select.onchange=()=>{if(select.value)act('add',s.id,select.value);select.value=''};
    }
    if(s.editable){
      button(row,'编辑',()=>{
        for(const key of ['id','title','artist','album','genre'])$('edit').elements[key].value=s[key]??'';
        $('editError').textContent='';
        $('editor').showModal();
      });
      button(row,'删除',async()=>{
        const box=$('confirmBox');
        $('warning').textContent='将永久删除《'+s.title+'》、EChord 管理的音频和歌词，以及所有用户的播放历史、收藏和歌单条目。'+(s.source==='IMPORT'?'MusicBee 外部原件保持不变。':'')+'此操作无法撤销。';
        box.returnValue='cancel';box.showModal();
        await new Promise(resolve=>box.onclose=resolve);
        if(box.returnValue!=='ok')return;
        if(queue[index]?.id===s.id){audio.pause();audio.removeAttribute('src');audio.load()}
        try{
          await request('/erase',new URLSearchParams({id:s.id,confirmed:true}));
          if(queue[index]?.id===s.id){audio.pause();audio.removeAttribute('src');audio.load();queue=[];generation++;$('art').src='/images/Echord_logo_borderless.png';$('current').textContent='选择一首歌';lines=[];active=-1;$('words').replaceChildren()}
          else {const current=queue[index];queue=queue.filter(x=>x.id!==s.id);index=Math.max(0,queue.indexOf(current))}
          planNext();
          await refresh();
        }catch(e){report(e)}
      });
    }
    const actions=Array.from(row.children).slice(startActions);
    actions.forEach(a=>a.remove());
    row.oncontextmenu=e=>songMenu(e,s,actions);
    const more=button(row,'•••',row.oncontextmenu);more.className='moreSong';more.title='更多操作';
  }
  if(target!=null)rows.querySelector('[data-song="'+target+'"]')?.scrollIntoView({block:'center'});
}
async function play(resume=null){
  const s=queue[index];if(!s)return;
  if(resume===null)analyse();
  const version=++generation;const lyricVersion=++lyricRequest;
  $('current').textContent=s.title;$('artist').textContent=s.artist;
  $('words').textContent='暂无歌词';lines=[];active=-1;
  $('discArt').src=$('art').src=guest?'/images/Echord_logo_borderless.png':base+'/cover/'+s.id;
  switchDeck(s);planNext();
  const session=crypto.randomUUID();
  const tracker=new Listening(s.seconds,async millis=>{
    if(guest||$('privateListen').checked)return;
    try{
      await request('/listen',new URLSearchParams({id:s.id,session,millis:Math.min(millis,s.seconds*1000)}));
      await refresh();
    }catch(e){report(e)}
  });
  const start=()=>{if(!audio.paused&&!audio.seeking)tracker.start(performance.now(),audio.currentTime)};
  audio.onplaying=audio.onseeked=start;
  audio.onpause=audio.onwaiting=audio.onseeking=()=>tracker.stop();
  sample=()=>{if(!audio.seeking&&!audio.paused)tracker.sample(performance.now(),audio.currentTime)};
  if(resume!==null){
    audio.currentTime=resume;
    icon($('pause'),'play','继续播放');
  }else audio.play().catch(e=>{if(version===generation){stopFade();report(e)}});
  try{
    const result=await request('/lyrics/'+s.id);
    if(lyricVersion!==lyricRequest||version!==generation||!result.length)return;
    lines=result;$('words').replaceChildren();
    drawLyrics();
  }catch(e){if(version===generation)report(e)}
}
let sample=()=>{};
listen('timeupdate',()=>{
  sample();
  syncLyrics();transition();
});
$('next').onclick=()=>advance(false);
function previousTrack(){
  if(!queue.length)return;
  const current=queue[index];
  let previous;
  while(played.length&&!previous){
    const id=played.pop();
    previous=queue.find(s=>s.id===id&&s!==current);
  }
  previous??=queue[(index+queue.length-1)%queue.length];
  index=queue.indexOf(previous);
  if(previous!==current){
    priority.delete(previous.id);
    upcoming=[current,...upcoming.filter(s=>s.id!==current.id&&s.id!==previous.id)];
  }
  play();
}
$('prev').onclick=previousTrack;

// Only dismiss when the gesture starts and ends on the backdrop.
function outsideDialog(dialog,event){
  const r=dialog.getBoundingClientRect();
  return event.target===dialog && (event.clientX<r.left || event.clientX>r.right ||
    event.clientY<r.top || event.clientY>r.bottom);
}
for(const dialog of document.querySelectorAll('dialog')){
  let backdrop=false;
  dialog.addEventListener('pointerdown',e=>{backdrop=e.button===0&&outsideDialog(dialog,e)});
  dialog.addEventListener('click',e=>{
    if(backdrop&&outsideDialog(dialog,e))dialog.close('cancel');
    backdrop=false;
  });
}
const modes=['列表循环','单曲循环','随机播放'];
let mode=0;
$('mode').onclick=()=>setMode((mode+1)%3);
listen('ended',()=>{if(audio.ended)advance(true)});
$('search').oninput=e=>{
  clearTimeout(searchTimer);
  if(e.isComposing)return;
  searchTimer=setTimeout(()=>{
    if(!data)return;
    if(view==='首页'&&!guest)navigate('曲库',true);else render();
    window.scrollTo(0,0);
  },160);
};
$('search').onkeydown=e=>{if(guest&&e.key==='Enter')location.assign('/login')};
$('upload').onsubmit=async e=>{
  e.preventDefault();
  const form=e.target,body=new FormData(form);
  try{
    if($('lrc').files.length)body.set('lrc',$('lrc').files[0]);
    await request('/upload',body);
    form.reset();$('importDialog').close();view='曲库';$('search').value='';await refresh();$('notice').textContent='已导入';
  }catch(e){$('result').textContent='请检查音频是否重复，歌词文件名必须为「'+body.get('title')+'.lrc」，并包含有效时间标签。'}
};
$('cancel').onclick=()=>$('editor').close();
$('edit').onsubmit=async e=>{
  e.preventDefault();
  try{
    await request('/edit',new URLSearchParams(new FormData(e.target)));
    $('editor').close();await refresh();
  }catch(err){$('editError').textContent=err.message}
};
$('upload').elements.audio.onchange=async e=>{
  const form=$('upload'),file=e.target.files[0];
  if(!file){form.querySelector("button").disabled=false;return}
  if(file.size>50*1024*1024){e.target.value="";form.querySelector("button").disabled=false;return report(Error("音频超过 50 MB，请选择较小文件"))}
  const body=new FormData();body.set('audio',file);
  form.querySelector('button').disabled=true;
  try{
    const info=await request('/metadata',body);
    if(file!==e.target.files[0])return;
    for(const key of ['title','artist','album','genre'])form.elements[key].value=info[key];
    $('notice').textContent='识别时长 '+info.seconds+' 秒，可修改歌曲信息后上传';
  }catch(err){report(err)}finally{if(file===e.target.files[0])form.querySelector('button').disabled=false}
};
function navigate(key,keep=false,push=true,target=null){
  locateSong=target;
  if(guest&&key!=='首页'){location.assign('/login');return}
  clearTimeout(searchTimer);view=key;
  if(!keep)$('search').value='';
  if(push)history.pushState({key},'',key==='首页'?'/home':'/library');
  window.scrollTo(0,0);
  if(key==='热门排行')chart();else render();
}
window.onpopstate=e=>navigate(e.state?.key??(location.pathname==='/library'?'曲库':'首页'),false,false);
function renderHome(){
  const ready=data.songs.filter(s=>s.ready);
  const recent=[...new Set(data.history.map(h=>h.id))].map(id=>data.byId?.get(id)).filter(s=>s?.ready);
  const picks=[...new Set([...recent,...ready])];
  $('by').textContent=guest?'让每一段旋律，都有回响。':ready.length?'从你的曲库随机选曲，陪你听到日落。':'从第一首歌，开始你的音乐收藏。';
  $('mix').textContent=ready.length?'开始聆听':'前往曲库';
  if(ready.length)$('mix').insertAdjacentHTML('afterbegin',glyph('play'));
  $('mix').onclick=()=>{if(!ready.length)return navigate('曲库');sourceView='首页';queue=ready.slice();index=Math.floor(Math.random()*queue.length);play()};
  $('fav').querySelector('small').textContent=guest?'登录后同步收藏':ready.filter(x=>x.liked).length+' 首歌曲';
  $('hist').querySelector('small').textContent=recent[0]?.title||'回顾听过的音乐';
  if(guest){
    $('mix').textContent='登录后聆听';
    $('mix').onclick=()=>location.assign('/login');
    return;
  }
  daily(ready,recent);$('recentTitle').textContent=recent.length?'继续聆听':'新入库';
  $('recent').replaceChildren();
  if(!picks.length)element('p','曲库暂时为空，前往曲库导入音乐。',$('recent'));
  for(const song of picks.slice(0,6)){
    const b=button($('recent'),'',()=>{sourceView='首页';queue=picks;index=picks.indexOf(song);play()});
    b.oncontextmenu=e=>songMenu(e,song);element('img','',b).src=guest?'/images/Echord_logo_borderless.png':base+'/cover/'+song.id;
    const meta=element('div','',b);element('b',song.title,meta);element('small',song.artist,meta);b.dataset.song=song.id;
  }
}
for(const [id,key] of Object.entries({fav:'收藏',hist:'最近播放',hot:'热门排行',more:'曲库'}))if($(id))$(id).onclick=()=>navigate(key);
function setLyricPanel(open){
  $('lyricPanel').hidden=!open;
  const label=open?'收起封面与歌词':'展开封面与歌词';
  icon($('lyricsBtn'),open?'collapse':'expand',label);
  $('lyricsBtn').setAttribute('aria-expanded',String(open));
  $('art').title=label;
  if(open){active=-1;syncLyrics()}
}
$('lyricsBtn').onclick=()=>setLyricPanel($('lyricPanel').hidden);
$('hideLyrics').onclick=()=>setLyricPanel(false);
$('pause').onclick=()=>{analyse();if(!audio.getAttribute('src'))return $('mix').click();if(audio.paused)audio.play().catch(report);else audio.pause()};
listen('play',()=>{icon($('pause'),'pause','暂停');$('disc').dataset.spin='true'});
listen('pause',()=>{icon($('pause'),'play','播放');$('disc').dataset.spin='false'});
$('volume').oninput=e=>audio.volume=Number(e.target.value);
$('position').oninput=e=>{if(audio.duration)audio.currentTime=e.target.value*audio.duration/1000};
function clock(n){return Math.floor(n/60)+':'+String(Math.floor(n%60)).padStart(2,'0')}
listen('timeupdate',()=>{
  $('now').textContent=clock(audio.currentTime);
  $('duration').textContent=clock(audio.duration||0);
  $('position').value=audio.duration?1000*audio.currentTime/audio.duration:0;
});
$('addMusic').onclick=()=>$('importDialog').showModal();
$('addLyrics').onclick=()=>$('late').click();
function pickSong(matches){
  if(matches.length===1)return Promise.resolve(matches[0]);
  return new Promise(resolve=>{
    let selected;
    $('choices').replaceChildren();
    for(const s of matches)button($('choices'),[s.title,s.artist,s.album,'#'+s.id].filter(Boolean).join(' · '),()=>{
      selected=s;$('pick').close();
    });
    $('pick').onclose=()=>resolve(selected);
    $('pick').showModal();
  });
}
$('late').onchange=async e=>{
  const files=Array.from(e.target.files);e.target.value='';
  if(!files.length)return;
  const norm=t=>t.trim().normalize('NFKC').toLowerCase();
  const seen=new Set(),results=[];
  $('addLyrics').disabled=true;
  try{
    for(const file of files){
      $('notice').textContent='正在匹配 '+file.name;
      try{
        const title=norm(file.name.replace(/[.]lrc$/i,''));
        const matches=data.songs.filter(s=>s.editable&&norm(s.title)===title);
        if(!matches.length)throw Error('没有可编辑的同名歌曲');
        const song=await pickSong(matches);
        if(!song)throw Error('已跳过');
        if(seen.has(song.id))throw Error('本次已导入同一歌曲，跳过重复文件');
        const body=new FormData();body.set('file',file);body.set('id',song.id);
        const response=await fetch(base+'/lyrics',{method:'POST',headers:{'X-CSRF':$('token').value},body});
        if(response.redirected)return location.assign('/login');
        if(!response.ok)throw Error(response.status===409?'外部歌词只读':'请检查编码、名称与时间标签');
        seen.add(song.id);
        if(queue[index]?.id===song.id){
          const version=++lyricRequest,result=await request('/lyrics/'+song.id);
          if(version===lyricRequest&&queue[index]?.id===song.id){lines=result;drawLyrics()}
        }
        results.push('✓ '+file.name);
      }catch(err){results.push(file.name+' · '+err.message)}
    }
    $('notice').textContent='歌词导入成功 '+seen.size+' / '+files.length;
    if(files.length>1||!seen.size){
      $('reportList').replaceChildren();
      results.forEach(text=>element('p',text,$('reportList')));
      $('importReport').showModal();
    }
  }finally{$('addLyrics').disabled=false}
};
let lyricRequest=0;
function ask(title,value){
  const d=$('ask'),input=$('answer');
  $('question').textContent=title;input.hidden=value===undefined;input.required=!input.hidden;
  input.value=value??'';d.returnValue='no';d.showModal();
  if(!input.hidden)input.select();
  return new Promise(resolve=>d.onclose=()=>resolve(d.returnValue==='yes'?(input.hidden?true:input.value.trim()):null));
}
function waves(){
  document.querySelectorAll('[data-song]').forEach(b=>b.classList.toggle('playing',!audio.paused&&Number(b.dataset.song)===queue[index]?.id));
}
listen('playing',waves);listen('pause',waves);
new MutationObserver(waves).observe($('rows'),{childList:true});
if(!guest)new MutationObserver(waves).observe($('recent'),{childList:true});
const root=document.documentElement;
$('theme').value=pref('theme')||localStorage.getItem('echord-theme')||'light';
function appearance(){
  root.dataset.theme=$('theme').value;pref('theme',root.dataset.theme);
  try{localStorage.setItem('echord-theme',root.dataset.theme)}catch{}
}
appearance();$('theme').onchange=appearance;
// 封面颜色保留色相，提高饱和度；作背景时限制亮度，保证白色文字清晰
let spark='#c79bff';
function vivid(rgb,ceiling,floor){
  const max=Math.max(...rgb),min=Math.min(...rgb),mid=(max+min)/2;
  let c=max-min<14?[124,82,214]:rgb.map(v=>127.5+(v-mid)*Math.min(165,Math.max(95,(max-min)*1.25))/(max-min));
  const light=x=>x.map(v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4}).reduce((n,v,i)=>n+v*[.2126,.7152,.0722][i],0);
  for(let i=0;i<40&&light(c)>ceiling;i++)c=c.map(v=>v*.95);
  for(let i=0;i<40&&light(c)<floor;i++)c=c.map(v=>v+(255-v)*.05);
  return 'rgb('+c.map(Math.round).join(',')+')';
}
$('art').onload=()=>{
  $('bigArt').src=$('art').src;$('bigName').textContent=$('current').textContent;$('bigArtist').textContent=$('artist').textContent;
  const canvas=document.createElement('canvas');canvas.width=canvas.height=32;
  const ctx=canvas.getContext('2d');ctx.drawImage($('art'),0,0,32,32);
  const pixels=ctx.getImageData(0,0,32,32).data,buckets=new Map();
  for(let i=0;i<pixels.length;i+=4){
    const [r,g,b]=pixels.slice(i,i+3),max=Math.max(r,g,b),min=Math.min(r,g,b);
    if(max<40||min>220||pixels[i+3]<128)continue;
    const key=[r>>5,g>>5,b>>5].join();
    const bin=buckets.get(key)||[0,r,g,b];bin[0]+=12+max-min;buckets.set(key,bin);
  }
  const colors=[...buckets.values()].sort((a,b)=>b[0]-a[0]);
  for(const [i,key] of ['--tone','--glow'].entries()){
    const c=colors[i?Math.floor(colors.length/3):0]||[0,118,73,219];
    root.style.setProperty(key,vivid(c.slice(1),.13,.07));
    if(i){spark=vivid(c.slice(1),.6,.36);root.style.setProperty('--spark',spark)}
  }
};
function batchFiles(files){
  const norm=x=>x.normalize('NFKC').trim().toLowerCase();
  const folder=f=>(f.webkitRelativePath||'').split('/').slice(0,-1).join('/');
  const entries=Array.from(files);
  const lyrics=entries.filter(f=>norm(f.name).endsWith('.lrc'));
  return entries.flatMap(file=>{
    const name=norm(file.name);
    let ext=name.endsWith('.mp3')?'mp3':name.endsWith('.wav')?'wav':'';
    if(!ext&&['audio/mpeg','audio/mp3'].includes(file.type))ext='mp3';
    if(!ext&&['audio/wav','audio/x-wav'].includes(file.type))ext='wav';
    if(!ext)return [];
    const filename=file.name.trim().replace(/[.]{2,}/g,'.');
    return [{file,filename:name.endsWith('.'+ext)?filename:filename+'.'+ext,
      match:title=>lyrics.filter(l=>folder(l)===folder(file)&&norm(l.name)===norm(title+'.lrc'))}];
  });
}
let jobs=[];
for(const picker of [$('many'),$('folder')]){
  picker.onclick=()=>{picker.value=''};
  picker.onchange=()=>{
    jobs=batchFiles(picker.files);
    $('result').textContent='已选 '+picker.files.length+' 个文件，可导入 '+jobs.length+' 首音乐。'+(jobs.length?'':'请选择含 MP3 或 WAV 的目录或文件。');
    $('batchList').replaceChildren();
    for(const job of jobs)job.row=element('div',job.filename,$('batchList'));
    $('sendBatch').hidden=!jobs.length;
  };
}
$('sendBatch').onclick=async()=>{
  const controls=[$('many'),$('folder'),$('sendBatch'),$('upload').querySelector('button')];
  controls.forEach(c=>c.disabled=true);
  let done=0;
  try{
    for(const [i,job] of jobs.entries()){
      const {file,filename,match,row}=job;
      $('result').textContent='导入中 '+(i+1)+' / '+jobs.length;
      try{
        if(file.size>52428800)throw Error('超过 50 MB');
        const body=new FormData();body.set('audio',file,filename);
        const info=await request('/metadata',body);
        for(const key of ['title','artist','album','genre'])body.set(key,info[key]||'');
        const found=match(info.title);
        if(found.length===1)body.set('lrc',found[0],found[0].name);
        await request('/upload',body);done++;row.textContent='✓ '+filename;
      }catch(err){row.textContent='× '+filename+' · '+err.message}
    }
  }finally{
    controls.forEach(c=>c.disabled=false);
    $('sendBatch').hidden=true;
    $('result').textContent=$('notice').textContent='已导入 '+done+' 首，失败 '+(jobs.length-done)+' 首';
    $('search').value='';refresh().catch(report);
  }
};
const paths={
 sliders:'M4 3V9M4 15V21M1 12H7M12 3V5M12 11V21M9 8H15M20 3V13M20 19V21M17 16H23',
 source:'M4 5H15M4 11H12M4 17H9M14 19L21 12M14 12H21V19',
 insert:'M3 4L13 12L3 20Z M18 7V17M13 12H23',
 queue:'M3 5H21M3 11H13M3 17H11M16 11L22 16L16 21Z',
 home:'M3 11L12 3L21 11V21H15V14H9V21H3Z',
 gear:'M9 3L10 1H14L15 4L18 5L21 5L23 9L21 11V14L23 16L21 19L18 19L15 21L14 23H10L9 21L6 19H3L1 16L3 14V11L1 9L3 5H6Z M16 12A4 4 0 1 1 8 12A4 4 0 1 1 16 12',
 play:'M6 4L20 12 6 20Z',pause:'M8 5V19M16 5V19',
 prev:'M5 5V19M19 5L8 12 19 19Z',next:'M19 5V19M5 5L16 12 5 19Z',
 shuffle:'M3 6H6C11 6 13 18 18 18H21M18 15L21 18 18 21M3 18H6Q8 18 10 15M14 9Q16 6 18 6H21M18 3L21 6 18 9',
 repeat:'M3 11V9Q3 5 7 5H19L16 2M19 5L16 8M21 13V15Q21 19 17 19H5L8 16M5 19L8 22',
 once:'M3 11V9Q3 5 7 5H19L16 2M19 5L16 8M21 13V15Q21 19 17 19H5L8 16M5 19L8 22M10 11L12 9V15',
 expand:'M5 15L12 8L19 15',collapse:'M5 9L12 16L19 9',
 sound:'M3 9H7L12 5V19L7 15H3ZM16 9Q19 12 16 15M19 5Q25 12 19 19',
 mute:'M3 9H7L12 5V19L7 15H3ZM16 10L21 15M21 10L16 15',
 user:'M16 8A4 4 0 1 1 8 8A4 4 0 1 1 16 8M4 21C4 12 20 12 20 21',
 heart:'M12 20.5C5 15.5 2.5 12 2.5 8.4A4.9 4.9 0 0 1 12 6.6A4.9 4.9 0 0 1 21.5 8.4C21.5 12 19 15.5 12 20.5Z',
 clock:'M21 12A9 9 0 1 1 3 12A9 9 0 1 1 21 12M12 7V12L15.5 14',
 chart:'M5 20V12M12 20V4M19 20V9',
 music:'M9 18V5L20 3V16M9 18A3 3 0 1 1 3 18A3 3 0 1 1 9 18M20 16A3 3 0 1 1 14 16A3 3 0 1 1 20 16',
 manage:'M12 3L20 6V11.5C20 16 16.8 19.4 12 21C7.2 19.4 4 16 4 11.5V6ZM8.8 12L11.2 14.4L15.4 9.8',
 plus:'M12 5V19M5 12H19',
 close:'M5 5L19 19M19 5L5 19'
};
function glyph(key){
  return '<svg aria-hidden="true" viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[key]+'"/></svg>';
}
function icon(b,key,label){
  b.title=label;b.setAttribute('aria-label',label);
  b.innerHTML=glyph(key);
}
for(const b of document.querySelectorAll('dialog>.close'))icon(b,'close','关闭');
const orders=new Map(),reverse=new Set();
function orderKey(id){return JSON.stringify(['echord-order',document.body.dataset.owner,id])}
function listSongs(id){
  const tracks=data.byId??new Map(data.songs.map(s=>[s.id,s]));
  let items=data.items.filter(x=>x.id===id&&tracks.has(x.song)).map(x=>({...tracks.get(x.song),added:x.added}));
  if(typeof id==='string'){
    items=data.songs.filter(s=>id==='曲库'||s.liked).map(s=>({...s,added:id==='曲库'?s.imported:s.saved}));
    const ranks=new Map(JSON.parse(localStorage.getItem(orderKey(id))||'[]').map((key,i)=>[key,i]));
    items.sort((a,b)=>(ranks.get(a.id)??Infinity)-(ranks.get(b.id)??Infinity)||String(a.added).localeCompare(String(b.added))||a.id-b.id);
  }
  const key=orders.get(id);
  if(key&&key!=='custom')items.sort((a,b)=>(reverse.has(id)?-1:1)*String(a[key]??'').localeCompare(String(b[key]??''),'zh',{numeric:true}));
  return items;
}
function durationText(s){return Math.floor(s/3600)+' 小时 '+Math.floor(s%3600/60)+' 分 '+s%60+' 秒'}
let sourceView='首页',nextIndex=0;
let upcoming=[],lastQueue,lastMode;
const played=[];
function rememberTrack(song){
  if(queue[index]&&song!==queue[index]){
    played.push(queue[index].id);
    if(played.length>500)played.shift();
  }
}
const priority=new Set();
function playNext(song){
  if(!queue.length){sourceView=view;queue=[song];index=0;play();return}
  const current=queue[index];
  if(current.id===song.id)return report(Error('这首歌正在播放'));
  queue=queue.filter(x=>x.id!==song.id);
  index=queue.indexOf(current);
  queue.splice(index+1,0,song);
  lastQueue=queue;
  upcoming=upcoming.filter(x=>x.id!==song.id&&x!==current);
  upcoming.unshift(song);
  priority.add(song.id);
  planNext();
  $('notice').textContent='下一首播放 · '+song.title;
}
function advance(auto){
  if(!queue.length)return;
  if(auto&&mode===1&&!priority.size)return play();
  const song=upcoming.shift()||queue[0];
  rememberTrack(song);
  priority.delete(song.id);
  index=queue.indexOf(song);
  play();
}
function renderQueue(){
  const box=$('queueBody');box.replaceChildren();
  if(!queue.length){box.textContent='队列为空，选择一首歌开始播放';return}
  element('small',$('origin').title.replace('返回播放来源 · ','来源 · ')+'　/　'+modes[mode],box);
  element('h4','正在播放',box);
  element('strong',queue[index].title+' · '+queue[index].artist,box);
  element('h4',mode===1?'待播 · 单曲循环时可手动切歌':'接下来播放',box);
  if(!upcoming.some(x=>x!==queue[index])){element('small','暂无待播歌曲',box);return}
  queueTools(box);
  upcoming.filter(x=>x!==queue[index]).forEach((song,i)=>{
    const row=queueRow(box,song,i);
    const b=button(row,'',()=>{
      upcoming.splice(0,i+1).forEach(x=>priority.delete(x.id));
      rememberTrack(song);index=queue.indexOf(song);$('queuePanel').close();play();
    });
    row.prepend(b);
    b.title=song.title+' · '+song.artist;
    element('span',i+1,b);
    element('b',song.title,b);
    element('small',song.artist,b);
  });
}
function planNext(){
  const n=queue.length;
  if(lastQueue!==queue||lastMode!==mode||!upcoming.length){
    if(lastQueue!==queue){priority.clear();played.length=0}
    upcoming=queue.slice(index+1).concat(queue.slice(0,index));
    if(mode===2)for(let i=upcoming.length-1;i>0;i--){
      const j=Math.floor(Math.random()*(i+1));
      [upcoming[i],upcoming[j]]=[upcoming[j],upcoming[i]];
    }
    if(mode===2){
      let artist=queue[index]?.artist;
      for(let i=0;i<upcoming.length;i++){
        const j=upcoming.findIndex((s,k)=>k>=i&&s.artist!==artist);
        if(j>=0)[upcoming[i],upcoming[j]]=[upcoming[j],upcoming[i]];
        artist=upcoming[i].artist;
      }
    }
    upcoming.sort((a,b)=>Number(priority.has(b.id))-Number(priority.has(a.id)));
    if(n===1)upcoming.push(queue[index]);
    lastQueue=queue;lastMode=mode;
  }
  nextIndex=mode===1&&!priority.size?index:queue.indexOf(upcoming[0]);
  $('origin').disabled=!n;
  const source=typeof sourceView==='number'?data?.lists.find(l=>l.id===sourceView)?.name:sourceView;
  $('origin').title='返回播放来源 · '+(source||'曲库');


  if(typeof preloadNext==='function')preloadNext();
  if($('queuePanel').open)renderQueue();

}
function setMode(n){mode=n;planNext();icon($('mode'),['repeat','once','shuffle'][n],modes[n]+' · 点击切换')}
function playlistButtons(parent,id){
  for(const shuffle of [false,true]){
    const b=button(parent,'',()=>{
      const tracks=listSongs(id).filter(x=>x.ready);
      if(!tracks.length)return report(Error('歌单中还没有可播放的歌曲'));
      sourceView=id;queue=tracks;index=shuffle?Math.floor(Math.random()*tracks.length):0;
      setMode(shuffle?2:0);play();
    });
    icon(b,shuffle?'shuffle':'play',shuffle?'随机播放':'播放歌单');
  }
}
function movable(row,songs,i,id){
  const move=(from,to)=>{
    if(from===to||from<0||to<0||to>=songs.length||from>=songs.length)return;
    const ids=songs.map(s=>s.id);ids.splice(to,0,ids.splice(from,1)[0]);
    if(typeof id==='string'){localStorage.setItem(orderKey(id),JSON.stringify(ids));render()}
    else act('order',0,id,ids.join(','));
  };
  row.draggable=true;row.ondragstart=e=>e.dataTransfer.setData('application/x-song',String(i));
  row.ondragover=e=>{e.preventDefault();row.classList.add('target')};
  row.ondragleave=()=>row.classList.remove('target');
  row.ondrop=e=>{e.preventDefault();row.classList.remove('target');const from=e.dataTransfer.getData('application/x-song');if(from)move(+from,i)};
  const grip=button(row,'⠿',async()=>{
    const n=await ask('移动到第几首（1–'+songs.length+'）',String(i+1));
    if(n&&Number.isInteger(+n))move(i,+n-1);
  });
  grip.title='拖动排序，或点击输入位置';row.prepend(grip);
}
function drawLyrics(){
  active=-1;$('words').replaceChildren();
  if(!lines.length){$('words').textContent='暂无歌词';return}
  for(const l of lines){
    const [main,...extra]=l.text.split('\n');
    const b=button($('words'),main||'♪',()=>{audio.currentTime=Math.max(0,(l.ms-(+$('shift').value||0))/1000);syncLyrics()});
    if(extra.length&&$('sub').checked)element('span',extra.join('\n'),b);
  }
  syncLyrics();
}
function syncLyrics(){
  const time=audio.currentTime*1000+(+$('shift').value||0);
  let lo=0,hi=lines.length;
  while(lo<hi){const mid=(lo+hi)>>1;if(lines[mid].ms<=time)lo=mid+1;else hi=mid}
  const n=lo-1,box=$('words');
  if(n===active)return;
  box.children[active]?.classList.remove('live');active=n;
  const line=box.children[n];
  if(line){
    line.classList.add('live');
    box.scrollTo({top:line.offsetTop-(box.clientHeight-line.offsetHeight)/2,
      behavior:audio.seeking||audio.paused||matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
  }
  else box.scrollTop=0;
}
let animationFrame,context,analyser,bins,energy=0;
// 按低音相对近期平均值的突增识别鼓点，因此与音量大小无关
// 两次闪动至少间隔 340 毫秒，每秒不超过 3 次，避免引起光敏不适
function createBeat(){
  let average=0,last=-1e9,strength=0,level=0,time=0;
  return (bass,now)=>{
    const step=Math.min(100,Math.max(0,now-time)),rise=bass-average;time=now;
    average+=rise*(1-Math.exp(-step/(rise>0?450:250)));
    const hit=rise>.045&&now-last>=340;
    if(hit){last=now;strength=Math.min(1,.55+rise*3)}
    const target=now-last<70?strength:0;
    level+=(target-level)*(1-Math.exp(-step/(target>level?22:240)));
    return {level:Math.min(1,level+bass*bass*.2),hit};
  };
}
const trackBeat=createBeat(),calm=matchMedia('(prefers-reduced-motion: reduce)');
const barPen=$('bars').getContext('2d'),heights=new Float32Array(64);
function drawBars(live){
  barPen.clearRect(0,0,1280,64);barPen.fillStyle=spark;
  for(let i=0;i<64;i++){
    const value=live?(bins[Math.floor(2*(110**(i/63)))]/255)**2*(.8+i/70):0;
    heights[i]+=(value-heights[i])*(value>heights[i]?.6:.16);
    const h=Math.min(64,heights[i]*62);
    if(h>1)barPen.fillRect(i*20+4,64-h,12,h);
  }
}
function ripple(){
  if($('ring').offsetParent)$('ring').animate([{transform:'scale(1)',opacity:.85},{transform:'scale(1.55)',opacity:0}],{duration:760,easing:'cubic-bezier(.23,1,.32,1)'});
}
// 暂停后光效平滑落下
function settle(){
  if(!audio.paused)return;
  energy*=.88;drawBars(false);
  if(energy<.01){energy=0;setBeat(0);barPen.clearRect(0,0,1280,64);return}
  setBeat(energy);requestAnimationFrame(settle);
}
function analyse(){
  try{
    if(!context){
      context=new AudioContext();
      wireSound();
    }
    if(context.state==='suspended')context.resume();
  }catch(e){console.warn(e)}
}
const scope=$('scope'),pen=scope.getContext('2d'),samples=new Uint8Array(1024);
// 只更新用到节拍的元素，避免每帧重算整页样式
const beatTargets=[document.body,document.querySelector('footer'),document.querySelector('.feature'),$('bigArt'),$('disc'),$('lyricPanel')];
function setBeat(value){for(const node of beatTargets)node?.style.setProperty('--beat',String(value))}
function drawWave(){
  if(!analyser||scope.hidden||$('lyricPanel').hidden)return;
  if($('visual').value!=='wave'){pen.clearRect(0,0,900,130);return spectrum()}
  analyser.getByteTimeDomainData(samples);
  pen.clearRect(0,0,900,130);pen.beginPath();
  pen.strokeStyle='#f2d8ff';pen.lineWidth=3;
  for(let i=0;i<samples.length;i++)pen.lineTo(i*900/1023,65+(samples[i]-128)*.49);
  pen.stroke();
}
function frame(){
  if(audio.paused)return;
  syncLyrics();
  const deck=audio;transition();if(deck!==audio)return;drawWave();
  if(analyser&&(root.dataset.theme==='auto'||$('pulse').checked)){
    analyser.getByteFrequencyData(bins);
    const bass=(bins[1]+bins[2]+bins[3]+bins[4])/1020;
    const beat=trackBeat(bass,performance.now());
    energy=beat.level;setBeat(energy);
    if(root.dataset.theme==='auto'&&!calm.matches){drawBars(true);if(beat.hit)ripple()}
  }
  animationFrame=requestAnimationFrame(frame);
}
function initializePlayer(){
  for(const [id,key,label] of [['prev','prev','上一首'],['next','next','下一首'],['pause','play','播放'],['lyricsBtn','expand','展开封面与歌词'],['hideLyrics','close','收起'],['mute','sound','静音']])icon($(id),key,label);
  icon(document.querySelector('#account summary'),'user','个人资料与设置');setMode(0);

  document.addEventListener('click',e=>{if(!$('account').contains(e.target))$('account').open=false});
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!document.querySelector('dialog[open]'))setLyricPanel(false)});
  $('mute').onclick=()=>{audio.muted=!audio.muted;icon($('mute'),audio.muted?'mute':'sound',audio.muted?'取消静音':'静音')};
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)syncLyrics()});
  $('art').onclick=$('lyricsBtn').onclick;$('art').title='展开播放页';

  listen('play',()=>{cancelAnimationFrame(animationFrame);frame()});listen('seeked',syncLyrics);
  listen('pause',settle);
  let timer;
  new MutationObserver(()=>{clearTimeout(timer);if($('notice').textContent)timer=setTimeout(()=>$('notice').textContent='',3000)}).observe($('notice'),{childList:true});
  icon($('showQueue'),'queue','播放队列');
  $('showQueue').onclick=()=>{renderQueue();$('queuePanel').showModal()};
  icon($('origin'),'source','返回播放来源');
  $('origin').onclick=()=>{
    setLyricPanel(false);
    navigate(typeof sourceView==='number'&&!data.lists.some(p=>p.id===sourceView)?'曲库':sourceView,false,true,queue[index]?.id);
  };
  document.querySelector('.wordmark').onclick=e=>{
    if(e.ctrlKey||e.metaKey||e.shiftKey)return;
    e.preventDefault();setLyricPanel(false);navigate('首页');
  };
  icon($('format'),'gear','播放设置');icon($('goHome'),'home','返回首页');
  $('format').onclick=()=>$('formatPanel').showModal();
  $('goHome').onclick=()=>{setLyricPanel(false);navigate('首页')};
  for(const id of ['pulse','wave','align','speed','font','split','arrange','sub','shift','volume']){
    const input=$(id),prop=['pulse','wave','sub'].includes(id)?'checked':'value',storageKey='ec-'+id;
    const saved=pref(id)??localStorage.getItem(storageKey);
    if(saved!==null)input[prop]=prop==='checked'?String(saved)==='true':saved;
    else if(id==='wave'||id==='pulse')input.checked=(localStorage.getItem('ec-motion')||'still')===id;
    input.oninput=()=>{
      pref(id,input[prop]);
      $('lyricPanel').dataset.motion=$('pulse').checked?'pulse':'still';
      scope.hidden=!$('wave').checked; $('lyricPanel').dataset.wave=String(!scope.hidden);
      root.style.setProperty('--align',$('align').value);
      root.style.setProperty('--split',$('split').value+'%');root.style.setProperty('--font',$('font').value+'px');
      $('lyricPanel').dataset.layout=$('arrange').value;
      audio.defaultPlaybackRate=audio.playbackRate=Number($('speed').value);
      audio.volume=Number($('volume').value);
      if(id==='sub')drawLyrics();active=-1;syncLyrics();
    };
    input.oninput();
  }
}
try{initializePlayer();setupSound();setupAudioPanel();setupWorkspace();

}catch(error){
  console.error(error);
  report(Error('播放设置加载异常，请按 Ctrl + F5 刷新'));
}
refresh().catch(error=>{
  console.error(error);
  const box=$('notice').parentElement;
  const retry=button(box,'曲库加载失败 · 点击重试',()=>location.reload());
  retry.title=error.message;
});




for(const input of document.querySelectorAll('input[name="genre"]')){
  const choose=document.createElement('select');
  choose.setAttribute('aria-label','选择流派');
  choose.className='genreChoices';
  choose.add(new Option('选择流派…',''));
  for(const item of $('genres').options)choose.add(new Option(item.value,item.value));
  choose.onchange=()=>{if(choose.value)input.value=choose.value;choose.value=''};
  input.after(choose);
}








