// Runs on the audio thread. Keep the hardware context at its native rate
// and produce mono frames without ever monitoring our microphone locally.
class RoomMicrophone extends AudioWorkletProcessor {
  constructor({processorOptions}){
    super();
    this.rate=processorOptions.rate;
    this.samples=new Float32Array(processorOptions.size);
    this.phase=0;this.last=0;this.count=0;
    this.power=0;this.peak=0;this.tail=0;this.stopped=false;
    this.port.onmessage=()=>{this.stopped=true;};
  }
  process(inputs){
    const channel=inputs[0]?.[0];
    if(this.stopped)return false;
    if(!channel)return true;
    const size=this.samples.length;
    for(let i=0;i<channel.length;i++){
      const x=channel[i];
      this.phase+=this.rate;
      while(this.phase>=sampleRate){
        this.phase-=sampleRate;
        const v=x+(this.last-x)*this.phase/this.rate;
        this.samples[this.count++]=v;
        this.power+=v*v;
        this.peak=Math.max(this.peak,Math.abs(v));
        if(this.count===size){
          // Let consonants open the gate and keep quiet endings intact.
          if(this.power>size*.0032**2 || this.peak>.018)this.tail=6;
          if(this.tail>0){
            this.tail--;
            this.port.postMessage({samples:this.samples,at:currentTime},[this.samples.buffer]);
            this.samples=new Float32Array(size);
          }
          this.power=0;this.peak=0;this.count=0;
        }
      }
      this.last=x;
    }
    return true;
  }
}
registerProcessor('room-microphone',RoomMicrophone);
