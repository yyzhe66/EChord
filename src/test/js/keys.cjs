const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const script=fs.readFileSync('src/main/resources/static/js/music.js','utf8');
const html=fs.readFileSync('src/main/resources/templates/index.html','utf8');
const part=(a,b)=>script.slice(script.indexOf(a),script.indexOf(b,script.indexOf(a)));
const nodes={},log=[];
const $=id=>nodes[id]??={value:'',click(){log.push(id)},focus(){log.push('focus '+id)},addEventListener(){},replaceChildren(){},
 showModal(){this.open=true},close(){this.open=false;this.onclose?.()}};
let press;
$('useKeys').checked=true;$('seekStep').value='15';
const ctx={$,guest:false,audio:{currentTime:50,duration:100,paused:true},pref:()=>null,setupProfile(){},setupPreferences(){},setInterval(){},remember(){},
 window:{addEventListener(){}},document:{body:{classList:{toggle(){}}},addEventListener:(t,f)=>press=f,
 querySelector:q=>q==='dialog[open]'?Object.values(nodes).find(n=>n.open)??null:{}}};
vm.runInNewContext(part('function openKeys','function setupAudioPanel')+part('function setupWorkspace','let data,view=')+';setupWorkspace()',ctx);
const key=(k,code,typing=false)=>press({key:k,code,preventDefault(){},target:{closest:q=>typing&&q.startsWith('input')?{}:null}});
key('?','Slash');assert(nodes.keysBox.open);assert(!log.includes('focus search'));
assert.equal(nodes.backText.textContent,'快退 15 秒');assert.equal(nodes.keysOff.hidden,true);
nodes.keysBox.close();assert(!nodes.settings?.open);
key('/','Slash');assert(log.includes('focus search'));
key('?','Slash',true);assert(!nodes.keysBox.open);
nodes.useKeys.checked=false;key('?','Slash');assert(!nodes.keysBox.open);
$('settings').showModal();nodes.showKeys.onclick();
assert(nodes.keysBox.open&&!nodes.settings.open&&nodes.keysOff.hidden===false);
nodes.keysBox.close();assert(nodes.settings.open);
for(const k of ['空格','P','N','←','→','M','/','Q','L','?','Esc'])assert(html.includes('<kbd>'+k+'</kbd>'),k);
console.log('PASS');
