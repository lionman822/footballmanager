// Only recorded possessions are scored. This module never calls the batch model or RNG.
const postMatch=(()=>{
 const home='星巴梦之队',away='皇家马德里',teams=[home,away];
 const labels={goals:'进球',assists:'助攻',shots:'射门',headers:'头球攻门',headOn:'头球射正',headGoals:'头球进球',clears:'头球解围',target:'射正',long:'远射',close:'近距离未进',passes:'传球',ok:'成功传球',key:'关键传球',dribbles:'过人尝试',beat:'过人成功',rounds:'过门将尝试',rounded:'过门将成功',tackles:'抢断',cuts:'拦截',blocks:'封堵',saves:'扑救',lost:'被抢断',beaten:'被过',runs:'前插回合',marks:'盯防回合',press:'压迫回合',touch:'持球回合',conceded:'门将失球'};
 const zeros=()=>Object.fromEntries(Object.keys(labels).map(k=>[k,0]));
 const roles=['门将','边卫','中卫','中卫','边卫','中场','中场','边锋','前腰','边锋','中锋'];
 const rate=(ok,total)=>total?Math.round(ok*100/total)+'%':'—';
 const defence=p=>p.tackles+p.cuts+p.blocks;
 function collect(list,roster,numbers,alternate){
  const players=roster.map((name,id)=>({id,name,no:numbers[id],team:Math.floor(id/11),
   role:id===8?'九号半':id===20&&!alternate?'前腰':id===19?'中场':roles[id%11],...zeros(),moments:[]}));
  const sides=teams.map(name=>({name,...zeros(),attacks:0}));
  const scoring=[];
  list.forEach((e,k)=>{
   const team=e.own?0:1,offset=11*team,at=i=>players[offset+i],last=at(e.path.at(-1)),keeper=players[11-offset];
   const moment=(p,w,text)=>p.moments.push({k,min:e.min,w,text});
   sides[team].attacks++;
   for(const id of new Set(e.path))at(id).touch++;
   // Count each role only once in each sequence, ignoring momentary assignments.
   const positions=new Uint16Array(66);
   for(const f of e.frames)for(let id=0;id<22;id++){
    const r=f.state[id*4+3];
    if(r===19||r===4)positions[id]++;
    if(r===10)positions[id+22]++;
    if(r===8)positions[id+44]++
   }
   for(let id=0;id<22;id++){
    const p=players[id];
    for(const [c,key,title] of [[0,'runs','前插接应'],[22,'marks','贴身盯防'],[44,'press','压迫持球人']]){
     if(positions[id+c]>=10){
      p[key]++;if(!p.moments.length)moment(p,.2,title)
     }
    }
   }
   let supplier=null;
   for(const [j,f] of e.kicks.entries()){
    if(f.shot)continue;
    const p=at(f.from);p.passes++;
    if(j+1<e.path.length&&e.path[j+1]===f.to){
     p.ok++;supplier=p;
     moment(p,1,'传给'+at(f.to).name)
    }else moment(p,1.1,e.result==='传球被断'?'传球被拦截':'传球未完成')
   }
   for(const m of e.moves){
    const p=players[m.who],q=players[m.marker];
    p.dribbles++;if(m.keeper)p.rounds++;
    if(m.beaten){
     p.beat++;q.beaten++;if(m.keeper)p.rounded++;
     moment(p,m.keeper?7:3,(m.keeper?'晃过':'突破')+q.name);
     moment(q,1.5,'被'+p.name+'突破')
    }else moment(p,1.2,'尝试突破'+q.name)
   }
   const d=players[e.defender];
   if(d){
    const key={'抢断':'tackles','传球被断':'cuts','射门被封堵':'blocks','射门被扑':'saves'}[e.result];
    if(key){
     d[key]++;
     if(key==='tackles'){last.lost++;moment(last,2,'被'+d.name+'抢断')}
     const what={tackles:'抢断'+last.name,cuts:'拦下'+last.name+'的传球',blocks:'封堵'+last.name+'的射门',saves:'扑出'+last.name+'的'+(e.kicks.at(-1)?.style||'射门')};
     if(e.kicks.at(-1)?.clearance===d.id){d.clears++;what.cuts='头球解围，破坏'+last.name+'的传中'}
     if(e.kicks.at(-1)?.claim===d.id)what.cuts='出击摘下'+last.name+'的传中';
     moment(d,key==='saves'?5:key==='blocks'?4.5:3.5,what[key])
    }
   }
   if(e.shot){
    const f=e.kicks.at(-1),on=e.goal||e.result==='射门被扑';
    last.shots++;last.target+=+on;
    if(f.style==='抢点头球'){last.headers++;last.headOn+=+on;last.headGoals+=+e.goal}
    if(!(e.own&&e.j>=6)&&f.range>=23)last.long++;
    if(f.range<13&&!e.goal)last.close++;
    if(supplier&&supplier!==last){
     supplier.key++;supplier.assists+=+e.goal;
     moment(supplier,e.goal?9:4,(e.goal?'助攻':'传球给')+last.name+(e.goal?'破门':'完成射门'))
    }
    const finish=f.range.toFixed(1)+' 米'+f.style;
    moment(last,e.goal?10:on?4.2:2.4,finish+(e.goal?'破门':on?'被扑出':e.result==='射偏'?(f.high?'高出':'偏出'):'被封堵'));
    if(e.goal){
     last.goals++;keeper.conceded++;
     moment(keeper,2.2,'未能挡住'+last.name+'的'+f.style);
     scoring.push({k,min:e.min,team,scorer:last.name,assist:supplier?.name,finish,score:e.a+' – '+e.b})
    }
   }
  });
  for(const p of players)for(const key of Object.keys(labels))sides[p.team][key]+=p[key];
  for(const p of players){
   p.moments.sort((a,b)=>b.w-a.w||a.k-b.k);
   p.rating=score(p);p.review=review(p);
  }
  const order=[...players].sort((a,b)=>b.rating-a.rating||b.goals-a.goals||b.assists-a.assists||b.saves-a.saves||defence(b)-defence(a)||a.id-b.id);
  return {players,sides,scoring,order,best:order[0],n:list.length}
 }
 function score(p){
  const gk=p.id%11===0,back=p.id%11<=4&&!gk,mid=[5,6,19,20].includes(p.id);
  let x=6.0+1.18*p.goals+.76*p.assists;
  x+=Math.min(.96,(p.key-p.assists)*(mid?.23:.18));
  x+=Math.min(.64,(p.target-p.goals)*.105)-.075*(p.shots-p.target)-.13*p.close;
  x+=Math.min(.75,p.beat*.12+p.rounded*.16)-.10*p.lost;
  x+=Math.min(.56,p.ok*(mid?.045:.029))-.055*(p.passes-p.ok);
  x+=Math.min(2.35,(p.tackles+p.cuts)*(back?.265:.205)+p.blocks*.37);
  x-=Math.min(1.15,p.beaten*(gk?.25:back?.17:.105));
  if(gk){
   x+=Math.min(3.1,p.saves*.355)-.42*p.conceded;
   if(!p.conceded&&p.saves)x+=.42
  }else{
   if(p.id!==8)x+=Math.min(.35,(p.marks+p.press)*.022);
   x+=Math.min(.28,p.runs*.026)
  }
  return Math.max(1,Math.min(10,Math.round(x*10)/10))
 }
 function verdict(p){
  const stop=defence(p),i=p.id%11,wide=i===1||i===4;
  if(!i){
   if(!p.conceded&&p.saves>=4)return '多次化解险情，是保住零封的关键。';
   if(p.conceded>=2&&p.conceded>p.saves)return '面对射正时失球偏多，值得回看封角时机。';
   if(p.saves>=4)return '承受了持续的射门压力，多次阻止对手得分。';
   if(p.beaten)return '出击时机值得复盘。';
   if(p.saves&&!p.conceded)return '处理射正稳妥。';
   return ''
  }
  if(p.goals&&p.assists)return '既能完成最后一击，也为队友送出得分机会。';
  if(p.goals>1)return '是本场最具威胁的终结点之一。';
  if(p.goals&&p.rounded)return '单刀处理冷静，突破门将是本场亮点。';
  if(p.goals)return p.shots===1?'唯一一次射门就改写了比分。':'把射门机会转化成了进球。';
  if(p.assists)return '最后一传直接改变了比分。';
  if(i<5){
   if(stop>=5&&p.beaten<=1)return p.cuts>p.tackles?'对传球路线的预判是防线亮点。':'正面拦抢稳健，多次终止对方进攻。';
   if(p.beaten>=2&&stop)return '有断球贡献，但单防时给了对手突破空间。';
   if(stop>=2)return wide?'在边路多次夺回球权。':'有效保护了防线。';
   if(p.beaten)return '防守时曾被突破，需注意与中卫的间距。';
   if(p.marks)return wide?(i===1?'这一侧以跟防为主，直接对抗样本有限。':'主要通过盯人保护侧翼，断球机会有限。'):'以盯防为主，直接对抗样本有限。'
  }
  if(p.id===8&&p.beat>2&&!p.goals)return p.shots?'突破制造了威胁，但未能攻破球门。':'个人突破有效，尚未转化成自己的射门。';
  if(p.shots>=3&&!p.goals)return p.target*2>=p.shots?'多次考验门将，仍未找到破门办法。':'起脚次数多，射正率有待提高。';
  if(stop>=3)return p.cuts>=p.tackles?'读懂了对手的出球路线，拦截贡献突出。':'积极抢回球权，打断对方推进。';
  if(p.key>=2)return i===10?'支点作用体现在为队友做球。':'最后一传多次给队友带来射门机会。';
  if(p.beat>=2)return '持球突破是主要威胁。';
  if(p.passes>=4&&p.ok/p.passes<.6)return '传球失误较多，出球时需留意接应空间。';
  if(p.key)return '传球为队友创造了起脚机会。';
  if(p.passes>=4&&p.ok/p.passes>=.8)return '传接稳定，有助于保持进攻连续性。';
  if(p.shots)return p.target?'射门考验了对方门将。':'未能迫使门将作出扑救。';
  if(p.runs>0&&!p.touch)return '有前插意图，和传球队员的衔接仍可改善。';
  if(p.lost)return '持球时曾被抢断，需更早观察接应点。';
  if(stop)return '贡献了直接的防守行动。';
  if(p.touch)return '主要参与球权衔接，直接威胁有限。';
  return ''
 }
 function review(p){
  const notes=[],miss=p.passes-p.ok,stop=defence(p),m=p.moments[0];
  if(p.id%11===0){
   const faced=p.saves+p.conceded;
   if(faced)notes.push('面对'+faced+'次射正，扑出'+p.saves+'次，'+(p.conceded?'丢了'+p.conceded+'球':'守住了球门'));
   else notes.push('对手没有射正，扑救能力未受考验');
   if(stop)notes.push('另有'+[p.tackles&&p.tackles+'次抢断',p.cuts&&p.cuts+'次拦截'+(p.clears?'（含'+p.clears+'次头球解围）':''),p.blocks&&p.blocks+'次封堵'].filter(Boolean).join('、'));
   if(p.beaten)notes.push('出击时被过'+p.beaten+'次');
   if(p.passes)notes.push('出球'+p.passes+'次，成功'+p.ok+'次')
  }else{
   if(p.goals)notes.push(p.shots+'次射门打进'+p.goals+'球');
   if(p.headers)notes.push('头球攻门'+p.headers+'次，'+p.headOn+'次射正'+(p.headGoals?'，打进'+p.headGoals+'球':''));
   if(p.assists)notes.push('送出'+p.assists+'次助攻');
   if(p.rounds)notes.push('面对门将尝试突破'+p.rounds+'次，'+(p.rounded?'成功'+p.rounded+'次':'未能绕过门将'));
   if(p.shots&&!p.goals)notes.push(p.shots+'次射门'+p.target+'次射正'+(p.close?'，其中有'+p.close+'次近距离机会未能转化':p.long?'，有'+p.long+'次远射':'，未能破门'));
   if(stop)notes.push([p.tackles&&p.tackles+'次抢断',p.cuts&&p.cuts+'次拦截'+(p.clears?'（含'+p.clears+'次头球解围）':''),p.blocks&&p.blocks+'次封堵'].filter(Boolean).join('、'));
   if(p.key>p.assists)notes.push((p.assists?'另有':'有')+(p.key-p.assists)+'次传球形成射门');
   if(p.dribbles>p.rounds)notes.push('面对外场球员尝试突破'+(p.dribbles-p.rounds)+'次，成功'+(p.beat-p.rounded)+'次');
   if(p.passes&&(notes.length<2||miss>=3))notes.push(p.passes+'次传球完成'+p.ok+'次'+(miss>p.ok?'，出球成功率偏低':''));
   if(p.beaten&&notes.length<4)notes.push('一对一被过'+p.beaten+'次');
   if(!p.goals&&!p.shots&&p.id%11>=7)notes.push(p.touch?'参与了'+p.touch+'个持球回合，未形成个人射门':'本场片段中没有获得球权');
   if(notes.length<2&&p.runs)notes.push(p.runs+'个回合前插或包抄'+(p.touch===0?'，没有接到传球':''));
   if(notes.length<2&&p.marks)notes.push('在'+p.marks+'个回合贴身盯防'+(!stop?'，未直接断球或封堵':''));
   if(notes.length<2&&p.press)notes.push('在'+p.press+'个回合上前压迫持球人');
   if(!notes.length)notes.push('记录中缺少直接攻防事件，可供评价的样本有限')
  }
  if(notes.length<2&&m&&m.w>=1)notes.push('第'+m.min+'分钟'+m.text);
  return verdict(p)+notes.join('。').replace(/^另有/,'有')+'。'
 }
 function comparison(r){
  const pair=(a,b)=>a+' / '+b;
  return [
   ['关键进攻',p=>p.attacks],['射门',p=>p.shots],['射正',p=>p.target],['头球攻门',p=>p.headers],['头球射正',p=>p.headOn],['头球进球',p=>p.headGoals],['运动战远射',p=>p.long],
   ['射门转化率',p=>p.shots?p.goals/p.shots:0,p=>rate(p.goals,p.shots)],
   ['传球成功 / 尝试',p=>p.ok,p=>pair(p.ok,p.passes)],['传球成功率',p=>p.passes?p.ok/p.passes:0,p=>rate(p.ok,p.passes)],
   ['关键传球',p=>p.key],['过人成功 / 尝试',p=>p.beat,p=>pair(p.beat,p.dribbles)],
   ['过门将成功 / 尝试',p=>p.rounded,p=>pair(p.rounded,p.rounds)],
   ['抢断',p=>p.tackles],['拦截',p=>p.cuts],['头球解围',p=>p.clears],['封堵射门',p=>p.blocks],['门将扑救',p=>p.saves]
  ].map(([title,get,show=get])=>({title,vals:r.sides.map(get),display:r.sides.map(show)}))
 }
 const pick=(p)=>p.rating.toFixed(1);
 function csv(r){
  const rows=[['模拟赛后报告',...teams],['终场进球',...r.sides.map(s=>s.goals)],...comparison(r).map(m=>[m.title,...m.display]),[],
   ['球队','球员','球衣号码','位置','评分',...Object.values(labels),'评语','代表回合','比赛分钟','事件']];
  for(const p of r.players){
   const m=p.moments[0];
   rows.push([teams[p.team],p.name,p.no,p.role,pick(p),...Object.keys(labels).map(k=>p[k]),p.review,m?m.k+1:'',m?.min??'',m?.text??''])
  }
  rows.push([],['比赛分钟','球队','进球球员','助攻球员','射门','比分']);
  for(const item of r.scoring)rows.push([item.min,teams[item.team],item.scorer,item.assist||'',item.finish,item.score]);
  rows.push([],['仅统计本场 '+r.n+' 次关键进攻。评分为模拟规则计算。近距离指距球门中心不足 13 米，远射指运动战至少 23 米。']);
  return '\ufeff'+rows.map(row=>row.map(x=>'"'+String(x).replaceAll('"','""')+'"').join(',')).join('\r\n')
 }
 function render(r){
  const best=r.best, [a,b]=r.sides;
  const bars=comparison(r).map(({title,vals:[x,y],display:[l,h]})=>{
   const mx=Math.max(x,y)||1;
   return '<div class="metric"><strong>'+l+'</strong><i><u style="width:'+100*x/mx+'%"></u></i><span>'+title+'</span><i><u style="width:'+100*y/mx+'%"></u></i><strong>'+h+'</strong></div>'
  }).join('');
  const jump=(k,txt)=>'<button type="button" class="matchClip" data-clip="'+k+'">'+txt+'</button>';
  const moments=r.scoring.length?r.scoring.map(e=>jump(e.k,'<time>'+e.min+'′</time><span>'+e.scorer+' · '+e.finish+(e.assist?'　'+e.assist+'助攻':'')+'</span><b>'+e.score+'</b>')).join(''):
    r.order.filter(p=>p.moments[0]?.w>=2).filter((p,i,arr)=>arr.findIndex(x=>x.moments[0].k===p.moments[0].k)===i).slice(0,4).sort((p,q)=>p.moments[0].k-q.moments[0].k).map(p=>{
     const m=p.moments[0];return jump(m.k,'<time>'+m.min+'′</time><span>'+p.name+' · '+m.text+'</span>')
    }).join('');
  const cards=[0,1].map(side=>{
   const list=r.players.filter(p=>p.team===side);
   return '<div class="squadReport"><div class="row"><h3>'+teams[side]+'</h3><small>平均 '+(list.reduce((x,p)=>x+p.rating,0)/11).toFixed(1)+' 分</small></div>'+
    list.map(p=>{
     const m=p.moments[0];
     return '<article data-player="'+p.id+'" class="'+(p===best?'starRow':'')+'"><div class="playerLine"><span class="jersey">'+p.no+'</span><h4>'+p.name+'</h4><small>'+p.role+'</small>'+(p===best?'<b>全场最佳</b>':'')+'<strong class="grade '+(p.rating>=8?'great':p.rating<6?'low':'')+'">'+pick(p)+'</strong></div>'+
      '<p>'+p.review+'</p>'+(m?jump(m.k,'<time>'+m.min+'′</time><span>'+m.text+'</span>'):'')+'</article>'
    }).join('')+'</div>'
  }).join('');
  return '<div class="row"><h2>赛后报告</h2><div class="reportActions"><button data-report="download">导出 CSV</button><button data-report="field">返回球场</button></div></div>'+
   '<div class="finalScore"><div>'+home+'</div><div><small>终场</small><strong>'+a.goals+' – '+b.goals+'</strong></div><div>'+away+'</div></div>'+
   '<div class="recapGrid"><div><div class="row"><h3>比赛数据</h3><small>'+r.n+' 次关键进攻</small></div>'+bars+'</div>'+
   '<div><div class="motm"><em>PLAYER OF THE MATCH</em><div class="row"><h3>'+best.name+'</h3><strong>'+pick(best)+'</strong></div><small>'+teams[best.team]+' · '+best.no+' 号 · '+best.role+'</small><p>'+best.review+'</p></div>'+
   '<div class="row"><h3>'+(r.scoring.length?'进球记录':'关键回合')+'</h3><small>点击回看</small></div><div class="highlights">'+(moments||'本场没有射门或直接防守事件。')+'</div></div></div>'+
   '<hr><div class="row"><h2>球员评分与评语</h2><small>双方首发 22 人 · 10 分制</small></div>'+
   '<details class="method"><summary>统计范围和评分方法</summary><p>数据来自本场 60 次关键进攻，不外推整场控球率或跑动距离。头球攻门计入总射门，头球解围计入拦截。射正按进球与门将扑救合计，封堵单列。射门前最后一次成功传球计为关键传球，进球时计为助攻。过门将计入过人。近距离为不足 13 米，远射为运动战至少 23 米。盯防、压迫和前插按每回合累计至少 0.5 秒统计。</p><p>基础分 6.0，进球加 1.18，助攻加 0.76。另按位置计入射正、传球、过人、拦截、封堵与扑救。射失近距离机会、传球未成、丢失球权、被突破与门将失球会减分。巴乔免回防。缺少直接事件时主要依据无球活动，评分仅用于模拟复盘。同分依次比较进球、助攻、扑救和防守成功数。</p></details>'+
   '<div class="teamsGrid">'+cards+'</div><div class="reportActions"><button data-report="top">报告顶部</button><button data-report="field">返回球场</button></div>'
 }
 return {collect,render,csv}
})();
