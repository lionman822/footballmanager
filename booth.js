// Match-clock commentary. Each take is indexed by offset and duration in one local recording.
const booth=(()=>{
 const el=id=>document.getElementById(id),toggle=el('voiceSwitch'),volume=el('volume'),sub=el('spoken'),meter=el('meter');
 let enabled=true,ctx,master,buffer,loading,source=null,busy=0,ending=null,serial=0;
 let lastE=null,isReplay=false,prev=-1,plans=[],failed=false,captionTimer,sourceEnd=0;
 const active=new Set();
 const partner=el('duo'),speaker=el('speaker');
 const analysis=[[3.99, 3.42425, "Yes, and watch where Baggio picks up the ball."], [7.61425, 3.0705, "That space behind the midfield is key."], [10.88475, 3.18475, "Pirlo's always looking for that forward run."], [14.2695, 3.04325, "One pass can take out the whole midfield."], [17.51275, 3.13879, "With Bale out wide, there's room inside."], [20.85154, 2.7655, "That's where Toni wants the delivery."], [23.81704, 3.06946, "Look how early he gets off the ground."], [27.0865, 3.15054, "It's the timing of the run that matters there."], [30.43704, 2.91096, "He's got to get above his marker."], [33.548, 3.07042, "That's a vital header from the defender."], [36.81842, 2.71408, "He's read that cross beautifully."], [39.7325, 2.91671, "Baggio loves to draw the keeper out."], [42.84921, 2.75429, "Watch the little change of pace there."], [45.8035, 2.69629, "He waits for the keeper to commit."], [48.69979, 3.12904, "Lovely feet. He's gone right round him."], [52.02883, 2.84512, "That first touch gives him the angle."], [55.07396, 2.43675, "He's made the defender turn."], [57.71071, 3.25392, "The second defender needs to come across."], [61.16463, 3.23871, "Mbapp\u00e9 will punish any space in behind."], [64.60333, 3.55437, "Two holding players give Baggio that freedom."], [68.35771, 2.79183, "Watch how quickly Madrid close the space."], [71.34954, 2.42325, "The fullbacks have a decision to make here."], [73.97279, 3.24079, "If they press Pirlo, who's picking up Baggio?"], [77.41358, 2.35067, "Toni gives them an outlet through the middle."], [79.96425, 2.52033, "There's a reason they're looking for Bale early."], [82.68458, 2.4205, "That switch stretches the back four."], [85.30508, 2.74546, "Look at the gap between the two centre backs."], [88.25054, 2.37637, "You can see why he's taken it on from there."], [90.82692, 2.64654, "He's struck that from well outside the box."], [93.67346, 2.4745, "Give the goalkeeper credit for staying big."], [96.34796, 2.30592, "That's excellent footwork from the keeper."], [98.85388, 2.46225, "The keeper still had plenty to do there."], [101.51613, 1.91254, "No way through that time."], [103.62867, 2.05554, "He's cut off the route to goal."], [105.88421, 2.34567, "Now watch the pass before the finish."], [108.42987, 2.63908, "See how little time he needs to finish?"], [111.26896, 1.77925, "He'll want another look at that one."], [113.24821, 2.46842, "That penalty's all about composure."], [115.91662, 2.27571, "There's the danger when you lose it there."]];
 let duet=true,guest=null,guestLoading=false,reply=null,lastGuest=-100,previewTimer,guestSpeaking=false;
 const cueHistory=new Map();
 function loadGuest(){
  if(!duet||guest||guestLoading)return;
  guestLoading=true;
  matchAudio.load('analyst').then(b=>{guest=b;partner.title='男声实况和女声战术分析'})
    .catch(()=>{partner.title='女声未加载，请重试'}).finally(()=>{guestLoading=false})
 }
 partner.onclick=()=>{
  duet=!duet;partner.setAttribute('aria-pressed',String(duet));
  partner.textContent=duet?'男女双人解说':'男声单人解说';
  reply=null;
  if(matchAudio.testing)stop();
  if(!duet&&guestSpeaking)stop(true);
  if(duet&&enabled)unlock()
 };
 const memory=new Map(),used=new Set(),recentName=new Map();
 let lastRemark=-100,segmentCalls=0;
 const group=(...keys)=>keys.flatMap(k=>clipBank[k]||[]);
 const take=(key,...ids)=>ids.map(i=>clipBank[key]?.[i]).filter(Boolean);
 const empty='点击播放收听解说，或先试听';
 const rate=()=>parseFloat(el('speed').value)||1;
 function status(text,role=''){
  speaker.dataset.role=role;speaker.textContent=role==='analysis'?'女声 · 战术点评':role==='live'?'男声 · 实况':'';
  sub.textContent=text;meter.classList.toggle('live',!!source)}
 function stop(voiceOnly=false){
  if(!voiceOnly){stadium.stop();matchAudio.cancel()}
  clearTimeout(ending);clearTimeout(captionTimer);ending=null;
  for(let node of active){node.onended=null;try{node.stop()}catch{}}
  active.clear();source=null;
  clearTimeout(previewTimer);reply=null;guestSpeaking=false;busy=sourceEnd=0;
  status(enabled?(failed?'音频未就绪，点击解说按钮重试':empty):'解说已关闭')
 }
 function unlock(){

  try{
   ctx=matchAudio.unlock();
   if(!master){
    master=ctx.createGain();master.gain.value=volume.value/100;master.connect(matchAudio.output)
   }
   if(enabled)loadGuest();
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
 function say(pool,priority=1,budget=10,people=[],analyst=false){
  if(!ready()||!pool.length)return false;
  const now=ctx.currentTime;
  // Use the actual voice clock. Finish the whole thought and leave a breath.
  const gap=priority===5?.38:priority===4?.55:priority===3?.68:.94;
  const wait=sourceEnd?Math.max(0,sourceEnd+(analyst?.4:gap)-now):0;
  if(!analyst&&priority<3&&(segmentCalls>=2||now-lastRemark<2.85||now<busy))return false;
  if((priority===5&&wait>1.4)||priority<5&&wait>(priority>=4?.65:priority===3?.34:.11))return false;
  const age=c=>serial-(memory.get(c[2])??-1000);
  const options=pool.filter(c=>c[1]+wait<=budget);
  const fresh=options.filter(c=>!used.has(c[2])&&age(c)>=6);
  const cap=priority===5?8:priority===4?22:people.length>1?32:people.length?43:54;
  let choices=fresh.length?fresh:options.filter(c=>age(c)>=cap).sort((a,b)=>age(b)-age(a)).slice(0,2);
  if(!choices.length)return false;
  const [start,length,text]=choices[Math.floor(Math.random()*choices.length)];
  const node=ctx.createBufferSource();node.buffer=analyst?guest:buffer;node.connect(master);
  active.add(node);node.start(now+wait,start,length);
  source=node;sourceEnd=now+wait+length;busy=sourceEnd+.89;
  lastRemark=now+wait;segmentCalls++;used.add(text);memory.set(text,++serial);
  for(let p of people)recentName.set(p,serial);
  clearTimeout(captionTimer);
  const show=()=>{if(source===node){guestSpeaking=analyst;status(text,analyst?'analysis':'live')}};
  if(wait>.02)captionTimer=setTimeout(show,wait*1000);else show();
  node.onended=()=>{active.delete(node);if(source===node){source=null;guestSpeaking=false;meter.classList.toggle('live',false);
    captionTimer=setTimeout(()=>{if(!source&&enabled)status(duet?'男女双人解说 · 现场':'男声解说 · 现场')},1250)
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

 // Queue one reply to a visible play. Only discuss the outcome once it has happened.
 function ask(ids,urgent=false){
  if(!duet||!enabled||!ids.length)return;
  const now=ctx.currentTime;
  if(!urgent&&now-lastGuest<8)return;
  reply={ids,urgent,after:Math.max(sourceEnd+.38,now+.16),until:Math.max(now,sourceEnd)+3.6}
 }
 function reaction(e,rep){
  const f=e.kicks.at(-1),m=e.moves.find(m=>m.keeper&&m.beaten);
  const ids=[];
  if(e.own&&e.j===7)ids.push(37);
  if(m)ids.push(14,13);
  if(f?.style==='抢点头球')ids.push(6,7,8);
  if(f?.clearance!=null)ids.push(9,10);
  if(f?.claim!=null)ids.push(10);
  if(f?.shot&&f.range>=23)ids.push(28,27);
  if(rep){
   if(e.kicks.length>1)ids.push(34);
   if(e.kicks.length>1&&f.at-e.kicks.at(-2).at-e.kicks.at(-2).ticks*.05<1.8)ids.push(35);
   ids.push(36)
  }else if(e.result==='射门被扑')ids.push(29,30,31);
  else if(e.result==='射门被封堵')ids.push(33,32);
  else if(e.result==='抢断'||e.result==='传球被断')ids.push(32,38);
  else if(e.result==='射偏')ids.push(36);
  if(!ids.length&&e.moves.some(m=>m.beaten))ids.push(12,16);
  ask(ids,rep)
 }
 function answer(e,seconds,rep,speed){
  if(!duet||!reply||!guest||!ready())return false;
  const now=ctx.currentTime;
  if(now>reply.until){reply=null;return false}
  if(now<reply.after||now<sourceEnd+.32)return false;
  if(!rep&&speed>1.5){reply=null;return false}
  let room=rep?8:(e.end-seconds)/speed-.32;
  if(!rep&&seconds>=e.end)return false;
  const choices=reply.ids.filter(id=>analysis[id][1]<=room&&now-(cueHistory.get(id)??-1000)>65);
  if(!choices.length)return false;
  const fresh=choices.filter(id=>!used.has(analysis[id][2]));
  const id=(fresh.length?fresh:choices)[0];
  if(!say([analysis[id]],2,room,[],true))return false;
  reply=null;lastGuest=now;cueHistory.set(id,now);
  return true
 }
 function tick(e,k,time,rep,alt,drill){
  stadium.tick(e,time,rep,!!source&&enabled&&+volume.value>0);
  if(!ready())return;
  if(e!==lastE||rep!==isReplay){
   segmentCalls=0;lastE=e;isReplay=rep;prev=time<1.1?-1:time-.08;
   if(rep){
    reaction(e,true);
    const f=e.kicks.at(-1),round=e.moves.find(m=>m.keeper&&m.beaten);
    const key=f.open&&round?(round.who===8?'eightRep':'roundRep'):f.style==='抢点头球'?'headRep':f.style.includes('弧线')?'curlRep':f.range>=23?'longRep':null;
    plans=[.66,1.35,2.05,2.7].flatMap(dt=>(key?[key,'rep']:['rep']).map(k=>({at:time+dt,priority:2,pool:group(k),people:[]})))
   }else{
    plans=lines(e,k,alt,drill);

   }
  }
  if(time<prev)prev=time-.02;
  const speed=rep?.5:rate();
  if(prev<e.end&&time>=e.end&&!rep&&!e.goal){
   reaction(e,false);
   // Very short finishing drills have no room between calls. Let the
   // analyst take a turn at the result, leaving the next goal call clear.
   if(drill&&speed<=1.5&&k>0&&guest&&duet&&reply&&ctx.currentTime-lastGuest>7){
    const cap=events[k+1]?.goal?(e.seconds-e.end)+events[k+1].end/speed-.48:4;
    const pool=reply.ids.filter(id=>ctx.currentTime-(cueHistory.get(id)??-100)>50).map(id=>analysis[id]);
    if(say(pool,4,cap,[],true)){
     prev=time;lastGuest=ctx.currentTime;reply=null;return
    }
   }
  }
  if(!rep&&duet&&!reply&&ctx.currentTime-lastGuest>10&&time<e.end){
   for(const f of e.kicks){
    if(f.shot||f.at<=prev||f.at>time)continue;
    if(f.cross)ask(e.own&&f.to===10?[5,8]:[8,7]);
    else if(e.own&&f.from===5)ask([2,22,3]);
    else if(e.own&&f.to===7)ask([4,24,21]);
    else if(e.own&&f.to===8)ask([19,0,1]);
    else if(e.own&&f.to===10)ask([23,7]);
    else if(!e.own&&f.to===10)ask([18]);
    else if(Math.abs(f.y-f.sy)>28)ask([25,21])
   }
   for(const m of e.moves){
    if(m.at>prev&&m.at<=time)ask(m.keeper&&m.who===8?[11,13]:[17]);
    if(m.beaten>prev&&m.beaten<=time&&m.beaten)ask(m.keeper?[14,13]:[12,16])
   }
  }
  if(answer(e,time,rep,speed)&&rep)plans.called=true;
  for(const cue of plans){
   if((rep&&guest&&reply&&duet)||cue.at<=prev||cue.at>time||(rep&&plans.called))continue;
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
    if(reply&&priority>=3)reply.after=sourceEnd+.38;
    if(k===0&&!rep&&!drill&&cue.at===0)ask([0,1,19],true);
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
 function reset(newGame=false){stop();lastE=null;prev=-1;lastRemark=-100;if(newGame){used.clear();recentName.clear();cueHistory.clear();lastGuest=-100}}
 function preview(b,both){
  unlock();
  if(!matchAudio.testing||!enabled||!master)return;
  const [start,length,text]=clipBank.intro[0];
  const n=ctx.createBufferSource();n.buffer=b;n.connect(master);source=n;active.add(n);status(text,'live');
  n.onended=()=>{active.delete(n);if(source===n){source=null;meter.classList.toggle('live',false)}};
  n.start(ctx.currentTime+.12,start,both?analysis[0][0]+analysis[0][1]-start:length);
  if(both)previewTimer=setTimeout(()=>{if(source===n)status(analysis[0][2],'analysis')},1000*(analysis[0][0]-start+.12))
 }
 function resume(){if(matchAudio.testing)stop();clearTimeout(ending);matchAudio.begin();unlock();stadium.resume(ctx);if(!source&&enabled&&buffer)status(duet?'男女双人解说 · 现场':'男声解说 · 现场')}
 return {tick,resume,stop,reset,finish,preview}
})();
