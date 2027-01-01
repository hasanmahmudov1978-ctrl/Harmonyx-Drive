'use strict';
function segment(p,a,b){
 const k=111195, m=k*Math.cos(p[0]*Math.PI/180), x=(a[1]-p[1])*m,y=(a[0]-p[0])*k,
 dx=(b[1]-a[1])*m,dy=(b[0]-a[0])*k,len=Math.hypot(dx,dy),
 t=Math.max(0,Math.min(1,-(x*dx+y*dy)/(len*len||1)));
 return {d:Math.hypot(x+t*dx,y+t*dy),heading:Math.atan2(dx,dy)*180/Math.PI,len,t};
}
function matchRoad(p,acc,bearing,roads){
 if(acc>20)return null;
 const matches=[];
 for(const r of roads){
  let near=null;
  for(let i=1;i<r.points.length;i++){
   const a=r.points[i-1],b=r.points[i];
   if(p[0]<Math.min(a[0],b[0])-.00025||p[0]>Math.max(a[0],b[0])+.00025||
      p[1]<Math.min(a[1],b[1])-.001||p[1]>Math.max(a[1],b[1])+.001)continue;
   const s=segment(p,a,b);
   if(s.len<0.5||s.d>Math.min(20,acc+7))continue;
   const diff=Math.abs(((bearing-s.heading+540)%360)-180);
   if(bearing>=0&&Math.min(diff,180-diff)>38)continue;
   if(!near||s.d<near.d)near=s;
  }
  if(!near)continue;
  const tags=r.tags,v=tags.maxspeed;
  const limit=/^[1-9][0-9]{0,2}$/.test(v)&&+v<=160&&!Object.keys(tags).some(k=>k.startsWith('maxspeed:')&&k!=='maxspeed:type')&&!tags['traffic_signals:variable']?+v:null;
  matches.push({d:near.d,limit,name:tags.name||tags.ref||''});
 }
 matches.sort((a,b)=>a.d-b.d);
 const best=matches[0];
 return best&&!matches.some(x=>x.d<=best.d+Math.max(6,acc)&&x.limit!==best.limit)?best:null;
}
function progress(p,points,start){
 let best={d:Infinity},along=0;
 for(let i=1;i<points.length;i++){
  const s=segment(p,points[i-1],points[i]),at=along+s.t*s.len;
  if(at>=start-35&&s.d<best.d-0.1)best={d:s.d,at};
  along+=s.len;
 }
 return best;
}
if(typeof module!=='undefined')module.exports={segment,matchRoad,progress};


function ranked(items){
 const seen=new Set(),routes=[];
 for(const r of items){
  if(!r.geometry||!r.geometry.coordinates||!r.legs[0].steps.length||!Number.isFinite(r.duration)||!Number.isFinite(r.distance))continue;
  const key=JSON.stringify(r.geometry.coordinates);
  if(!seen.has(key)){routes.push(r);seen.add(key);}
 }
 routes.sort((a,b)=>a.duration-b.duration||a.distance-b.distance);
 if(!routes.length)return [];
 const shortest=Math.min(...routes.map(r=>r.distance));
 return routes.map((r,i)=>({r,title:routes.length===1?'Единственный вариант':i===0?(r.distance===shortest?'Быстрый и короткий':'Самый быстрый'):r.distance===shortest?'Самый короткий':'Альтернатива'}));
}
function command(text){
 const raw=text.trim().replace(/[.!?]+$/,'').replace(/^(?:построй|проложи|задай|покажи)\s+(?:мне\s+)?(?:маршрут\s+)?/i,'');
 const pair=raw.match(/^(?:из|от)\s+(.+?)\s+(?:в|до|к)\s+(.+)$/i);
 if(pair)return [pair[1],pair[2]];
 return [null,raw.replace(/^(?:до|в|к)\s+/i,'')];
}
if(typeof module!=='undefined')Object.assign(module.exports,{ranked,command});
