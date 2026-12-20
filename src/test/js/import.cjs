const fs=require('node:fs'),assert=require('node:assert/strict'),vm=require('node:vm');
const src=fs.readFileSync('src/main/resources/static/js/music.js','utf8');
const nodes={},requests=[];
const get=id=>nodes[id]??={querySelector:()=>get('submit'),replaceChildren(){}};
const scope={report:console.error,$:get,element:()=>({}),FormData,refresh:async()=>{},request:async(path,form)=>{
  requests.push([path,form.get('audio').name,form.get('lrc')?.name]);
  if(path==='/metadata')return {title:'Moon',artist:'Test'};
}};
vm.runInNewContext(src.slice(src.indexOf('function batchFiles'),src.indexOf('const paths=')),scope);
const file=(name,path='')=>Object.assign(new File(['sample'],name),{webkitRelativePath:path});
(async()=>{
  for(const id of ['many','folder']){
    requests.length=0;
    const dir=id==='folder'?'album/disc/':'';
    const picker=get(id);
    picker.files=['one.MP3','two.wav','Moon.lrc','ignore.txt'].map(n=>file(n,dir+n));
    if(dir)picker.files.push(file('Moon.lrc','album/other/Moon.lrc'));
    picker.onchange();
    assert.equal(get('sendBatch').hidden,false);
    await get('sendBatch').onclick();
    assert.deepEqual(requests.filter(x=>x[0]==='/upload'),[['/upload','one.MP3','Moon.lrc'],['/upload','two.wav','Moon.lrc']]);
    console.log('PASS',id);
  }
})();

