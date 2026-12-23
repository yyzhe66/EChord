const {chromium}=require('playwright'),fs=require('fs'),assert=require('assert/strict');
(async()=>{
const b=await chromium.launch({channel:'chrome',headless:true});
try{
const p=await b.newPage(),errors=[],covers=new Set(),root='src/main/resources/';
p.on('pageerror',e=>{errors.push(e.message);console.log(e.message)});
const songs=Array.from({length:698},(_,i)=>({id:i+1,title:'song'+(i+1),artist:'artist'+i,ready:true,seconds:24}));

await p.route('**/*',r=>{
 const path=new URL(r.request().url()).pathname;
 if(path==='/library')return r.fulfill({path:root+'templates/index.html'});
 if(path.includes('/chart'))return r.fulfill({json:songs.map(s=>({song_id:s.id,play_count:1}))});
 if(path.includes('/cover/')){covers.add(path);return r.fulfill({path:root+'static/images/Echord_logo_borderless.png'})}
 if(path.includes('/audio/'))return r.fulfill({path:root+'static/images/Dawn.wav',headers:{'Accept-Ranges':'bytes'}});

 if(path.startsWith('/api/'))return r.fulfill({json:path.endsWith('music')?{songs,lists:[],history:[],items:[]}:[]});
 return r.fulfill({path:root+'static'+path});
});
await p.goto('http://localhost/library');p.setDefaultTimeout(4500);
const ev=s=>p.evaluate(s);
await p.waitForSelector('#rows .cover');await p.waitForTimeout(300);
console.log('covers',covers.size);assert(covers.size>0&&covers.size<50);assert.equal(await p.locator('#rows .cover').count(),50);
assert(await ev("document.querySelector('.pager').getBoundingClientRect().top>=document.querySelector('#rows .row:last-child').getBoundingClientRect().bottom"));
await p.selectOption('.pager select','13');assert.equal(await p.locator('#rows .cover').count(),48);
await p.fill('#search','song698');await p.waitForTimeout(300);assert.equal(await p.locator('#rows .cover').count(),1);
await p.fill('#search','');await p.waitForTimeout(300);
await p.selectOption('.pager select','1');await p.locator('#rows .cover').first().click();
await ev("for(let i=0;i<10;i++)$('next').click()");
await p.waitForFunction('audio.currentTime>.1');
console.log(await ev('[queue.length,index,audio.dataset.track,context.state]'));assert.equal(await ev('queue.length'),698);
await ev("audio.currentTime=8;$('prev').click()");
assert.equal(await ev('audio.dataset.track'),'60');
await ev("$('next').click()");assert.equal(await ev('audio.dataset.track'),'61');
await ev("navigate('首页');$('origin').click()");assert.equal(await ev("document.querySelector('.pager select').value"),'1');
await ev("$('transitionMode').value='fade';$('transitionMode').oninput();$('fadeSeconds').value=3");
await p.waitForFunction('standby().readyState>=3');
await ev('audio.currentTime=audio.duration-2');
await p.waitForFunction('!standby().paused&&!audio.paused');
await p.waitForTimeout(650);const g=await ev('[...gains.values()].map(n=>n.gain.value)');console.log('crossfade',g);assert(g.every(x=>x>0&&x<1));
await p.waitForTimeout(1800);assert(await ev('standby().paused&&!audio.paused'));
await ev("$('transitionMode').value='normal';audio.currentTime=audio.duration-.4");
await p.waitForFunction('index===62&&audio.currentTime>.05');
await ev("$('profile').click();$('nick').value='Demo';$('bio').value='true';$('security').querySelector('summary').click()");
await p.waitForSelector('#identity',{state:'hidden'});
await p.fill('#passwordForm [name=next]','12345678');
await p.fill('#passwordForm [name=confirm]','12345679');
await p.fill('#passwordForm [name=current]','OldTest123');
await p.click('#passwordForm button');
assert(await ev("$('passwordError').textContent.length>0"));
await p.click('#security summary');await p.waitForSelector('#identity');
await p.setInputFiles('#avatarFile',root+'static/images/Echord_logo_borderless.png');
await p.waitForFunction("$('portrait').src.startsWith('data:image/jpeg')");
await p.click('#identity .saveProfile');
await p.waitForFunction("!$('profileBox').open");

await ev("$('theme').value='dark';$('theme').onchange();$('privateListen').click()");

await ev("audio.pause();");
await p.reload();await p.waitForSelector('#rows .cover');
assert.equal(await ev("$('theme').value"),'dark');assert(await ev("$('privateListen').checked"));
await ev("$('profile').click()");assert.equal(await ev("$('bio').value"),'true');
assert(await ev("$('portrait').src.startsWith('data:image/jpeg')"));
console.log('profile restore PASS');
await ev("$('profileBox').close()");
await ev("navigate('热门排行')");
await p.waitForSelector('#rows .cover');
await p.selectOption('.pager select','2');
await p.locator('#rows .cover').first().click();
await ev("navigate('首页');$('origin').click()");
await p.waitForFunction("document.querySelector('.pager select')?.value==='2'");
assert.equal(await ev("document.querySelector('#rows .cover').dataset.song"),'101');
await ev("data.users=[];data.genres=[{name:'Jazz',id:1}];data.stats={songs:698,accounts:4,listens:55};navigate('后台管理')");
assert.match(await p.innerText('#tools'),/55 次有效播放/);
assert.equal(await p.locator('.genreAdmin select').inputValue(),'1');
await ev("data.songs[0].plays=7;data.history=[{id:1,stamp:'test'}];navigate('最近播放')");
assert.match(await p.innerText('#rows'),/我播放了 7 次/);
assert.deepEqual(errors,[]);console.log('PASS');
}finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})

