const fs=require('fs'),r=22050,n=r*24,b=Buffer.alloc(44+n*2);
b.write('RIFF');b.writeUInt32LE(b.length-8,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);
[1,1].forEach((v,i)=>b.writeUInt16LE(v,20+2*i));b.writeUInt32LE(r,24);b.writeUInt32LE(2*r,28);b.writeUInt16LE(2,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(n*2,40);
for(let i=0;i<n;i++){
 const t=i/r,k=Math.floor(t*2),p=t%0.5,root=[48,45,41,43,48,48][k>>3];
 const note=root+[12,19,24,28,31,28,24,19][k%8]+(root===45&&k%4===3?-1:0);
 const wave=(m,s)=>Math.sin(2*Math.PI*440*2**((m-69)/12)*s);
 b.writeInt16LE((12500*wave(note,p)*Math.exp(-5*p)*Math.min(1,p*90,(.5-p)*40)+5200*wave(root,t%4)*Math.sin(Math.PI*(t%4)/4))*Math.min(1,24-t),44+2*i);
}
fs.writeFileSync('demo/Dawn.wav',b);
