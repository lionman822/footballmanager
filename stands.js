// Separate stadium and commentary buses share the gesture-unlocked audio context.
const stadium=(()=>{
 const dial=document.getElementById('standsVolume'),key=document.getElementById('standsToggle');
 let on=true,live=false,ac,decoded,master,bed,base,loading=false,broken=false,ducked=false;
 let event=null,rep=false,prev=0,offset=0,started=0,lastSwell=-10,ring=new Set();
 let bytes=fetch('stands.mp3').then(r=>r.ok?r.arrayBuffer():null).catch(()=>null);
 function level(){
  if(master)master.gain.setTargetAtTime(on?dial.value/100*(ducked?.69:1):0,ac.currentTime,ducked?.16:.45)
 }
 dial.oninput=level;
 function relax(){
  if(bed){offset=(ac.currentTime-started+offset)%24;bed.stop();bed=null}
  for(let node of ring)node.stop();
  ring.clear();lastSwell=-10
 }
 function run(){
  if(!on||!live||!ac||bed)return;
  if(!decoded){
   if(loading||broken)return;
   loading=true;
   Promise.resolve(bytes).then(data=>{bytes=null;return data||fetch('stands.mp3').then(r=>r.arrayBuffer())})
   .then(b=>ac.decodeAudioData(b)).then(b=>{decoded=b;run()})
   .catch(()=>{broken=true;key.textContent='看台声 · 重试'}).finally(()=>loading=false);
   return
  }
  bed=ac.createBufferSource();bed.buffer=decoded;bed.loop=true;bed.loopStart=0;bed.loopEnd=24;
  base=ac.createGain();base.gain.value=0;bed.connect(base);base.connect(master);
  started=ac.currentTime;bed.start(0,offset);base.gain.setTargetAtTime(.39,started,.16);level()
 }
 key.onclick=()=>{
  on=broken||!on;broken=false;key.setAttribute('aria-pressed',String(on));key.textContent=on?'看台声 · 开':'看台声 · 关';
  if(on)run();else relax()
 };
 function resume(context){
  if(!context)return;
  live=true;ac=context;
  if(!master){master=ac.createGain();master.gain.value=0;master.connect(ac.destination)}
  run()
 }
 function burst(start,length,amount){
  if(!bed||!on||!live)return;
  if(start!==26&&ac.currentTime-lastSwell<2.45)return;
  lastSwell=ac.currentTime;
  for(let old of ring){old.mix.gain.setTargetAtTime(0,ac.currentTime,.07)}
  const n=ac.createBufferSource(),amp=ac.createGain();
  n.mix=amp;amp.gain.value=amount;n.buffer=decoded;n.connect(amp);amp.connect(master);
  ring.add(n);n.onended=()=>ring.delete(n);n.start(ac.currentTime,start,length)
 }
 function tick(e,t,replay,voice){
  if(e!==event||rep!==replay||t<prev){event=e;rep=replay;prev=t<.5?-1:t-.02}
  if(ducked!==voice){ducked=voice;level()}
  if(bed&&!replay){
   for(const m of e.moves)if(m.beaten&&prev<m.beaten&&m.beaten<=t)burst(35,5.65,.42);
   if(prev<e.end&&t>=e.end){
    if(e.goal)burst(26,7.92,.95);
    else if(e.result==='射偏')burst(41,2.98,.61);
    else if(e.shot)burst(35,5.65,.59);
   }
  }
  prev=t
 }
 return {resume,tick,stop(){live=false;relax()}}
})();
