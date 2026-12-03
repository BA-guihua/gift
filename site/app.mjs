import {findGiftRows,readGiftQuantity} from './scan.mjs';
import {plan,planWithoutInventory} from './planner.mjs';
const $=id=>document.getElementById(id);
const element=(tag,text)=>Object.assign(document.createElement(tag),{textContent:text});
let state={targets:[],inventory:{},cap:true,wide:false,strategy:'priority',noInventory:false};
try {state={...state,...JSON.parse(localStorage.getItem('bond-planner-v1'))};} catch {}
let exportPlan, refreshInventory;
function save(){
  exportPlan=null;$('export').disabled=true;$('exportStatus').textContent='';
  try {localStorage.setItem('bond-planner-v1',JSON.stringify(state));} catch {}
  $('result').textContent='点击生成分配方案，查看当前设置的结果。';
}
function number(value,min=0,max=999999){return Math.max(min,Math.min(max,Math.floor(Number(value)||0)));}
function input(value,min,max,change){
  const field=document.createElement('input');
  Object.assign(field,{type:'number',min,max,value});
  field.onchange=()=>{field.value=number(field.value,min,max);change(+field.value);save();};
  return field;
}
function button(text,action,name=text){
  const el=element('button',text); el.type='button';el.setAttribute('aria-label',name);el.onclick=action;return el;
}
function norm(value){return value.normalize('NFKC').toLowerCase().replace(/[\s()]/g,'');}
function isPurpleGift(gift){
  return gift.rarity==='SSR'&&gift.id!==5999;
}
function giftIcon(gift,forExport=false){
  if(!gift.icon)return null;
  const img=document.createElement('img');
  img.className='gift-icon';img.alt='';
  if(forExport)img.crossOrigin='anonymous';
  else img.loading='lazy';
  img.src='https://schaledb.com/images/item/icon/'+encodeURIComponent(gift.icon)+'.webp';
  img.onerror=()=>img.remove();
  return img;
}
function avatar(student,forExport=false){
  const image=document.createElement('img');
  image.className='avatar';image.alt='';
  if(forExport)image.crossOrigin='anonymous';
  else{
    image.loading='lazy';
    image.onerror=()=>{const fallback=element('span',student.name[0]);fallback.className='avatar';fallback.setAttribute('aria-hidden','true');image.replaceWith(fallback);};
  }
  image.src='https://schaledb.com/images/student/icon/'+student.id+'.webp';
  return image;
}
async function init(){
  const [{roster,gifts,updated},levels]=await Promise.all(['data.json','levels.json'].map(async url=>{
    const r=await fetch(url);if(!r.ok) throw Error(url);return r.json();
  }));
  const students=new Map(roster.map(s=>[s.id,s]));
  const newestFirst=[...roster].reverse();
  delete state.inventory[5998];
  state.targets=state.targets.filter(t=>students.has(t.id));
  $('status').textContent=roster.length+' 名学生 · '+gifts.length+' 种礼物 · 数据更新于 '+new Date(updated).toLocaleString('zh-CN',{hour12:false});
  $('cap').checked=state.cap;$('mode').value=state.wide?'wide':'strict';
  $('cap').onchange=()=>{state.cap=$('cap').checked;save();};
  function syncSettings(){
    $('strategy').value=state.strategy;
    $('noInventory').checked=state.noInventory;
    $('noInventoryHint').hidden=!state.noInventory;
    for(const id of ['ocrPanel','giftLabel','gift','inventory'])$(id).hidden=state.noInventory;
    const rule=!state.wide?'仅使用高喜好礼物时，两种提升方式结果相同。':state.strategy==='global'
      ?'所有学生先按顺序分配高喜好礼物（金礼 60、紫礼 240），再按顺序分配较低档礼物。'
      :'每名学生先按顺序分配所有允许档位，再轮到下一名。';
    $('strategyHint').textContent=rule+' 关闭 50 级封顶后按 100 级计算。';
  }
  $('mode').onchange=()=>{state.wide=$('mode').value==='wide';syncSettings();save();};
  $('strategy').onchange=()=>{state.strategy=$('strategy').value;syncSettings();save();};
  $('noInventory').onchange=()=>{state.noInventory=$('noInventory').checked;syncSettings();save();};
  syncSettings();
  function matches(){
    const q=norm($('student').value);
    const panel=$('matches');
    panel.hidden=!document.querySelector('.student-search').contains(document.activeElement);
    if(panel.hidden)return;
    const available=newestFirst.filter(s=>norm(s.name+' '+s.search).includes(q)&&!state.targets.some(t=>t.id===s.id));
    $('matches').replaceChildren(...available.map(s=>{
      const b=button(s.name,()=>{state.targets.push({id:s.id,level:1,progress:0});$('student').value='';$('student').focus();save();renderTargets();panel.hidden=true;});
      b.prepend(avatar(s));
      b.disabled=state.targets.length>=20;
      return b;
    }));
    if(!available.length) $('matches').textContent='没有匹配的学生。';
  }
  function renderTargets(){
    $('count').textContent=state.targets.length+' / 20';
    $('targets').replaceChildren(...state.targets.map((t,i)=>{
      const name=students.get(t.id).name;
      const row=element('li','');row.className='target';
      const actions=element('div','');actions.className='actions';
      const move=direction=>{
        const j=i+direction;
        [state.targets[i],state.targets[j]]=[state.targets[j],state.targets[i]];
        save();renderTargets();
      };
      const up=button('↑',()=>move(-1),'上移 '+name);up.disabled=i===0;
      const down=button('↓',()=>move(1),'下移 '+name);down.disabled=i===state.targets.length-1;
      actions.append(up,down,button('×',()=>{state.targets.splice(i,1);save();renderTargets();},'移除 '+name));
      const rank=element('label','等级 ');
      const progress=element('label','本级经验 ');
      rank.append(input(t.level,1,100,v=>{
        t.level=v;const max=v===100?0:levels[v+1]-levels[v]-1;
        t.progress=Math.min(t.progress,max);progressField.max=max;progressField.value=t.progress;
      }));
      const progressField=input(t.progress,0,t.level===100?0:levels[t.level+1]-levels[t.level]-1,v=>t.progress=v);
      progress.append(progressField);
      const identity=element('div','');identity.className='target-identity';identity.append(avatar(students.get(t.id)),element('strong',name));
      const fields=element('div','');fields.className='target-fields';fields.append(rank,progress);
      row.append(identity,fields,actions);
      return row;
    }));
    matches();
  }
  const inventoryGifts=[...gifts].sort((a,b)=>Number(isPurpleGift(a))-Number(isPurpleGift(b)));
  function inventory(){
    $('inventory').replaceChildren(...inventoryGifts.filter(g=>norm(g.name).includes(norm($('gift').value))).map(g=>{
      const l=element('label','');
      l.className=isPurpleGift(g)?'gift-purple':'gift-gold';
      const name=element('span',g.name);name.className='gift-name';
      const icon=giftIcon(g);
      if(icon)name.prepend(icon);
      l.append(name,input(state.inventory[g.id]||0,0,999999,v=>state.inventory[g.id]=v));
      return l;
    }));
  }
  $('student').oninput=matches;$('student').onfocus=matches;$('student').onclick=matches;$('gift').oninput=inventory;
  const search=document.querySelector('.student-search');
  document.addEventListener('pointerdown',e=>{if(!search.contains(e.target))$('matches').hidden=true;},true);
  search.onfocusout=e=>{if(!search.contains(e.relatedTarget))$('matches').hidden=true;};
  search.onkeydown=e=>{
    const panel=$('matches');
    if(e.key==='Escape'){e.preventDefault();$('student').focus();panel.hidden=true;return;}
    if(panel.hidden)return;
    const options=[...panel.querySelectorAll('button:not(:disabled)')];
    const index=options.indexOf(document.activeElement);
    if(e.key==='ArrowDown'||e.key==='ArrowUp'){
      e.preventDefault();options[index<0?0:Math.max(0,Math.min(options.length-1,index+(e.key==='ArrowDown'?1:-1)))]?.focus();
    }
    if(e.key==='Enter'&&e.target===$('student')){e.preventDefault();options[0]?.click();}
  };
  renderTargets();inventory();refreshInventory=inventory;
  $('calculate').onclick=()=>{
    if(!state.targets.length){$('result').textContent='请先添加至少一名学生。';return;}
    const targets=state.targets.map(t=>({...t,student:students.get(t.id)}));
    const {noInventory,wide,strategy}=state;
    const cap=state.cap?50:100;
    const {rows,remaining,unassigned}=noInventory
      ?planWithoutInventory(targets,gifts,cap,wide,strategy)
      :plan(targets,gifts,state.inventory,levels,cap,wide,strategy);
    const total=rows.reduce((sum,r)=>sum+r.used.reduce((s,g)=>s+(g.n??1),0),0);
    const unused=noInventory?unassigned.map(gift=>({gift}))
      :inventoryGifts.filter(gift=>remaining[gift.id]>0).map(gift=>({gift,n:remaining[gift.id]}));
    const unusedTitle=noInventory?'未分配礼物':'未使用礼物';
    const emptyUnused=noInventory?'所有礼物都已分配推荐对象。':'没有剩余礼物。';
    const summary=noInventory?'推荐 '+total+' 种礼物 · '+unused.length+' 种未分配'
      :'使用 '+total+' 件 · 剩余 '+unused.reduce((sum,item)=>sum+item.n,0)+' 件';
    exportPlan={rows,summary,cap,wide,strategy,noInventory,unused,unusedTitle,emptyUnused};
    $('export').disabled=false;$('exportStatus').textContent='';
    const intro=[element('p',summary)];
    if(noInventory)intro.push(element('p','已列出每种礼物的首选学生。送礼时请留意好感上限。'));
    $('result').replaceChildren(...intro,...rows.map((r,i)=>{
      const block=element('div','');block.className='resultrow';
      const title=element('strong',(i+1)+'. '+r.student.name);
      title.prepend(avatar(r.student));
      title.append(element('span',levelText(r)));block.append(title);
      block.append(element('p',progressText(r)));
      block.append(giftList(r.used,'本次无需分配或没有符合设置的礼物。'));
      return block;
    }));
    const leftovers=element('div','');leftovers.className='resultrow unused-gifts';
    leftovers.append(element('h3',unusedTitle),giftList(unused,emptyUnused));
    $('result').append(leftovers);
    if(matchMedia('(max-width: 750px)').matches) $('results').scrollIntoView();
  };

}
init().catch(()=>{$('status').textContent='无法读取礼物数据。请通过部署地址或本地 HTTP 服务打开，再刷新页面。';});
let worker;
$('file').onchange=()=>{
  $('scan').disabled=!$('file').files[0];
  $('ocrStatus').textContent=$('scan').disabled?'':'已选中截图，点击「识别」开始。';
};
function levelText(row){
  return 'Lv. '+row.level+(row.final==null?'':' → Lv. '+row.final);
}
function progressText(row){
  if(row.xp==null)return row.used.length?'推荐 '+row.used.length+' 种礼物':'没有推荐礼物';
  return '获得 '+row.xp+' 好感 · 本级经验 '+row.progress+(row.waste?' · 封顶溢出 '+row.waste:'');
}
function giftList(items,empty){
  if(!items.length)return element('p',empty);
  const list=element('ul','');list.className='result-gifts';
  list.append(...items.map(resultGift));
  return list;
}
function giftDetail({n,exp}){
  if(exp==null)return n==null?'':'×'+n;
  return (n==null?'':'×'+n+' · ')+'+'+exp;
}
function resultGift({gift,n,exp}){
  const card=element('li','');
  card.className=isPurpleGift(gift)?'gift-purple':'gift-gold';
  const icon=giftIcon(gift);
  if(icon)card.append(icon);
  const detail=element('div','');detail.className='result-gift-detail';
  const name=gift.name.replace(/\s+/g,' ');
  detail.append(element('b',name));
  const meta=giftDetail({n,exp});
  if(meta)detail.append(element('span',meta));
  card.title=name+(exp==null?'':' · 单件 '+exp+' 好感')+(n==null?'':' · '+n+' 件');
  card.append(detail);
  return card;
}
$('export').onclick=async()=>{
  const current=exportPlan;
  if(!current)return;
  const {rows,summary,cap,wide,strategy,noInventory,unused,unusedTitle,emptyUnused}=current;
  const blocks=rows.map((row,i)=>({
    student:row.student,title:(i+1)+'. '+row.student.name+'   '+levelText(row),
    description:progressText(row),items:row.used,empty:'本次未分配礼物'
  }));
  blocks.push({title:unusedTitle,items:unused,empty:emptyUnused});
  $('export').disabled=true;
  $('exportStatus').textContent='正在生成图片…';
  try{
    const gifts=new Map(blocks.flatMap(block=>block.items.map(({gift})=>[gift.id,gift])));
    const icons=new Map(),portraits=new Map();
    const loadImage=async(image,destination,id)=>{
      if(!image)return;
      try{await image.decode();destination.set(id,image);}catch{}
    };
    const iconLoads=[...gifts.values()].map(gift=>loadImage(giftIcon(gift,true),icons,gift.id));
    const avatarLoads=rows.map(({student})=>loadImage(avatar(student,true),portraits,student.id));
    let timer;
    await Promise.race([
      Promise.all([...iconLoads,...avatarLoads]),
      new Promise(resolve=>{timer=setTimeout(resolve,3500);})
    ]);
    clearTimeout(timer);
    if(exportPlan!==current)return;

    const canvas=document.createElement('canvas');
    const width=960,pad=44,columns=3,gap=8,cardHeight=42,inset=18;
    const cardWidth=(width-2*(pad+inset)-(columns-1)*gap)/columns;
    const heights=blocks.map(block=>block.items.length
      ?96+Math.ceil(block.items.length/columns)*(cardHeight+gap)
      :114);
    canvas.width=width;canvas.height=180+heights.reduce((a,b)=>a+b+12,0);
    const ctx=canvas.getContext('2d');
    const write=(text,x,y,size,color,bold=false,maxWidth=width-x-pad)=>{
      ctx.font=(bold?'700 ':'400 ')+size+'px "Microsoft YaHei", "PingFang SC", system-ui, sans-serif';
      ctx.fillStyle=color;ctx.fillText(text,x,y,maxWidth);
    };
    const box=(x,y,w,h,r,color)=>{
      ctx.fillStyle=color;
      ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fill();
    };
    ctx.fillStyle='#eaf2fc';ctx.fillRect(0,0,width,canvas.height);
    write('蔚蓝档案 · 礼物分配方案',pad,61,38,'#182f4f',true);
    write(summary,pad,97,22,'#306fae');
    write(cap+' 级封顶 · '+(wide?(strategy==='global'?'全局提升':'优先提升'):'金礼 60，紫礼 240')+(noInventory?' · 按礼物种类推荐':''),pad,128,20,'#526d89');
    let y=151;
    blocks.forEach((block,i)=>{
      box(pad,y,width-pad*2,heights[i],13,'#fff');
      const x=pad+inset;
      if(block.student){
        const portrait=portraits.get(block.student.id);
        if(portrait){
          ctx.save();ctx.beginPath();ctx.roundRect(x,y+10,32,32,7);ctx.clip();
          ctx.drawImage(portrait,x,y+10,32,32);ctx.restore();
        }else{
          box(x,y+10,32,32,7,'#e2edf8');
          write(block.student.name[0],x+7,y+33,18,'#526d89',true);
        }
      }
      write(block.title,x+(block.student?42:0),y+33,24,'#182f4f',true);
      if(block.description)write(block.description,pad+inset,y+61,18,'#526d89');
      if(!block.items.length)write(block.empty,pad+inset,y+(block.description?91:66),16,'#526d89');
      block.items.forEach(({gift,n,exp},j)=>{
        const x=pad+inset+(j%columns)*(cardWidth+gap);
        const top=y+77+Math.floor(j/columns)*(cardHeight+gap);
        box(x,top,cardWidth,cardHeight,7,isPurpleGift(gift)?'#f0e9fa':'#fff0dc');
        const icon=icons.get(gift.id);
        if(icon)ctx.drawImage(icon,x+7,top+6,30,30);
        const offset=icon?43:10;
        const meta=giftDetail({n,exp});
        ctx.font='700 16px "Microsoft YaHei", "PingFang SC", system-ui, sans-serif';
        const metaWidth=meta?ctx.measureText(meta).width:0;
        write(gift.name.replace(/\s+/g,' '),x+offset,top+27,16,'#182f4f',true,cardWidth-offset-9-(meta?metaWidth+7:0));
        if(meta)write(meta,x+cardWidth-9-metaWidth,top+27,16,'#526d89',true,metaWidth+1);
      });
      y+=heights[i]+12;
    });
    const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));
    if(exportPlan!==current)return;
    if(!blob)throw Error('PNG unavailable');
    const link=document.createElement('a');
    const url=URL.createObjectURL(blob);
    link.href=url;link.download='礼物分配方案.png';
    document.body.append(link);link.click();link.remove();
    setTimeout(()=>URL.revokeObjectURL(url),60000);
    $('exportStatus').textContent='已生成 PNG 下载。';
  }catch{
    if(exportPlan===current)$('exportStatus').textContent='无法导出图片。';
  }finally{
    if(exportPlan===current)$('export').disabled=false;
  }
};

async function getWorker(){
    if(!window.Tesseract) await new Promise((resolve,reject)=>{
      const script=document.createElement('script');script.src='https://cdn.jsdelivr.net/npm/tesseract.js@6.0.1/dist/tesseract.min.js';
      script.onload=resolve;script.onerror=reject;document.head.append(script);
    });
    worker ||= await window.Tesseract.createWorker('eng');
    await worker.setParameters({tessedit_char_whitelist:'xX0123456789',tessedit_pageseg_mode:'7'});
    return worker;
}

$('scan').onclick=async()=>{
  const file=$('file');
  const screenshot=file.files[0];
  if(!screenshot||!refreshInventory)return;
  const scan=$('scan');
  scan.disabled=true;file.disabled=true;
  $('ocrStatus').textContent='正在查找截图中的礼物格…';
  let source;
  try{
    source=await createImageBitmap(screenshot);
    const frame=document.createElement('canvas');
    frame.width=source.width;frame.height=source.height;
    const frameCtx=frame.getContext('2d',{willReadFrequently:true});
    frameCtx.drawImage(source,0,0);
    const response=await fetch('gift-templates.json');
    if(!response.ok)throw Error('Templates unavailable');
    const templates=Object.entries(await response.json()).map(([id,data])=>[id,Uint8Array.from(atob(data),c=>c.charCodeAt(0))]);
    const pixels=frameCtx.getImageData(0,0,frame.width,frame.height);
    const rows=findGiftRows(pixels.data,pixels.width,pixels.height,templates);
    const cells=rows.flatMap(row=>row.cells.map(cell=>({...cell,y:row.y})));
    if(!cells.length){$('ocrStatus').textContent='没有找到匹配的完整礼物格。请使用完整截图，或保留右侧五列礼物。';return;}
    const engine=await getWorker();

    const pending=new Map();
    const conflicts=new Set();
    const crop=document.createElement('canvas');
    const ctx=crop.getContext('2d');
    for(const [index,cell] of cells.entries()){
      const {id}=cell;
      $('ocrStatus').textContent='正在读取数量（'+(index+1)+' / '+cells.length+'）…';
      const count=await readGiftQuantity(pixels,cell,async(data,width,height)=>{
        crop.width=width;crop.height=height;
        ctx.putImageData(new ImageData(data,width,height),0,0);
        return (await engine.recognize(crop)).data;
      });
      if(count===null)continue;
      if(pending.has(id)&&pending.get(id)!==count)conflicts.add(id);
      pending.set(id,count);
    }
    for(const id of conflicts)pending.delete(id);
    if(!pending.size){
      $('ocrStatus').textContent='找到了礼物格，但没有读到可用的数量。请换一张清晰截图。';
      return;
    }
    if(state.noInventory)return;
    for(const [id,count] of pending)state.inventory[id]=count;
    save();refreshInventory();
    $('ocrStatus').textContent='已更新 '+pending.size+' 种礼物。'+(cells.length>pending.size?' 有 '+(cells.length-pending.size)+' 格未写入。':'');
  }catch{$('ocrStatus').textContent='整图识别失败。请确认网络可加载识别引擎，再重试。';}
  finally{source?.close();scan.disabled=false;file.disabled=false;}
};



