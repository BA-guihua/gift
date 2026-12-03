import {readFile,writeFile} from 'node:fs/promises';
const local = process.argv[2];
const paths=['cn/students','cn/items','config'];
const [students,items,config]=await Promise.all(paths.map(async path=>{
  if(local) return JSON.parse(await readFile(local+'/'+path.split('/').pop()+'.min.json'));
  const r=await fetch('https://schaledb.com/data/'+path+'.min.json',{signal:AbortSignal.timeout(30000)});
  if(!r.ok) throw Error(path+' '+r.status);
  return r.json();
}));
const common=config.CommonFavorItemTags;
if(!Array.isArray(common)) throw Error('Invalid common tags');
const roster=Object.values(students).filter(s=>s.IsReleased?.some(Boolean)&&![10099,10143].includes(s.Id)).sort((a,b)=>a.DefaultOrder-b.DefaultOrder||a.Id-b.Id).map(s=>({
 id:s.Id,name:s.Name,search:[s.FamilyName,s.PathName,...(s.SearchTags||[]),s.Id===10144?'瞬泳装 瞬（泳装）':''].join(' '),
 tags:[...s.FavorItemTags,...s.FavorItemUniqueTags,...common]
}));
const gifts=Object.values(items).filter(g=>g.Id!==5998&&g.Category==='Favor'&&g.IsReleased?.some(Boolean)&&g.ExpValue>0).map(g=>({
 id:g.Id,name:g.Name,base:g.ExpValue,rarity:g.Rarity,icon:g.Icon,tags:g.Tags
}));
if(roster.length<200||gifts.length<30||!roster.some(s=>s.id===10144)) throw Error('Incomplete data');
await writeFile(new URL('../site/data.json',import.meta.url),JSON.stringify({updated:new Date().toISOString(),roster,gifts}));

