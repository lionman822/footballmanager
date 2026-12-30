// Match-clock commentary. Each take is indexed by offset and duration in one local recording.
const booth=(()=>{
 const el=id=>document.getElementById(id),toggle=el('voiceSwitch'),volume=el('volume'),sub=el('lineEN'),meter=el('meter');
 let enabled=true,ctx,master,buffer,loading,source=null,busy=0,ending=null,serial=0;
 let lastE=null,isReplay=false,prev=-1,plans=[],failed=false,captionTimer,sourceEnd=0;
 const active=new Set();
 const memory=new Map(),used=new Set(),recentName=new Map();
 let lastRemark=-100,segmentCalls=0;
 const group=(...keys)=>keys.flatMap(k=>clipBank[k]||[]);
 const take=(key,...ids)=>ids.map(i=>clipBank[key]?.[i]).filter(Boolean);
 const empty='英语现场解说 · 点击播放收听';
 const rate=()=>parseFloat(el('speed').value)||1;
 function status(text){sub.textContent=text;meter.classList.toggle('live',!!source)}
 function stop(voiceOnly=false){
  if(!voiceOnly){stadium.stop();matchAudio.cancel()}
  clearTimeout(ending);clearTimeout(captionTimer);ending=null;
  for(let node of active){node.onended=null;try{node.stop()}catch{}}
  active.clear();source=null;
  busy=sourceEnd=0;
  status(enabled?(failed?'音频未就绪，点击解说按钮重试':empty):'解说已关闭')
 }
 function unlock(){

  try{
   ctx=matchAudio.unlock();
   if(!master){
    master=ctx.createGain();master.gain.value=volume.value/100;master.connect(matchAudio.output)
   }
   if(enabled&&!loading&&!buffer){
    failed=false;status('正在载入英语现场解说…');
    loading=matchAudio.load('commentary').then(b=>{buffer=b;if(enabled)status('英语男声 · 已就绪')})
      .catch(()=>{failed=true;status('加载失败，点击解说按钮重试')}).finally(()=>{loading=null})
   }
  }catch{failed=true;status('当前浏览器无法播放解说')}
 }
 function ready(){return enabled&&buffer&&ctx?.state==='running'}
 toggle.onclick=()=>{
  enabled=failed||!enabled;
  toggle.textContent=enabled?'英语解说 · 开':'英语解说 · 关';toggle.setAttribute('aria-pressed',String(enabled));
  if(enabled){failed=false;unlock();if(buffer)status('英语男声 · 已就绪')}else stop(true)
 };
 volume.oninput=()=>{if(master)master.gain.setTargetAtTime(volume.value/100,ctx.currentTime,.025)};
 function say(pool,priority=1,budget=10,people=[]){
  if(!ready()||!pool.length)return false;
  const now=ctx.currentTime;
  // Use the actual voice clock. Finish the whole thought and leave a breath.
  const gap=priority===5?.38:priority===4?.55:priority===3?.68:.94;
  const wait=Math.max(0,sourceEnd+gap-now);
  if(priority<3&&(segmentCalls>=2||now-lastRemark<2.85||now<busy))return false;
  if((priority===5&&wait>1.4)||priority<5&&wait>(priority>=4?.65:priority===3?.34:.11))return false;
  const age=c=>serial-(memory.get(c[2])??-1000);
  const options=pool.filter(c=>c[1]+wait<=budget);
  const fresh=options.filter(c=>!used.has(c[2])&&age(c)>=6);
  const cap=priority===5?8:priority===4?22:people.length>1?32:people.length?43:54;
  let choices=fresh.length?fresh:options.filter(c=>age(c)>=cap).sort((a,b)=>age(b)-age(a)).slice(0,2);
  if(!choices.length)return false;
  const [start,length,text]=choices[Math.floor(Math.random()*choices.length)];
  const node=ctx.createBufferSource();node.buffer=buffer;node.connect(master);
  active.add(node);node.start(now+wait,start,length);
  source=node;sourceEnd=now+wait+length;busy=sourceEnd+.89;
  lastRemark=now+wait;segmentCalls++;used.add(text);memory.set(text,++serial);
  for(let p of people)recentName.set(p,serial);
  clearTimeout(captionTimer);
  const show=()=>{if(source===node)status(text)};
  if(wait>.02)captionTimer=setTimeout(show,wait*1000);else show();
  node.onended=()=>{active.delete(node);if(source===node){source=null;meter.classList.toggle('live',false);
    captionTimer=setTimeout(()=>{if(!source&&enabled)status('英语男声 · 现场解说')},1250)
  }};
  return true
 }
 function lines(e,k,alt,drill){
  const voice=n=>alt&&n===20?22:alt&&n===14?23:n;
  const path=e.path.map(i=>voice(i+(e.own?0:11))),cues=[];
  const add=(at,pool,priority=1,...people)=>{if(at>=0&&pool.length)cues.push({at,pool,priority,people})};
  const set=e.own&&e.j>=6,opener=k===0&&!drill;
  const finish=e.kicks.at(-1),round=e.moves.find(m=>m.keeper);
  if(e.trial===1&&path[0]===8)add(.01,group('break8'),2,8);
  if(e.trial===1)add(.02,take('solo',0,1),2);
  if(opener)add(0,group('intro'),2);
  if(set)add(.02,group(e.j===7?'pen':'free'),2,8);
  let start=0;
  for(let j=0;!set&&j<path.length;j++){
   const n=path[j],next=path[j+1],f=e.kicks[j];
   const pair=next!=null&&f&&!f.shot?group('c'+n+'_'+next):[];
   const linked=pair.length&&f.at-start<2.85;
   if(!linked&&(!opener||j>0)){
    const on=group('on'+n).filter(c=>n!==8||c!==clipBank.on8[3]||recentName.has(8));
    add(start+.06,on,2,n)
   }
   if(f&&!f.shot){
    if(pair.length)add(f.at+.04,pair,2,n,next);
    const wide=f.cross||Math.abs(f.sy-34)>15&&f.x>=88.5&&Math.abs(f.y-34)<20;
    if(wide)add(f.at+.08,group('cross'),2);
    else if(next!=null)add(f.at+.16,take('pass',1,2,...(f.x-f.sx>10?[0]:[]),...(Math.abs(f.y-34)>17?[3]:[])));
    start=f.at+f.ticks*.05
   }else if(f?.shot)add(Math.max(start+.18,f.at-1.98),group('chance'),1)
  }
  if(e.own&&!set&&!e.practice){
   const r=e.frames.findIndex((fr,i)=>i>=10&&fr.who!==8&&fr.state[35]===19&&fr.state[34]>13&&fr.state[32]>fr.state[88]);
   if(r>=0)add(r*.05,group('run'),2,8)
  }
  for(const m of e.moves){
   if(m.keeper){
    if(m.who===8)add(m.at,group('break8'),2,8);
    add(m.at,group('solo'),2);continue
   }
   if(m.who===8)add(m.at,group('bDuel'),2,8);
   add(m.at,group('duel'),1);
   if(m.beaten){
    if(m.who===8)add(m.beaten,group('bBeat'),2,8);
    add(m.beaten,group('beat'),2)
   }
  }
  const n=path.at(-1);
  if(e.goal){
   const gf=e.own?e.a:e.b,ga=e.own?e.b:e.a;
   if(finish?.open&&round?.beaten){
    if(n===8)add(e.end,group('g8solo'),5,n);
    add(e.end,group('roundG'),5)
   }
   if(finish?.style==='挑射')add(e.end,group('lobbed'),5);
   add(e.end,group('g'+n),5,n);
   if(!drill)add(e.end,gf+ga===1?group('open'):gf===ga?group('level'):gf===ga+1?group('lead'):[],5);
   add(e.end,group(e.own?'gh':'ga'),5);
   add(e.end,group('goal'),5)
  }else{
   const key={'射门被扑':'save','射偏':'wide','抢断':'tackle','射门被封堵':'block','传球被断':'steal'}[e.result];
   const i=voice(e.defender);
   if(key==='tackle'&&i!=null&&i%11===0)add(e.end,group('winGK'),4,i);
   if(i!=null&&(!e.shot||key==='save'))add(e.end,group((key==='save'?'d':'w')+i),e.shot?4:3,i);
   if(key==='wide'&&finish?.range>=23)add(e.end,finish.style==='大力远射'?group('distance'):take('distance',0),4);
   if(key&&!(key==='wide'&&finish?.high))add(e.end,group(key),e.shot?4:3);
   if(!e.shot)add(e.end,group('win'),3)
  }
  return cues.sort((a,b)=>a.at-b.at||b.priority-a.priority)
 }
 function tick(e,k,time,rep,alt,drill){
  stadium.tick(e,time,rep,!!source&&enabled&&+volume.value>0);
  if(!ready())return;
  if(e!==lastE||rep!==isReplay){
   segmentCalls=0;lastE=e;isReplay=rep;prev=time<1.1?-1:time-.08;
   if(rep){
    const f=e.kicks.at(-1),round=e.moves.find(m=>m.keeper&&m.beaten);
    const key=f.open&&round?(round.who===8?'eightRep':'roundRep'):f.style==='抢点头球'?'headRep':f.style.includes('弧线')?'curlRep':f.range>=23?'longRep':null;
    plans=[.66,1.35,2.05,2.7].flatMap(dt=>(key?[key,'rep']:['rep']).map(k=>({at:time+dt,priority:2,pool:group(k),people:[]})))
   }else plans=lines(e,k,alt,drill)
  }
  if(time<prev)prev=time-.02;
  const speed=rep?.5:rate();
  for(const cue of plans){
   if(cue.at<=prev||cue.at>time||(rep&&plans.called))continue;
   const {priority,people,pool}=cue;
   if(priority<4&&people.some(n=>serial-(recentName.get(n)??-90)<(people.length===2?1:2)))continue;
   if(speed>=5&&priority<3||speed>=2&&priority<2)continue;
   let budget=priority>=3?8:(e.end-time)/speed+(rep?.5:e.j===7&&e.own?-.06:-.38);
   // At high speeds, leave room for the next finish in short drills.
   if(!rep&&priority>=3&&priority<5&&speed>1){
    const next=events[k+1];
    if(next?.goal){
     const tail=(e.seconds-time)/(e.defender!=null?1:speed);
     budget=Math.min(budget,tail+next.end/speed-.38)
    }
   }
   if(!rep&&priority<3){
    // Save the next breath for an upcoming two-player combination.
    const next=plans.find(q=>q.at>time&&q.people.length===2);
    if(cue.at>0&&next&&people.length<2&&next.at-time<1.9*speed&&next.pool.some(c=>!used.has(c[2])&&c[1]<=(e.end-next.at)/speed-.4))continue
   }
   if(say(pool,priority,budget,people)){
    if(rep)plans.called=true;
    if(priority>=3)break
   }
  }
  prev=time
 }
 function finish(e,drill){
  if(!ready()||drill||!e)return;
  const line=group(e.a>e.b?'finalHome':e.a<e.b?'finalAway':'finalDraw','end');
  ending=setTimeout(()=>say(line,4),Math.max(100,1000*(busy-ctx.currentTime+.12)))
 }
 function reset(newGame=false){stop();lastE=null;prev=-1;lastRemark=-100;if(newGame){used.clear();recentName.clear()}}
 function preview(){
  unlock();
  matchAudio.load('commentary').then(b=>{
   if(!matchAudio.testing||!enabled||!master)return;
   const [start,length,text]=clipBank.intro[0];
   const n=ctx.createBufferSource();n.buffer=b;n.connect(master);source=n;active.add(n);status(text);
   n.onended=()=>{active.delete(n);if(source===n){source=null;meter.classList.toggle('live',false)}};
   n.start(ctx.currentTime+.2,start,length)
  }).catch(()=>status('解说音频未能加载'))
 }
 function resume(){if(matchAudio.testing)stop();clearTimeout(ending);matchAudio.begin();unlock();stadium.resume(ctx);if(!source&&enabled&&buffer)status('英语男声 · 现场解说')}
 return {tick,resume,stop,reset,finish,preview}
})();
