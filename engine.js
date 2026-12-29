// One possession per highlight. The attacking goal is x=105 in the local frame.
// All positions, times and velocities are in metres, seconds and m/s.
const pitchAI=(()=>{
const dt=.05,cap=(x,l,h)=>Math.min(h,Math.max(l,x)),hyp=(x,y)=>Math.sqrt(x*x+y*y),
 dist=(p,q)=>hyp(p.x-q.x,p.y-q.y),mix=(a,b,t)=>a+(b-a)*t;
const speedCaps=[[6.4,8.35,8.85,8.05,8.8,7.4,8.5,9.8,8.35,8.9,7.7],[6.5,9.15,9.15,8.7,8.45,8.4,8.55,9.45,8.1,8.6,9.95]];
const getMax=(team,i,alt)=>team&&alt&&i===9?9.7:speedCaps[team][i];
const roles=['保持阵型','持球推进','向前接应','拉开宽度','后点包抄','牵制中卫','回撤接球','保护身后','压迫持球人','封堵传球线','贴身盯防','回追补位','守门选位','扑救','前场待机','跑向落点','准备主罚','排人墙','等待开球','斜插身后','防守平衡','出击封角','虚晃引诱','变向拨球','加速突破','侧移封堵','扑向假动作','下地封球','单刀推进','内切寻找射门','边路推进','包抄争顶','起跳争顶','争顶解围'];
const routeBias=[[5,7,10],[8,7,9,10],[8,10],[10,8],[9,10,7],[5,8],[8],[8]];
const by=[34,9,26,42,59,24,44,7,34,61,34];
// Scenario ratings, not scouting data. Finish, range, bend, control, round,
// aerial, vision, defending. Keeper ratings use their own four dimensions.
const cards=[
 [18,24,22,48,3,34,72,90,'稳健出球',90,97,94,96],
 [57,62,65,78,18,76,83,98,'封住内线'],
 [66,69,45,64,10,95,81,96,'制空拦截'],
 [46,61,64,77,14,81,91,99,'预判补位'],
 [47,59,45,68,10,83,72,97,'收紧右路'],
 [76,91,96,87,31,44,99,70,'直塞与弧线远射'],
 [62,66,58,81,25,58,81,98,'夺回球权后分球'],
 [90,98,88,92,52,87,83,59,'加速与大力远射'],
 [97,86,98,99,98,62,96,24,'假射过门将 · 巧射'],
 [86,88,95,92,49,57,89,51,'内切弧线球'],
 [95,58,62,72,15,99,74,46,'抢点头球 · 一脚终结'],
 [15,19,18,43,2,41,69,94,'长臂封角',82,96,99,94],
 [78,98,70,84,28,72,86,85,'后插上重炮'],
 [51,70,46,60,11,89,75,94,'强硬对抗'],
 [54,54,47,64,10,92,70,92,'正面封堵'],
 [49,58,61,75,18,68,82,87,'压缩边路'],
 [68,82,62,77,20,91,86,91,'保护中路'],
 [70,77,76,87,37,66,88,86,'持球摆脱'],
 [81,77,82,93,61,63,78,49,'边路突入'],
 [82,89,96,89,39,52,93,48,'弧线与挑射'],
 [91,85,80,89,46,90,88,75,'后点抢射'],
 [98,91,88,97,73,72,84,37,'高速单刀 · 低射'],
 [91,81,89,98,78,55,84,42,'变向突破'],
 [57,60,59,67,12,89,84,89,'预判与出球']
].map(([finish,range,bend,touch,round,head,vision,defend,style,rush,reflex,reach,read])=>({finish,range,bend,touch,round,head,vision,defend,style,rush,reflex,reach,read}));
const profile=(id,alt)=>cards[alt&&id===20?22:alt&&id===14?23:id];
function simulate(e,R,V,O,alt){
 const us=e.own,team=us?0:1,mode=us?e.j:e.channel,stationary=us&&mode>=6,pen=stationary&&mode===7;
 const [direct,pace,height,push,width,press]=V.map(x=>x/100),urgency=us?pace:.79,
 defence=us?[.75,.53,.22][O]:height,pressure=us?[.72,.5,.21][O]:press,
 broad=us?width:.78,fb=us?push:.46;
 const base=stationary?78:us&&mode===3?26:34+R()*14;
 const line0=cap(83-22*defence+(base-40)*.33+R()*4,54,84);
 const training=e.trial===3;
 // Some highlights begin with an overlap already in progress in the final third.
 const overlap=!e.trial&&!e.practice&&!stationary&&e.side<0&&
  (us?(mode===4||mode===0&&base<41):mode!==1&&base>41);
 const flank=us?(mode===4?9:7):(mode===0?9:7);
 const server=e.side<0?7:9;
 const start=overlap?flank:training?(server===e.attacker?(server===7?1:4):server):e.trial?e.attacker:e.practice?e.attacker:us?[6,6,5,0,5,3,8,8][mode]:[6,5,1][mode];
 const make=(att,i)=>{
  let tm=att?team:1-team;
  let x=att?[5,base-11,base-18,base-18,base-11,base,base-2,base+13,base+11,base+13,Math.min(base+23,line0-2)][i]:
  [102,line0-1,line0,line0,line0-1,line0-12,line0-12,line0-17,line0-22,line0-17,line0-29][i];
  let y=by[i]+(R()-.5)*5;
  if(!att&&tm===0&&i===8)x=Math.min(51,line0-24);
  if(!att&&us&&O===2&&i===8){x=line0;y=34}
  if(!att&&us&&O===1&&i===8)y=44;
  if(!att&&us&&O===1&&i===10)y=24;
  if(!i)y=34;
  if(stationary){
   if(att&&i===8){x=pen?93:79;y=pen?34:34+e.side*6}
   else if(att&&i){x=[0,50,40,40,50,65,65,74,0,74,75][i];y=by[i]}
   else if(!att&&!i){x=104.8;y=34}
   else if(!att){x=i%2?69:63;y=5+i*5.3;if(!pen&&i<4){x=89.5;y=34+e.side*3.8+(i-2)*1.2}}
  }
  return {i,tm,attr:profile(tm*11+i,alt),key:tm*11+i,att,x,y,vx:0,vy:0,tx:x,ty:y,role:0,limit:0,max:getMax(tm,i,alt),work:0,phase:R()*6.28}
 };
 const A=Array.from({length:11},(_,i)=>make(true,i)),D=Array.from({length:11},(_,i)=>make(false,i)),all=[...A,...D];
 if(e.practice){
  const i=e.attacker,marker=D[i===7?1:i===9?4:2],p=A[i];
  p.x=59+R()*5;p.y=i===7?13:i===9?55:31;
  marker.x=p.x+5.8;marker.y=p.y+(R()-.5)*1.3;
  for(let q of all)if(q!==marker&&q!==p&&dist(p,q)<9)q.y+=q.y>p.y?9:-9;
 }
 if(overlap){
  const wing=A[flank],side=flank===7?-1:1;
  const front=80+R()*5.5;
  for(let a of A){
   a.x=[11,54,40,43,53,65,61,front-6,front-5,front-6,front-1][a.i];
   if(a.i>=7)a.vx=3.4;
  }
  const opposite=A[flank===7?9:7];
  if(opposite.attr.head>=83){opposite.x=front-2;opposite.y=34-side*(6+R()*3)}
  wing.x=front;wing.y=34+side*(21+R()*7);wing.vx=4.8;
  for(let q of D)if(q.i){
   q.x=front+(q.i<=4?1.3+R()*2:-9-R()*13);
   if(q.i===2||q.i===3)q.y=34+(q.i===2?-1:1)*(3+R()*4);
   if(q.i===(side<0?1:4)){q.x=front-4;q.y=wing.y-side*2}
  }
  if(!us)D[8].x=44
 }
 if(training){
  const p=A[start],q=A[e.attacker];
  for(const a of A)if(a.i){a.x=58+(a.i>4?12:0);a.y=by[a.i]}
  p.x=83+R()*6;p.y=34+e.side*(19+R()*7);p.vx=3.8;
  q.x=86+R()*3;q.y=34+(R()-.5)*10;q.vx=3.2;
  for(const a of D)if(a.i){a.x=a.i<5?90:69;a.y=by[a.i]}
  D[2].x=90+R()*2;D[2].y=q.y+e.side*(1.6+R()*3);
  D[3].x=90;D[3].y=q.y-e.side*(3+R()*4);
  D[e.side<0?1:4].x=p.x-3.5;
 }else if(e.trial){
  // Identical starting problems can be tried with different forwards.
  const close=e.trial===1,point=close?84+R()*3:73+R()*4;
  const y=34+e.side*(1+R()*(close?6.3:8.5));
  for(const p of A)if(p.i&&p.i!==start){
   p.x=point-(p.i<5?33:p.i<7?21:10)-R()*4;
   p.y=by[p.i]+(p.i===10?-e.side*10:0)
  }
  const p=A[start];p.x=point;p.y=y;p.vx=close?4.2:1.75;
  D[0].x=close?99+R()*4:101+R()*3;D[0].y=34+(y-34)*.18;
  for(const q of D)if(q.i){
   q.x=point-12-R()*17;q.y=by[q.i];
   if(q.i===2){q.x=point-(close?5+R()*9:4);q.y=y+e.side*3}
   if(!close&&q.i<=4&&q.i!==2){q.x=point+8+R()*5;q.y=34+[0,-13,0,1,13][q.i]+(R()-.5)*6}
  }
 }
 const keeper=D[0],defenders=D.filter(q=>q.i&&(q.tm||q.i!==8));
 const notes=[];
 const note=(p,action,why)=>{if(notes.at(-1)?.action!==action||notes.at(-1)?.who!==p.key)notes.push({at:time,who:p.key,action,why})};
 let pastKeeper=null,runAt=0,arrival=null;
 // A defender between the ball and goal can cover the runner.
 function through(p){
  return p.x>77&&Math.abs(p.y-34)<13&&!defenders.some(q=>q.x>p.x-.7&&Math.abs(q.y-mix(p.y,34,cap((q.x-p.x)/(105-p.x),0,1)))<4.5)
 }
 const keeperPlan=R()*5-2.5,drive=R(),reachAt=6.6+R()*1.65;
 let defender=null,duel=null,retryAt=0;
 const moves=[];
 function stopBy(q,what){defender=q.key;result=what}
 let control=null,carrier=A[start],ball={x:carrier.x+.95,y:carrier.y},fly=null,time=0,held=0,steps=0,prev=null,
 nextChoice=overlap?.65+R()*.7:e.trial?.5:stationary?1.45:.95+R()*.7,result='',goal=false,shot=false,passCount=0,pressing=null;
 let path=[start],kicks=[],frames=[],line=training?90:overlap?carrier.x+2:line0;
 // Separate the two sides at the instant possession starts.
 if(!stationary&&!training&&!overlap)for(let p of D)if(dist(p,carrier)<5){p.x+=5;p.y+=p.y>34?-3:3}
 const wideBuild=p=>!stationary&&p.i&&p.x>=60&&Math.abs(p.y-34)>13&&
  (training&&p.i===start||!e.trial&&[1,4,7,9].includes(p.i)&&(us&&[0,4].includes(mode)||drive>.28));
 function plan(p,x,y,role,limit){
  p.tx=cap(x,.35,104.8);p.ty=cap(y,1,67);p.role=role;p.limit=Math.min(limit,p.max)
 }
 function gap(x,y,list,ignore){
  let r=25;for(let q of list)if(q!==ignore)r=Math.min(r,hyp(q.x-x,q.y-y));return r
 }
 function lane(from,x,y){
  let dx=x-from.x,dy=y-from.y,d=dx*dx+dy*dy||1,best=10;
  for(let q of D){
   let t=((q.x-from.x)*dx+(q.y-from.y)*dy)/d;
   if(t<.06||t>.98)continue;
   best=Math.min(best,hyp(q.x-from.x-t*dx,q.y-from.y-t*dy))
  }return best
 }
 function offside(){
  let first=0,second=0;
  for(let p of D){if(p.x>=first){second=first;first=p.x}else if(p.x>second)second=p.x}
  return Math.max(52.5,second,ball.x)
 }
 function seekSpace(p,x,y,role,limit){
  let best=-1e6,xx=x,yy=y;
  for(let d of [0,-5,5]){
   let a=cap(y+d,3,65),score=.54*Math.min(8,gap(x,a,D))+.47*Math.min(10,gap(x,a,A,p))+.46*Math.min(4,lane(ball,x,a))-.36*Math.abs(d)-.22*Math.abs(a-p.ty);
   if(score>best){best=score;xx=x;yy=a}
  }
  plan(p,xx,yy,role,limit)
 }
 // Start a take-on only against a real opponent between the carrier and goal.
 function tryMove(){
  const p=carrier;
  if((training||wideBuild(p)&&p.x>80)||duel||time<retryAt||held<.36||p.i<6||p.x>90||pastKeeper===p||through(p)||time>17.2)return;
  const q=D.filter(q=>q.i&&(q.tm||q.i!==8)&&q.x>p.x+(us&&p.i===8?1.32:1.65)&&q.x<p.x+(us&&p.i===8?7.55:7.2)&&Math.abs(q.y-p.y)<(us&&p.i===8?4.1:3.7))
   .sort((a,b)=>dist(p,a)-dist(p,b))[0];
  if(!q)return;
  if(us&&p.i===8&&D.some(d=>d!==q&&dist(d,p)<3.15))return;
  const maestro=us&&p.i===8;
  const skill=cap((p.attr.touch-65)*.03,.12,.94)*(p.i===6?.6:1);
  retryAt=time+(maestro?.78:1.35);
  if(!(e.practice&&moves.length===0)&&R()>(maestro?.96:skill))return;
  const evalSide=sign=>{
   let y=p.y+sign*4.4;
   if(y<1.8||y>66.2)return -100;
   return Math.min(8,gap(p.x+5,y,D,q))-.17*Math.abs(y-34)-sign*(q.y-p.y+.55*q.vy)+.28*sign*p.vy
  };
  const sign=evalSide(1)>evalSide(-1)?1:-1;
  duel={at:time,who:p.key,marker:q.key,x:p.x,y:p.y,sign,skill,beaten:0,
   reaction:.25+R()*.4+skill*.19};
  moves.push(duel);decisions()
 }
 function attack(p,bx,byy,onside){
  let i=p.i;
  if(fly&&!fly.shot&&p===fly.receiver){
   plan(p,fly.x+(fly.cross?1.55:0),fly.y,fly.cross?(fly.ticks-fly.step<=8?32:31):15,p.max);return
  }
  if(p===carrier&&!fly){
   if(duel){
    const a=time-duel.at,s=duel.sign;
    if(duel.keeper){
     if(a<.28)plan(p,p.x+1.5,duel.y-s*1.1,22,2.4);
     else if(a<1.17)plan(p,p.x+1.45,duel.y+s*5.1,23,5.9);
     else plan(p,Math.min(103,p.x+6),duel.y+s*3.45,24,6.4);
     return
    }
    if(a<.32)plan(p,p.x+2,duel.y-s*1.35,22,2.5);
    else if(a<1.16)plan(p,p.x+2.3,duel.y+s*5.5,23,5.25);
    else plan(p,p.x+8,duel.y+s*3.65,24,p.max*.87);
    return
   }
   if(!i){plan(p,8,34,1,1.7);return}
   if(wideBuild(p)&&p.x<91){
    plan(p,p.x+9,34+Math.sign(p.y-34)*20,30,Math.min(7.4,p.max*.82));return
   }
   if(through(p)&&keeper.x>p.x+2){
    plan(p,p.x+7,mix(p.y,34,.43),28,Math.min(6.35,p.max*.79));return
   }
   let wide=(i===7||i===9)&&p.x<80,aim=wide?p.y:34;
   if((i===7||i===9)&&p.x>57&&p.x<87&&Math.abs(p.y-34)>12&&p.attr.range>80&&drive>.26){
    const inward=p.y>34?-1:1;
    if(lane(p,p.x+5,p.y+inward*6)>1.9){
     plan(p,p.x+5,p.y+inward*8,29,Math.min(6.8,p.max*.78));return
    }
   }
   let best=-1e6,y=p.y;
   for(let dy of [0,-4,4,-7,7]){
    let yy=cap(p.y+dy,2,66),s=gap(p.x+6,yy,D)*.64+lane(p,p.x+7,yy)*.36-.37*Math.abs(yy-aim)-.24*Math.abs(dy)-.12*Math.abs(yy-p.ty);
    if(s>best){best=s;y=yy}
   }
   let burst=gap(p.x+5,p.y,D)>4.2&&i>=7;
   plan(p,Math.min(101,p.x+9),y,1,burst?Math.min(p.max*.82,4.4+urgency*3.3):2.8+urgency*1.6);return
  }
  if(!i){plan(p,cap(bx*.2,3,15),34+(byy-34)*.12,12,2.7);return}
  let high=Math.max(0,bx-64),near=Math.abs(by[i]-byy)<26,shift=(byy-34)*.17;
  if(!fly&&wideBuild(carrier)&&(training?i===e.attacker:i===10||p.attr.head>=83&&[7,9].includes(i))){
   const side=Math.sign(byy-34),nearPost=training?(p.y-34)*side>=0:i===10;
   const x=Math.min(onside-.75,nearPost?96:97.5);
   plan(p,x,34+side*(nearPost?2.9:-5.1),31,p.max*.96);return
  }
  if(i<=4){
   let back=i===1||i===4,overlap=back&&near&&(fb>.44||p.attr.range>92&&bx>56);
   let x=back?bx-19+fb*(near?29:14):bx-31;
   if(overlap&&p.attr.range>92&&bx>65){seekSpace(p,Math.min(78,bx-6),21+shift,2,6.7);return}
   plan(p,cap(x,back?13:10,overlap?86:back?62:53),by[i]+shift,overlap?2:7,overlap?5.9:3.8);return
  }
  if(i===5||i===6){
   let x=cap(bx-(i===5?9:14),18,i===5?78:69);
   seekSpace(p,x,by[i]+shift*1.4,i===5?6:20,4.2);return
  }
  let limit=onside-1.4,run=bx>42&&byy>10&&byy<58;
  if(i===7||i===9){
   let sign=i===7?-1:1,far=sign*(byy-34)<-9,post=far&&bx>63;
   let x=Math.min(limit,post?97:bx+14+urgency*9),y=34+sign*(post?6:13+14*broad)+shift*.36;
   let priority=us?(mode===0&&i===7||mode===4&&i===9):(mode===0&&i===9||mode===2&&i===7);
   if(!post&&i===9&&us)y-=Math.min(11,high*.48);
   if(!post&&i===9&&!us&&!alt)y-=9;
   seekSpace(p,x,y,post?4:run&&priority?19:3,post||run&&priority?Math.min(p.max,5.6+urgency*4):4.8);return
  }
  if(i===8){
   if(us){
    // Arrive in a different channel from Toni. Time the burst to the ball leaving midfield.
    const wing=Math.abs(byy-34)>13,vertical=carrier.i===5||carrier.i===6,
     release=bx>35&&(vertical||wing||bx>55||mode===5),
     split=wing?(byy<34?1:-1):e.side,nearBox=bx>70,
     y=34+split*(nearBox?6.2:8.3);
    if(release&&limit>p.x-1.8){
     const target=Math.min(limit,nearBox?95:bx+(mode===5?23:19));
     seekSpace(p,target,y,target>p.x+2?19:2,Math.min(p.max,5.7+urgency*2.4));return
    }
    seekSpace(p,Math.min(limit,Math.max(37,bx+11)),30+shift,p.x>limit?6:2,5.35);return
   }
   let x=Math.min(limit,cap(bx+9-high*.28,36,87)),y=34+shift-(us?5:0);
   seekSpace(p,x,y,p.x>x+3?6:2,5.1);return
  }
  let show=us&&mode===3&&passCount===0;
  seekSpace(p,Math.min(limit,show?bx+33:bx+27,98),34+cap((byy-34)*.24,-5,5),show?6:run?19:5,run?7.4:4.9)
 }
 function decisions(){
  const bx=fly&&!fly.shot?mix(ball.x,fly.x,.55):ball.x,byy=fly&&!fly.shot?mix(ball.y,fly.y,.55):ball.y;
  let onside=offside();
  if(stationary){
   for(let p of all)plan(p,p.x,p.y,p===carrier?16:p.att?18:!p.i?12:!pen&&p.i<4?17:18,0)
  }else{
   for(let p of A)attack(p,bx,byy,onside);
   let target=cap(81-19*defence+(bx-40)*.445,48,97);
   line+=cap(target-line,-.7,1);
   let best=1e6,first=null;
   for(let p of D){
    if(!p.i||!p.tm&&p.i===8||!p.tm&&p.i===10&&bx>56)continue;
    let px=fly&&!fly.shot?mix(bx,fly.x,.45):bx,py=fly&&!fly.shot?mix(byy,fly.y,.45):byy;
    let score=hyp(p.x-px,p.y-py)+.26*Math.max(0,px-p.x)+(p.i<=4&&px<line-10?5:0)+(p===pressing?-1.35:0);
    if(score<best){first=p;best=score}
   }
   pressing=first;
   let claimed=new Set();
   for(let p of D){
    let i=p.i,near=hyp(p.x-bx,p.y-byy);
    if(!i){
     if(duel?.keeper){
      const a=time-duel.at,fooled=a<duel.reaction;
      if(duel.beaten)plan(p,103,34+(ball.y-34)*.42,11,p.max);
      else if(duel.read)plan(p,ball.x+1.1,duel.y+duel.sign*2.6,27,5.9);
      else if(fooled)plan(p,duel.x+2.1,duel.y-duel.sign*2.35,26,5.5);
      else plan(p,ball.x+.25,ball.y,27,6.35);
      continue
     }
     const close=bx>84&&Math.abs(byy-34)<15,charge=close&&!fly&&through(carrier)&&pastKeeper!==carrier&&bx<102;
     const rush=charge?cap(6.3+(p.attr.rush-80)*.12+(bx-84)*.36+keeperPlan,4,12):cap((105-bx)*.13+(close?1.9:0),1,7);
     const track=charge?cap(rush/Math.max(1,105-bx),.25,.92):.2;
     plan(p,105-rush,34+cap((byy-34)*track,charge?-9:-3,charge?9:3),charge?21:12,charge?6:3.25);continue
    }
    if(!p.tm&&i===8){plan(p,cap(bx-36,31,51),30+(byy-34)*.14,14,2.55);continue}
    if(fly?.cross&&p.key===fly.marker){
     plan(p,fly.x+.35,fly.y,33,p.max*.93);continue
    }
    if(duel&&p.key===duel.marker){
     let late=time-duel.at<duel.reaction;
     plan(p,late?duel.x+1.6:ball.x+.35,late?duel.y-duel.sign*2.4:ball.y,late?25:11,late?4.6:p.max*.88);
     continue
    }
    if(p===first&&(near<10+pressure*18||bx>67)){
     let tx=fly?fly.x:ball.x,ty=fly?fly.y:ball.y;
     plan(p,tx+(fly?.35:.7),ty,8,near>5?5.6+pressure*3.1:4.5);continue
    }
    let back=i<=4||us&&O===2&&i===8;
    let mid=i===5||i===6||i===7||i===9;
    let x=line-(back?0:mid?12:us&&O===0?22:28);
    let y=34+(by[i]-34)*(back?cap(.78-(bx-53)*.005,.52,.80):.83)+(byy-34)*(back?.29:.39);
    if(us&&O===1&&(i===8||i===10))y+=(i===8?10:-10);
    if(i===10&&!p.tm)x=Math.min(x,47);
    if(back&&bx>line-6&&bx<line+3&&Math.abs(p.y-byy)<12){
     x=Math.min(101,bx+3.6);y=mix(y,byy,.46)
    }
    let role=back?7:9,mark=null,score=back?16:11;
    for(let q of A){
     if(!q.i||claimed.has(q)||q===carrier&&first)continue;
     let d=hyp(q.x-x,q.y-y)+.23*dist(p,q)-(q.x>line-4?4:0);
     if(d<score){score=d;mark=q}
    }
    if(mark){
     claimed.add(mark);x=mix(x,mark.x+1.95,back?.62:.49);y=mix(y,mark.y,back?.76:.58);role=10
    }
    if(back&&bx>p.x+2){x=Math.min(100,bx+5);y=mix(y,34,.36);role=11}
    if(!back&&mid&&bx>line-6)x=Math.min(93,line-7);
    plan(p,x,y,role,role===11?p.max:near<15?5.1:4.15)
   }
  }
  if(fly&&fly.shot&&time-fly.at>.14){
   const keeper=D[0],fraction=cap((keeper.x-fly.sx)/Math.max(.01,fly.x-fly.sx),0,1);
   const intercept=mix(fly.sy,fly.y,fraction)+4*fraction*(1-fraction)*fly.curve;
   plan(keeper,fly.open?104.2:keeper.x,cap(intercept,26,42),13,6.4)
  }
 }
 function move(){
  for(let p of all){
   let dx=p.tx-p.x,dy=p.ty-p.y,d=hyp(dx,dy)||.001;
   let desired=Math.min(p.limit,Math.sqrt(6*d),d*1.7,p.max*(1-.16*p.work));
   let vx=dx/d*desired,vy=dy/d*desired;
   if(!stationary)for(let q of all){
    if(q===p)continue;
    let x=p.x-q.x,y=p.y-q.y,r2=x*x+y*y;
    if(r2>16)continue;
    let r=Math.sqrt(r2)||.05,margin=p.tm===q.tm?3.9:p===pressing||q===pressing?1:1.8;
    if(r<margin){let avoid=(margin-r)*1.5/r;vx+=x*avoid;vy+=y*avoid}
   }
   let norm=hyp(vx,vy)||1,scale=Math.min(1,p.max/norm);
   vx=vx*scale-p.vx;vy=vy*scale-p.vy;
   let brake=vx*p.vx+vy*p.vy<0,accel=p.role===13?7:brake?4.45:2.6+(p.max-7)*.36;
   if(fly?.cross&&p===fly.receiver)accel=Math.max(accel,3.95);
   if(p===carrier&&duel)accel=Math.max(accel,duel.keeper?6.1:4.35);
   if(p===keeper&&duel?.keeper)accel=5.7;
   let inc=Math.min(1,accel*dt/(hyp(vx,vy)||1));
   p.nx=p.vx+vx*inc;p.ny=p.vy+vy*inc;
  }
  for(let p of all){
   p.x=cap(p.x+dt*p.nx,.1,104.95);p.y=cap(p.y+dt*p.ny,.1,67.9);
   p.vx=p.nx;p.vy=p.ny;
   let speed=hyp(p.vx,p.vy);p.work=cap(p.work+dt*(speed>6.95?.19:-.09),0,1);p.phase+=dt*(4+speed*1.65)
  }
 }
 function launch(x,y,receiver,isShot,lob=false,spec=null){
  let len=hyp(x-ball.x,y-ball.y),speed=isShot?spec.speed:cap(11+len*.24,12,23);
  let ticks=Math.max(3,Math.ceil(len/(speed*dt)));
  fly={sx:ball.x,sy:ball.y,x,y,receiver,shot:isShot,lob,at:time,ticks,step:0,curve:spec?spec.arc:(R()-.5)*Math.min(4,len*.10),from:carrier.i,...spec};
  // Cache the original flight profile before any interception shortens the kick.
  // A driven long pass stays lower than a lofted pass. Short ground passes stay flat.
  if(!isShot)fly.apex=lob?Math.min(6,.13*len):len>=24?Math.min(1.7,.75+.05*(len-24)):0;
  kicks.push(fly);if(isShot)shot=true
 }
 // Evaluate finishes against a moving goalkeeper, pressure and shooting lanes.
 function finishOption(p,near){
  const a=p.attr,g=keeper,dx=105-ball.x,angle=Math.abs(ball.y-34),d=hyp(dx,angle);
  if(!p.i||(!stationary&&pastKeeper!==p&&(d>22+a.range*.13||angle>16||angle>dx*1.25+3)))return null;
  const open=pastKeeper===p&&ball.x>g.x+.4,free=through(p),distGK=dist(g,ball);
  const pressure=cap(1-near/5,0,1),rushed=!!(e.min>75&&e.margin<0);
  const short=d<13,far=d>=23,depth=105-g.x;
  // Predict closing angle and locate a gap, left or right of the keeper.
  const windowAt=side=>{
   const y=34+side*2.75,t=cap((g.x-ball.x)/Math.max(.1,dx),0,1);
   return Math.min(3.4,lane(ball,105,y))*.42+Math.abs(mix(ball.y,y,t)-g.y-g.vy*.15)*.62+R()*.8
  };
  const dir=windowAt(1)>windowAt(-1)?1:-1;
  const corridor=lane(ball,105,34+dir*2.75),room=cap(corridor/3,0,1);
  const options=[];
  const offer=(style,value,why)=>options.push({style,score:value+R()*3.8,why,d,dir,pressure,open,far});
  if(pen)offer('点球',90,'观察门将重心，选择落点');
  else if(stationary)offer('弧线任意球',90,'绕过人墙，瞄准门角');
  else if(open)offer('空门推射',90,'已越过门将，推向球门中部');
  else{
   const touch=arrival&&held<.43&&d<17;

   const quality=12+(a.finish-82)*.12+(20-d)*.49+room*3.2-1.5*pressure-angle*.18+(rushed?1:0);
   if(touch)offer('迎球抢射',quality+(a.finish-78)*.15+1,'来球到脚，争取在封堵前起脚');
   if(far){
    const power=8.6+(a.range-78)*.21-(d-24)*.62+room*4.5-pressure*5-angle*.12+(rushed?2:0);
    offer('大力远射',power,'观察到远端射门线路，选择发力');
    if(a.bend>78)offer('弧线远射',power+(a.bend-a.range)*.2-.8,'尝试用弧线绕开防守');
   }else{
    offer('低射',quality+(a.finish-85)*.06+(short?1.1:0),'压低球路，瞄准门将身侧');
    if(d>8)offer('弧线搓射',quality+(a.bend-87)*.18+angle*.1,'用弧线寻找门角');
    if(d>11)offer('大力抽射',quality+(a.range-85)*.11+pressure*1.8,'趁封堵前发力抽射');
    if(depth>4.9&&g.x-ball.x>2.1&&d>7)offer('挑射',quality+(depth-6)*.95+(a.bend-87)*.12+(drive<.18?2:0),'门将离开门线，尝试越过他');
   }
   if(time<17.1&&free&&distGK<reachAt&&g.x-p.x>3.3&&Math.abs(p.y-g.y)<7&&depth>3&&time>=runAt){
    const score=quality+(a.round-66)*.17+(a.touch-89)*.13+(drive-.62)*11+Math.min(2,depth-5)-Math.max(0,3.5-gap(p.x,p.y,defenders))*3;
    offer('假射过门将',score,'门将出击，先诱使他向一侧移动')
   }
  }
  const top=options.sort((a,b)=>b.score-a.score)[0];
  return {...top,free,depth,distGK}
 }
 function act(p,opt){
  const {style,dir,d,pressure,why,open,depth}=opt,a=p.attr;
  note(p,style,why);
  if(style==='假射过门将'){
   const side=s=>Math.min(7,gap(p.x+4,p.y+s*3.4,defenders))-.45*Math.abs(p.y+s*3.4-34)-s*(keeper.y-p.y+keeper.vy*.45)+R();
   const sign=side(1)>side(-1)?1:-1;
   const read=R()<cap(.45+(keeper.attr.read-a.touch)*.015+(8-opt.distGK)*.065,.24,.76);
   duel={keeper:true,read,at:time,who:p.key,marker:keeper.key,x:p.x,y:p.y,sign,skill:a.touch/100,beaten:0,
    reaction:cap(.55+.62*R()+.012*(a.touch-92)-.01*(keeper.attr.read-94),.35,1.35)};
   moves.push(duel);runAt=time+4;decisions();return
  }
  const chip=style==='挑射',curl=style.includes('弧线'),power=style.includes('大力'),head=style==='抢点头球';
  const skill=head?a.head:opt.far?(curl?(a.range+a.bend)/2:a.range):curl||chip?a.bend:a.finish;
  const error=pen?1.32:open?1.15+Math.abs(ball.y-34)*.22:(.65+d*.067+(100-skill)*.042+pressure*1.3+(power?.58:0)+Math.abs(ball.y-34)*.03);
  const noise=()=>R()+R()+R()-1.5;
  const aim=34+(open?0:dir*(chip?1.22:pen?2.64:2.21+R()*.57))+noise()*error;
  const speed=open?14:head?15+a.head*.04+R()*3:chip?13+R()*3:power?23+a.range*.075+R()*2:style==='低射'?19+R()*5:22+R()*4;
  const lift=chip?3.95:stationary&&!pen?2.6:head?.23:power?.95:curl?1.18:.14;
  const targetZ=Math.max(.12,(chip?1.05:curl?1.37:power?1.16:head?.68:.26)+noise()*error*(chip?.94:power?.84:curl?.69:.32));
  const arc=curl?-dir*Math.min(3.4,d*.105)*a.bend/100:(R()-.5)*.25;
  launch(105.15,aim,null,true,chip||head||curl,{style,range:d,arc,lift,targetZ,speed,originZ:head?ball.z:.15,open,depth,skill})
 }
 // Aim into a runner's path. Do not put an offside target back onside in flight.
 function pickCross(p){
  if(!wideBuild(p)||time>17.15)return null;
  const side=Math.sign(p.y-34),line=offside();
  let best=null;
  for(const q of A){
   if(q===p||!q.i||q.x>line+.05||q.x<78||Math.abs(q.y-34)>13)continue;
   if(training&&q.i!==e.attacker)continue;
   const quality=q.attr.head,far=(q.y-34)*side< -3;
   const depth=cap(q.x+Math.max(3,q.vx*1.05+1.8),88.8,98.8);
   const y=34+(far?-side:side)*cap(Math.abs(q.y-34)*.72,1.4,6.7);
   const secs=cap(hyp(depth-ball.x,y-ball.y)/15.4,1.18,2.08);
   const x=cap(q.x+Math.max(2.5,Math.min(secs*5.5,secs*(1.35+.71*Math.max(0,q.vx)))),88.8,98.5);
   if(hyp(q.x-x,q.y-y)>secs*Math.min(6.1,2.1+Math.max(0,q.vx))+.8)continue;
   const room=gap(x,y,defenders);
   const score=(quality-65)*.18+Math.min(room,5)*.58+(q.i===10?.9:0)-Math.abs(x-95)*.24-.22*Math.abs(q.y-y)+(far&&drive>.61?3.4:0);
   if(!best||score>best.score)best={q,x,y,score,secs}
  }
  return best
 }
 function deliver(p,c){
  const error=(1.05+(95-p.attr.vision)*.033+Math.max(0,3-gap(p.x,p.y,D))*.42);
  const x=cap(c.x+(R()-.5)*error,88.6,100),y=c.y+(R()-.5)*error*1.5;
  const q=c.q;
  const marker=defenders.reduce((a,b)=>dist(a,{x,y})<dist(b,{x,y})?a:b);
  const contact=1.5+q.attr.head*.005+R()*.22;
  launch(x,y,q,false,true);
  fly.cross=true;fly.contact=contact;fly.marker=marker.key;
  fly.ticks=Math.ceil(c.secs/dt);
  fly.apex=cap(1.225*c.secs*c.secs,1.75,5.6);
  decisions()
 }
 // Resolve the contest once, as the descending ball reaches head height.
 function meetCross(f){
  const q=f.receiver,d=dist(q,ball);
  const marker=defenders.reduce((a,b)=>dist(a,ball)<dist(b,ball)?a:b);
  const gapD=dist(marker,ball),contested=gapD<2.05;
  if(dist(keeper,ball)<2.05&&R()<.73){f.claim=keeper.key;stopBy(keeper,'传球被断');return}
  const reach=1.06+q.attr.head*.009;
  const odds=cap(.51+(q.attr.head-marker.attr.head)*.011+(gapD-d)*.21+(q.attr.head-82)*.004,.07,.94);
  if(contested&&(d>reach||R()>odds)){
   f.clearance=marker.key;stopBy(marker,'传球被断');return
  }
  if(d>reach){result='未能接应';return}
  prev=carrier;carrier=q;path.push(q.i);passCount++;held=0;arrival=f;fly=null;
  const choice=cap(.23+(q.attr.head-52)*.016-.055*Math.max(0,hyp(105-ball.x,ball.y-34)-13)-.10*contested,.08,.99);
  if(R()<choice){
   const dir=keeper.y>34?-1:1;
   const dGoal=hyp(105-ball.x,34-ball.y);
   const opt={style:'抢点头球',dir:R()<.73?dir:-dir,d:dGoal,pressure:contested?.7:.12,open:false,far:false,
    depth:105-keeper.x,why:contested?'抢在防守球员身前起跳，直接顶向球门':'迎向下落的传中球，起跳攻门'};
   f.header=true;act(q,opt);decisions();return
  }
  // Cushion the delivery down to the feet instead of attempting a difficult header.
  control={...ball};nextChoice=.46+R()*.35;note(q,'卸下高球','调整步点后再处理');decisions()
 }
 function decideBall(){
  const p=carrier,near=gap(p.x,p.y,D),angle=Math.abs(p.y-34);
  if(wideBuild(p)){
   const target=pickCross(p);
   if(target&&(training||target.score+R()*2.8>4.5)){
    deliver(p,target);return
   }
   if(!target&&p.x<91&&time<16.6&&near>1.52&&held<5.25){
    note(p,'边路推进','等待队友进入争顶位置');nextChoice=held+.23;return
   }
  }
  const opt=finishOption(p,near);
  if(stationary||opt?.open||opt?.style==='假射过门将'){act(p,opt);return}
  let best=-Infinity,choice=null;
  let order=us?routeBias[mode]:[[9,10],[8,10],[7,10]][mode],onside=offside();
  for(let q of A){
   if(q===p||!q.i||q.x>onside+.05)continue;
   let d=dist(p,q);
   if(d<5||d>(p.i===0?61:46))continue;
   let lead=(us&&p.i===5?direct:.5),forward=q.x-p.x;
   let seconds=d/(13+d*.18);
   let x=cap(q.x+q.vx*seconds*.74+lead*(forward>1&&q.i>=7?Math.min(3.8,seconds*2):0),2,102);
   let y=cap(q.y+q.vy*seconds*.65,2,66);
   let clear=lane(p,x,y),space=Math.min(8,gap(x,y,D));
   let lob=(d>24&&clear<2.6||p.i===0||p.x>70&&angle>14&&q.i===10);
   let s=.44*forward+.58*space+Math.min(4,clear)*.84-d*.18+R()*(4.1-p.attr.vision*.019);
   if(clear<1.7&&!lob)s-=7;if(space<2)s-=4;
   if(prev===q)s-=6;
   if(q.i===order[Math.min(passCount,order.length-1)])s+=8;
   else if(order.includes(q.i))s+=2.7;
   if(us&&p.i===5)s+=direct*forward*.21;
   if(q.i===10&&p.x>69)s+=4;
   if(q.i===10&&p.x<55&&mode!==3)s-=6;
   if(q.i===8&&us){
    if(mode===5)s+=5.5;
    if((clear>1.75||lob)&&space>2.3)s+=p.i===5?3.8:2.1;
   }
   if(x>82&&Math.abs(y-34)<11)s+=5;
   if(x>72&&x<83&&Math.abs(y-34)<15&&q.attr.range>85&&space>4)s+=(q.attr.range-80)*.26;
   if(s>best){choice={q,x,y,lob};best=s}
  }
  let carry=6.8+(p.attr.touch-65)*.144+Math.min(5,near)-urgency*2;
  if(us&&p.i===8&&near>3&&held<2.55&&!opt)carry+=3;
  if(opt){
   const draw=opt.free&&opt.distGK>reachAt-.42&&keeper.x-p.x>6&&opt.d>10.5&&drive>.09&&p.attr.round>=45&&time<16.6&&near>2;
   if(draw)carry+=2.5+(p.attr.round-45)*.12+(p.attr.round>90?5:0)+(drive-.52)*8;
   if(!draw&&held>2.1)carry-=2.4;
   if(opt.d<14&&!draw)carry-=6;
   if(opt.score>Math.max(carry,best-.8)||opt.d<7.5&&angle<6){
    act(p,opt);return
   }
   if(draw&&carry>=best)note(p,'带球逼近','前方只有门将，等待他出击');
   else if(carry>=best)note(p,'调整步点',near<4?'防守贴近，调整出脚角度':'继续向前寻找更好的射门角度')
  }
  if(!opt&&p.role===29&&near>3.4&&held<2.6&&best<19){
   note(p,'持球内切','中路有空间，调整射门角度');nextChoice=held+.3;return
  }
  if(choice&&(best>carry||near<2.8||(!opt&&held>3.7)||!p.i)){
   if(opt)note(p,'分球给队友',near<3?'对手贴身，选择传球':'队友接应的机会更好');
   launch(choice.x,choice.y,choice.q,false,choice.lob);return
  }
  nextChoice=held+(opt?.18:.4)+R()*(opt?.16:.48)
 }
 function save(){
  let state=new Float32Array(22*4+2);
  for(let p of all){let j=p.key*4;state[j]=us?p.x:105-p.x;state[j+1]=p.y;state[j+2]=hyp(p.vx,p.vy)*3.6;state[j+3]=p.role}
  state[88]=us?ball.x:105-ball.x;state[89]=ball.y;
  frames.push({state,z:ball.z||0,thought:notes.length-1,move:duel?moves.length-1:-1,who:carrier.key,flight:fly?kicks.length-1:-1,total:kicks.length,stage:path.length-1})
 }
 decisions();save();
 for(steps=1;steps<=400&&!result;steps++){
  time=steps*dt;
  if(steps%4===1)decisions();
  move();
  if(!fly){
   held+=dt;ball.z=arrival?.cross?arrival.contact*Math.max(0,1-held/.32):0;
   let p=carrier,sp=hyp(p.vx,p.vy);
   if(!stationary){
    ball.x=cap(p.x+.76+sp*.065+.15*Math.sin(p.phase),.2,104.9);
    ball.y=cap(p.y+p.vy*.135+.13*Math.cos(p.phase),.2,67.8);
    if(duel){
     const a=time-duel.at,sg=duel.sign;
     const feint=Math.sin(Math.PI*cap(a/.34,0,1)),cut=Math.sin(Math.PI*cap((a-.30)/.83,0,1));
     ball.y=cap(ball.y+sg*(.98*cut-.59*feint),.2,67.8);
     ball.x=cap(ball.x-.47*cut+.25*Math.sin(Math.PI*cap((a-1.05)/.85,0,1)),.2,104.9)
    }
    if(control&&held<.35){
     let z=held/.35;z=z*z*(3-2*z);
     ball.x=mix(control.x,ball.x,z);ball.y=mix(control.y,ball.y,z)
    }
    if(!duel&&time>=runAt&&through(p)&&held>=.25&&p.x>82&&keeper.x-p.x>3.4&&dist(keeper,ball)<reachAt)nextChoice=held;
    if(!duel&&p.x>77&&dist(keeper,ball)<1.32&&ball.x<keeper.x+1&&R()<.38)stopBy(keeper,'抢断');
    if(!result)tryMove();
    if(duel?.keeper&&!duel.beaten&&time-duel.at>.16&&steps%2===0){
     const reach=dist(keeper,ball);
     if(reach<2.04&&R()<cap((2.09-reach)*.72+.012*(keeper.attr.read-p.attr.touch),.04,.92))stopBy(keeper,'抢断')
    }
    if(!result&&held>.46&&steps%3===0){
     let hunter=duel?D.find(q=>q.i&&(q.tm||q.i!==8)&&dist(q,ball)<1.41):pressing;
     if(hunter&&dist(hunter,ball)<1.4&&R()<cap((duel?.32-.12*duel.skill:.22+.09*pressure)+(hunter.attr.defend-85)*.003-(p.attr.touch-84)*.002,.08,.48))stopBy(hunter,'抢断')
    }
    if(duel&&!result){
     let opponent=D[duel.marker%11],a=time-duel.at;
     if(!duel.beaten&&p.x>opponent.x+1.05&&p.x>duel.x+2.35&&dist(opponent,ball)>2.1&&Math.abs(p.y-duel.y)>1.25)duel.beaten=time;
     if(duel.keeper&&duel.beaten&&pastKeeper!==p){pastKeeper=p;note(p,'晃过门将','变向后仍控制着球，寻找空门')}
     if(a>2.9||duel.beaten&&time-duel.beaten>(duel.keeper?.18:.58)){
      const gk=duel.keeper;duel.until=time;retryAt=time+(us&&p.i===8?.42:.9);duel=null;nextChoice=held+(gk?0:us&&p.i===8&&p.x<79?.65:.22);decisions()
     }
    }
   }
   if(!result&&!duel&&(held>=nextChoice||!stationary&&held>.36&&gap(p.x,p.y,D)<2.55))decideBall()
  }else{
   let f=fly,r=++f.step/f.ticks;
   ball.x=mix(f.sx,f.x,r);ball.y=mix(f.sy,f.y,r)+4*r*(1-r)*f.curve;
   if(f.shot){
    ball.z=mix(f.originZ,f.targetZ,r)+4*r*(1-r)*f.lift;
    if(!pen&&r>.045&&r<.96&&ball.z<2.05){
     const q=defenders.find(p=>dist(p,ball)<.7&&R()<.27+p.attr.defend*.002);
     if(q)stopBy(q,'射门被封堵')
    }
    // Only a keeper physically in the ball's path can save it.
    if(!result&&!f.tested&&f.sx<=keeper.x+.35&&(ball.x>=keeper.x-.27||r===1)){
     f.tested=true;
     const elapsed=time-f.at,delta=Math.abs(keeper.y-ball.y);
     const lateral=.94+Math.min(1.44,Math.max(0,elapsed-.17)*2.03)+(keeper.attr.reach-90)*.032;
     const high=2.28+Math.min(.55,elapsed*.8);
     const saveChance=cap(.74+(lateral-delta)*.38+.007*(keeper.attr.reflex-93)-.018*(f.speed-22)-(pen?.49:0),.04,.95);
     if(delta<lateral+.92&&ball.z<high&&R()<saveChance)stopBy(keeper,'射门被扑')
    }
    if(!result&&r===1){
     if(Math.abs(f.y-34)>3.66||ball.z>2.44){f.high=ball.z>2.44;result='射偏'}
     else {goal=true;result='进球！'}
    }
   }else{
    ball.z=4*r*(1-r)*f.apex+(f.cross?r*f.contact:0);
    if(f.cross){
     if(r===1)meetCross(f);
     else if(r>.08&&ball.z<2.05){
      const q=defenders.find(p=>dist(p,ball)<.87&&R()<.36);
      if(q)stopBy(q,'传球被断')
     }
    }else{
     if(r>.07&&(!f.lob||r>.84)){let q=D.find(p=>dist(p,ball)<(p.i?1.03:2.15)&&R()<.42);if(q)stopBy(q,'传球被断')}
     if(!result&&r===1){
      if(dist(ball,f.receiver)>2.45)result='未能接应';
      else{
       arrival=f;control={...ball};prev=carrier;carrier=f.receiver;path.push(carrier.i);passCount++;held=0;
       nextChoice=(carrier.x>82?.42:.84)+R()*(1.7-urgency*.78);fly=null;
       if(carrier.x>87&&Math.abs(carrier.y-34)<13&&R()<.36+(carrier.attr.finish-80)*.018+(f.lob&&carrier.attr.head>90?.37:0))nextChoice=.2;
       decisions()
      }
     }
    }
   }
  }
  if(result&&fly&&fly.step<fly.ticks){
   fly.curve*=Math.pow(fly.step/fly.ticks,2);fly.x=ball.x;fly.y=ball.y;
  }
  if(steps===400&&!result)result='回合结束';
  save()
 }
 const end=time,seconds=time+(goal?1.35:defender!==null?1.18:.94);
 // Strip participant references before caching the replay.
 for(let f of kicks){f.to=f.receiver?.i;delete f.receiver}
 return {...e,goal,shot,path,frames,kicks,seconds,end,result,passCount,moves,defender,notes}
}
return {simulate,roles,getMax,dt,profile}
})();
