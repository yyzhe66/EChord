// Only accumulate elapsed time while media advances. Seeking resets the sample, not the total.
class Listening {
  constructor(seconds,send){
    this.threshold=Math.min(30000,seconds*500);
    this.send=send;
    this.total=0;
    this.last=null;
  }
  start(now,position){this.last={now,position}}
  stop(){this.last=null}
  sample(now,position){
    if(!this.last||this.sent)return;
    const elapsed=now-this.last.now, advance=(position-this.last.position)*1000;
    this.start(now,position);
    if(advance>0&&advance<=elapsed+350)this.total+=Math.min(elapsed,advance);
    if(this.total>=this.threshold){
      this.sent=true;
      this.send(Math.floor(this.total));
    }
  }
}
