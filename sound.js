// Prefer the original MP3 over HTTP. Local pages use ordinary sibling scripts,
// so opening the extracted folder does not require file:// fetch permission.
const matchAudio=(()=>{
 const byId=id=>document.getElementById(id);
 const state=byId('audioState'), button=byId('soundCheck'), signal=byId('signal');
 const pending=new Map(),cache=new Map();
 let context,out,analyser,data,lastSignal=0,probe=0,runId=0,timer=0;
 const tracks=['analyst','stands','commentary'];
 const status=t=>state.textContent=t;
 function packed(name){
  return new Promise((resolve,reject)=>{
   const script=document.createElement('script');
   script.src=name+'.pack.js?v=13';
   const clear=()=>{script.remove();delete window['matchPack_'+name]};
   script.onerror=()=>{clear();reject(Error('audio pack missing'))};
   script.onload=()=>{
    try{
     const raw=atob(window['matchPack_'+name]),bytes=new Uint8Array(raw.length);
     for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i);
     resolve(bytes.buffer)
    }catch(e){reject(e)}finally{clear()}
   };
   document.head.appendChild(script)
  })
 }
 async function read(name){
  if(location.protocol==='https:'||location.protocol==='http:'){
   const abort=new AbortController(),timeout=setTimeout(()=>abort.abort(),30000);
   try{
    const res=await fetch(name+'.mp3',{signal:abort.signal});
    if(!res.ok)throw Error('network');
    const buf=await res.arrayBuffer(),b=new Uint8Array(buf);
    if(b[0]===255||b[0]===73&&b[1]===68&&b[2]===51)return buf
   }catch{}finally{clearTimeout(timeout)}
  }
  return packed(name)
 }
 for(const name of tracks)pending.set(name,read(name).catch(()=>null));
 function load(name){
  if(!cache.has(name)){
   const work=(async()=>{
    const buf=await pending.get(name)||await read(name);
    pending.delete(name);
    return new Promise((ok,fail)=>context.decodeAudioData(buf,ok,fail))
   })();
   cache.set(name,work);
   work.catch(()=>{cache.delete(name);status((name==='stands'?'看台声':name==='analyst'?'女声点评':'男声解说')+'加载失败，请检查文件后重试')})
  }
  return cache.get(name)
 }
 function observe(){
  if(!context)return;
  analyser.getByteTimeDomainData(data);
  let peak=0;
  for(const value of data)peak=Math.max(peak,Math.abs(value-128));
  if(peak>1)lastSignal=performance.now();
  signal.value=Math.min(100,peak*2.7);
  if(probe||playing||performance.now()-lastSignal<500)requestAnimationFrame(observe);
  else{signal.value=0;watching=false}
 }
 let watching=false;
 function unlock(){
  if(!context){
   const Audio=window.AudioContext||window.webkitAudioContext;
   if(!Audio)throw Error('no Web Audio');
   context=new Audio();
   out=context.createGain();analyser=context.createAnalyser();analyser.fftSize=1024;
   data=new Uint8Array(analyser.fftSize);
   out.connect(analyser);analyser.connect(context.destination);
   context.onstatechange=()=>{if(context.state!=='running')status('声音已暂停，请点击「开启并试听」')}
  }
  if(context.state!=='running'){
   context.resume().catch(()=>status('请点击「开启并试听」恢复声音'));
   const kick=context.createBufferSource();
   kick.buffer=context.createBuffer(1,1,context.sampleRate);kick.connect(out);kick.start(0)
  }
  if(!watching){watching=true;requestAnimationFrame(observe)}
  return context
 }
 function cancel(){
  ++runId;clearTimeout(timer);probe=0;button.textContent='开启并试听';
  if(!playing)status('点击播放或试听，音量条显示实际音频信号')
 }
 function begin(){
  cancel();status('正在启动声音…');
  try{unlock()}catch{status('此浏览器无法启动音频，请换用 Chrome 或 Safari');return}
  const id=runId;
  setTimeout(()=>{
   if(id!==runId||probe)return;
   if(context.state!=='running')status('声音未启动，请点击「开启并试听」');
   else if(playing)status('如果音量条有波动却听不到声音，请检查标签页和系统音量')
  },900)
 }
 button.onclick=async()=>{
  if(probe){booth.stop();if(playing)booth.resume();return}
  if(playing)play(false);
  booth.stop();
  probe=1;const id=++runId;
  button.textContent='停止试听';status('正在准备英语解说和看台声…');
  let ctx;
  try{ctx=unlock()}catch{cancel();status('无法启动音频，请换用 Chrome 或 Safari');return}
  for(const [toggle,volume,value] of [['voiceSwitch','volume',86],['standsToggle','standsVolume',56]]){
   const el=byId(toggle),slider=byId(volume);
   if(+slider.value===0){slider.value=value;slider.oninput()}
   if(el.getAttribute('aria-pressed')==='false')el.click()
  }
  const stop=msg=>{if(id!==runId)return;booth.stop();status(msg)};
  timer=setTimeout(()=>stop('加载超时，请检查音频文件后重试'),45000);
  const duo=byId('duo').getAttribute('aria-pressed')==='true';
  const results=await Promise.allSettled([duo?'analyst':'commentary','stands'].map(load));
  if(id!==runId)return;
  if(ctx.state!=='running'){stop('浏览器尚未允许声音，请再次点击试听');return}
  if(results.every(x=>x.status==='rejected')){stop('声音文件加载失败，请完整解压游戏后重试');return}
  const missing=results[0].status==='rejected'?'英语解说':results[1].status==='rejected'?'看台声':'';
  clearTimeout(timer);
  const start=performance.now();
  status(missing?missing+'加载失败，正在试听另一声道':'正在试听英语解说和看台声…');
  if(results[0].status==='fulfilled')booth.preview(results[0].value,duo);
  if(results[1].status==='fulfilled')stadium.resume(ctx);
  timer=setTimeout(()=>stop(missing?missing+'加载失败，请重试':lastSignal>start?'检测到声音信号。若听不到，请检查标签页静音和音频输出设备。':'未检测到声音，请再次点击试听'),duo?8200:4800)
 };
 return {load,begin,unlock,cancel,get output(){return out},get testing(){return !!probe}}
})();
