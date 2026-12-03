export function findGiftRows(pixels,width,height,templates){
  const layouts=[
    {scale:width/1920,origin:1056*width/1920,top:height*.233,bottom:height*.827},
    {scale:width/773,origin:43*width/773,top:0,bottom:height}
  ];
  return layouts.map(layout=>matchRows(pixels,width,templates,layout))
    .sort((a,b)=>quality(b)-quality(a))[0];
}
function quality(rows){
  return rows.reduce((sum,row)=>sum+row.cells.reduce((total,cell)=>total+28-cell.distance,0),0);
}
function matchRows(pixels,width,templates,{scale,origin,top,bottom}){
  const sample=new Uint8Array(576);
  const candidates=[];
  const sampleOffsets=Array.from({length:192},(_,j)=>[
    ((j%16)+0.5)*6,(9+(Math.floor(j/16)+0.5)*7)*scale]);
  for(let y=Math.round(top);y<=bottom-121*scale;y+=Math.max(1,Math.round(scale*2))){
    const cells=[];
    let score=0;
    for(let col=0;col<5;col++){
      for(let j=0;j<192;j++){
        const [dx,dy]=sampleOffsets[j];
        const at=(Math.floor(y+dy)*width+Math.floor(origin+(col*147+dx)*scale))*4;
        sample[j*3]=pixels[at];sample[j*3+1]=pixels[at+1];sample[j*3+2]=pixels[at+2];
      }
      let best=Infinity,id;
      for(const [key,ref] of templates){
        let error=0;
        for(let k=0;k<576;k++){
          error+=Math.abs(sample[k]-ref[k]);
          if(error>=best)break;
        }
        if(error<best){best=error;id=Number(key);}
      }
      const distance=best/576;
      score+=Math.min(distance,45);
      if(distance<=28)cells.push({id,distance,scale,x:origin+(27+col*147)*scale});
    }
    if(cells.length>=2)candidates.push({y,score,cells});
  }
  const chosen=[];
  for(const row of candidates.sort((a,b)=>a.score-b.score)){
    if(!chosen.some(other=>Math.abs(row.y-other.y)<105*scale))chosen.push(row);
  }
  return chosen.sort((a,b)=>a.y-b.y);
}


export async function readGiftQuantity(frame,cell,recognize){
  const results=new Map();
  for(const method of [0,1,2]){
    const width=method===0?70:64,height=25;
    const left=cell.x+(78-width)*cell.scale;
    const top=cell.y+94*cell.scale;
    const pixels=new Uint8ClampedArray((width*4+40)*(height*4+40)*4).fill(255);
    const outputWidth=width*4+40,outputHeight=height*4+40;
    for(let y=0;y<height*4;y++)for(let x=0;x<width*4;x++){
      const source=(Math.floor(top+(y>>2)*cell.scale)*frame.width+Math.floor(left+(x>>2)*cell.scale))*4;
      const target=((y+20)*outputWidth+x+20)*4;
      const r=frame.data[source],g=frame.data[source+1],b=frame.data[source+2];
      if(method===0){pixels[target]=r;pixels[target+1]=g;pixels[target+2]=b;continue;}
      const dark=method===1?Math.max(r,g,b)<145:r<120&&g<138&&b<155;
      if(dark)pixels.fill(0,target,target+3);
    }
    const {text,confidence}=await recognize(pixels,outputWidth,outputHeight);
    const match=text.trim().match(/^([xX×]\s*)?(\d{1,6})$/);
    if(!match)continue;
    const count=Number(match[2]);
    const prior=results.get(count)||{votes:0,prefix:false,confidence:0};
    prior.votes++;prior.prefix ||= Boolean(match[1]);prior.confidence=Math.max(prior.confidence,confidence);
    results.set(count,prior);
    if(prior.votes>=2&&prior.prefix)return count;
  }
  const strong=[...results].filter(([,result])=>result.prefix&&result.confidence>=85);
  return strong.length===1&&results.size===1?strong[0][0]:null;
}

