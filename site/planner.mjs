export function giftExp(student,gift) {
  if(gift.id===5999)return 60;
  return gift.base*(1+Math.min(3,gift.tags.filter(tag=>student.tags.includes(tag)).length));
}

export function eligible(gift,exp,wide) {
  if(gift.id===5999)return exp===60;
  return gift.rarity==='SSR'
    ? exp>=(wide?180:240)
    : exp>=(wide?40:60);
}

function passes(wide,strategy){
  if(!wide)return ['high'];
  return strategy==='global'?['high','low']:['all'];
}

function matchesPass({gift,exp},pass){
  const high=eligible(gift,exp,false);
  if(pass==='high')return high;
  return eligible(gift,exp,true)&&(pass==='all'||!high);
}

export function planWithoutInventory(targets,gifts,cap,wide,strategy){
  const unassigned=new Set(gifts.map(gift=>gift.id));
  const rows=targets.map(({student,level})=>({student,level,used:[]}));
  for(const pass of passes(wide,strategy)){
    for(const row of rows){
      if(row.level>=cap)continue;
      const choices=gifts.map(gift=>({gift,exp:giftExp(row.student,gift)}))
        .filter(choice=>unassigned.has(choice.gift.id)&&matchesPass(choice,pass))
        .sort((a,b)=>b.exp-a.exp);
      for(const choice of choices){
        unassigned.delete(choice.gift.id);
        row.used.push(choice);
      }
    }
  }
  return {rows,unassigned:gifts.filter(gift=>unassigned.has(gift.id))};
}

function chooseGifts(choices,remaining,need){
  const limit=Math.ceil(need/20)+11;
  const states=Array(limit+1).fill(null);
  states[0]={cost:0};
  for(const {gift,exp,competition} of choices){
    const step=exp/20;
    let count=Math.min(remaining[gift.id],Math.floor(limit/step));
    for(let group=1;count>0;group*=2){
      const n=Math.min(group,count);
      count-=n;
      for(let total=limit;total>=step*n;total--){
        const prev=states[total-step*n];
        if(!prev)continue;
        const cost=prev.cost+n*(1+competition*10000);
        if(!states[total]||cost<states[total].cost)states[total]={cost,prev,gift,n,exp};
      }
    }
  }
  let best=states.findIndex((state,i)=>state&&i*20>=need);
  if(best<0)best=states.findLastIndex(Boolean);
  const used=new Map();
  for(let entry=states[best];entry.prev;entry=entry.prev){
    const {gift,n,exp}=entry;
    remaining[gift.id]-=n;
    used.set(gift.id,{gift,exp,n:n+(used.get(gift.id)?.n||0)});
  }
  return {earned:best*20,used:[...used.values()]};
}

export function plan(targets,gifts,inventory,levels,cap,wide,strategy='priority'){
  const remaining={...inventory};
  const capExp=levels[cap];
  const rows=targets.map(({student,level,progress})=>{
    const start=levels[level]+progress;
    return {student,level,start,end:start,waste:0,used:[]};
  });
  for(const pass of passes(wide,strategy)){
    for(const [index,row] of rows.entries()){
      const need=capExp-row.end;
      if(need<=0)continue;
      const choices=gifts.map(gift=>({gift,exp:giftExp(row.student,gift)}))
        .filter(choice=>remaining[choice.gift.id]>0&&matchesPass(choice,pass))
        .map(choice=>({...choice,competition:rows.slice(index+1).filter(
          later=>later.end<capExp&&eligible(choice.gift,giftExp(later.student,choice.gift),wide)
        ).length}))
        .sort((a,b)=>a.competition-b.competition||b.exp-a.exp);
      if(!choices.length)continue;
      const {earned,used}=chooseGifts(choices,remaining,need);
      row.end+=Math.min(need,earned);
      row.waste+=Math.max(0,earned-need);
      row.used.push(...used);
    }
  }
  return {rows:rows.map(({start,end,...row})=>{
    const final=levels.findLastIndex((xp,i)=>i>0&&xp<=end);
    return {...row,final,progress:end-levels[final],xp:end-start};
  }),remaining};
}


