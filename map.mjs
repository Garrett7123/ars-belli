import {markerDestination,registerPlot} from './plotted.mjs?v=13';
// A planning chart, derived only from the player's known static terrain and places.
// It deliberately does not receive enemy counts, coordinates, or dispositions.
import {chartPositions} from './scene.mjs?v=13';
const fortKinds=['keep','siege'];
export const isFortChart=kind=>fortKinds.includes(kind);
export function chartBounds(kind,view='fort'){
 return isFortChart(kind)&&view==='fort'?{x1:-64,x2:64,z1:-48,z2:52}:isFortChart(kind)?{x1:-112,x2:112,z1:-58,z2:158}:{x1:-99,x2:99,z1:-59,z2:133};
}
export function knownChart(state,view='fort'){
 const positions={...chartPositions(state.kind),...state.plottedPositions},places=Object.entries(state.places||{}).filter(([id])=>positions[id]).map(([id,name])=>({id,name,...positions[id],plotted:!!state.plottedPositions?.[id]}));
 return {kind:state.kind,seed:state.seed||1,view,bounds:chartBounds(state.kind,view),places,commander:state.commander,moat:state.stronghold?.moat??'none',gates:state.stronghold?.gates??'open'};
}
export function mapTransform(width,height,bounds){
 const pad=48,scale=Math.min((width-pad*2)/(bounds.x2-bounds.x1),(height-pad*2)/(bounds.z2-bounds.z1));
 const ox=(width-scale*(bounds.x2-bounds.x1))/2,oy=(height-scale*(bounds.z2-bounds.z1))/2;
 return {scale,toPixel:(x,z)=>[ox+(x-bounds.x1)*scale,oy+(bounds.z2-z)*scale],toWorld:(x,y)=>({x:bounds.x1+(x-ox)/scale,z:bounds.z2-(y-oy)/scale})};
}
export function ensureMap(s){s.mapAnnotations??=[];s.mapNext??=Math.max(0,...s.mapAnnotations.map(a=>Number(String(a.id).replace(/^M/,''))||0))+1;return s.mapAnnotations;}
export function addMarker(s,view,x,z,place=null){const entries=ensureMap(s),b=chartBounds(s.kind,view);if(!Number.isFinite(x)||!Number.isFinite(z)||x<b.x1||x>b.x2||z<b.z1||z>b.z2)return null;if(entries.length>=80)return null;const id='M'+s.mapNext++;const a={id,label:s.places[place]?.name||'Planning mark',x:Math.round(x*10)/10,z:Math.round(z*10)/10,place:s.places[place]?place:null};entries.push(a);return a;}
export function removeMarker(s,id){const list=ensureMap(s);const n=list.findIndex(x=>x.id===id);if(n<0)return false;list.splice(n,1);return true;}
export function markerPoint(s,id){return ensureMap(s).find(a=>a.id===id)||null;}
export function resolveMarkerReferences(s,raw){
 const links=ensureMap(s);let missing=null,reason=null;
 const converted=String(raw).replace(/\b(?:mark(?:er)?\s*#?\s*M?\s*(\d+)|M(\d+))\b/gi,(_,a,b)=>{const id='M'+Number(a||b),item=links.find(m=>m.id===id);const dest=registerPlot(s,item);if(!dest.ok){missing=id;reason=dest.reason;return _;}return dest.name;});
 return {text:converted,missing,reason};
}
const color={ink:'#65513a',faint:'#977f5c',gold:'#a17c40',wall:'#8e7d62',grass:'#c2c499',water:'#8badae',paper:'#e1d2ad',paperLight:'#efe1bd'};
function rand(seed,i){let v=Math.sin(seed*.071+i*51.394)*19263.331;return v-Math.floor(v);}
export function drawMap(canvas,chart,annotations=[],selected=null,reportedPlace=null){
 const ctx=canvas.getContext('2d'),W=canvas.width,H=canvas.height,{bounds:b}=chart,t=mapTransform(W,H,b),sc=t.scale;
 const gradient=ctx.createRadialGradient(W*.53,H*.42,30,W*.5,H*.5,W*.65);gradient.addColorStop(0,color.paperLight);gradient.addColorStop(1,'#d0bd91');ctx.fillStyle=gradient;ctx.fillRect(0,0,W,H);
 ctx.save();ctx.strokeStyle='#92794a';ctx.lineWidth=2;ctx.strokeRect(18,18,W-36,H-36);ctx.strokeStyle='#b6a071';ctx.lineWidth=1;ctx.strokeRect(24,24,W-48,H-48);
 function pt(x,z){return t.toPixel(x,z);}
 function path(coords,fill,stroke,width=1){ctx.beginPath();for(let i=0;i<coords.length;i++){const [x,y]=pt(...coords[i]);i?ctx.lineTo(x,y):ctx.moveTo(x,y);}if(fill){ctx.closePath();ctx.fillStyle=fill;ctx.fill();}if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.stroke();}}
 function rect(x1,z1,x2,z2,fill,stroke,width=1){path([[x1,z1],[x1,z2],[x2,z2],[x2,z1]],fill,stroke,width);}
 function label(text,x,z,opts={}){const [px,py]=pt(x,z);ctx.font=(opts.bold?'bold ':'')+(opts.size||16)+'px Georgia';ctx.textAlign=opts.align||'center';ctx.textBaseline='middle';ctx.lineWidth=3.5;ctx.strokeStyle='#ebddba';ctx.strokeText(text,px+(opts.dx||0),py+(opts.dy||0));ctx.fillStyle=opts.color||color.ink;ctx.fillText(text,px+(opts.dx||0),py+(opts.dy||0));}
 function line(x1,z1,x2,z2,stroke,width=1){path([[x1,z1],[x2,z2]],null,stroke,width);}
 function circle(x,z,r,fill,stroke,width=1){const [px,py]=pt(x,z);ctx.beginPath();ctx.arc(px,py,r*sc,0,Math.PI*2);if(fill){ctx.fillStyle=fill;ctx.fill();}if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.stroke();}}
 // Subtle parchment speckles; not data.
 ctx.fillStyle='#8d774c15';for(let i=0;i<1250;i++){const x=26+rand(chart.seed,i)*(W-52),y=26+rand(chart.seed,i+1600)*(H-52);ctx.fillRect(x,y,1+rand(chart.seed,i+2200)*1.4,1);}
 ctx.save();const [lx,ly]=pt(b.x1,b.z2),[rx,ry]=pt(b.x2,b.z1);ctx.beginPath();ctx.rect(lx,ly,rx-lx,ry-ly);ctx.clip();
 const fort=isFortChart(chart.kind),inner=fort&&chart.view==='fort';
 if(!inner){
  // Known terrain is deliberately not a surveyed topographic map.
  rect(b.x1,b.z1,b.x2,b.z2,'#d3d1a8',null);
  for(let i=0;i<11;i++){const z=b.z1+10+i*17;const pts=[];for(let x=b.x1-10;x<=b.x2+10;x+=8)pts.push([x,z+Math.sin(x*.045+i)*7+Math.sin(x*.11+i)*3]);path(pts,null,'#a5a57d78',1.1);}
  const river=fort?105:chart.kind==='field'?40:25;
  rect(b.x1,river,b.x2,river+11,color.water,'#78999b',1);
  for(let x=b.x1;x<b.x2;x+=7)line(x,river+3,x+4,river+3,'#a8c0b4',1);
  rect(-4,b.z1,4,b.z2,'#c1a978','#a48c60',.75);
  rect(-4,river,4,river+11,'#d9c7a0','#94835f',1);
  label('River',b.x1+20,river+5,{size:15,color:'#536d6d'});
  label('Ford',10,river+5,{size:15,align:'left'});
  for(let i=0;i<100;i++){const x=b.x1+rand(chart.seed,i)*(b.x2-b.x1),z=50+rand(chart.seed,i+100)*(b.z2-45);if(Math.abs(x)<21||z<river+14&&z>river-3||fort&&Math.abs(x)<44&&z<107)continue;path([[x-2.2,z-2],[x+2.2,z-2],[x,z+4]],'#87936d','#6d805c',.65);line(x,z-2,x,z-3.8,'#796746');}
  label('Woodland',b.x2-26,b.z2-16,{size:16,bold:true,color:'#627456'});
  label('Road',-9,b.z2-13,{size:14,align:'right'});
  if(fort){
   rect(-45,-31,44,33,'#c6b398','#796749',3);
   rect(-10,-26,10,-6,'#9c8a6b','#6f5d45',1.8);
   for(let i=0;i<7;i++){let x=(i%2?1:-1)*(15+rand(chart.seed,i+88)*12),z=61+Math.floor(i/2)*11;rect(x,z,x+7,z+9,'#aa8d6d','#786248',1);}
   label('Alder Keep',0,-37,{size:18,bold:true});label('Village',-29,87,{size:14,align:'right'});
  }else{
   const camp=chart.places.find(p=>p.id==='camp');if(camp){for(let i=0;i<6;i++){const x=camp.x-12+i%3*6,z=camp.z-8+Math.floor(i/3)*6;path([[x-2.1,z-2],[x+2.1,z-2],[x,z+2.6]],'#bd9c65','#806744',1);}}
  }
 }
 if(fort){
  if(chart.moat!=='none'){
   const c=chart.moat==='wet'?color.water:'#aa9571';rect(-55,-42,55,47,c,'#927c58',1.4);rect(-47,-35,47,37,inner?'#dfd0ad':'#c5c09a','#9a8969',1);
   rect(-4.8,33,4.8,49,'#ae9063','#806847',1.4);
   if(inner)label(chart.moat==='wet'?'Water-filled moat':'Dry outer ditch',0,-39,{size:14,color:chart.moat==='wet'?'#4e6d71':'#705f46'});
  }
  rect(-44,-31,44,33,'#d2c1a0','#786749',3);
  // The curtain wall has a break at the gatehouse and labelled gate.
  const masonry='#9c9077';rect(-44,-31,-41,33,masonry,color.ink,1.2);rect(41,-31,44,33,masonry,color.ink,1.2);rect(-44,-31,44,-28,masonry,color.ink,1.2);rect(-44,30,-7,33,masonry,color.ink,1.2);rect(7,30,44,33,masonry,color.ink,1.2);
  for(const [x,z] of [[-44,-31],[37,-31],[-44,27],[37,27],[-13,27],[7,27]])rect(x,z,x+7,z+7,'#928266',color.ink,2);
  if(chart.gates==='closed')line(-7,31,7,31,'#664832',4);else{line(-7,31,-4,31,'#664832',3);line(4,31,7,31,'#664832',3);}
  rect(-10,-26,10,-6,'#a18c6a',color.ink,2);
  if(inner){
   // Six side buildings match the view's fixed fortification footprint.
   for(const [x,z,w,d] of [[-36,4,10,12],[25,4,10,12],[-36,-16,10,10],[25,-16,10,10],[-35,19,10,8],[25,19,10,8]]){
    rect(x,z,x+w,z+d,'#bdad8d','#806e52',1.5);line(x+w/2,z,x+w/2,z+d,'#8e7a56',1);
   }
   circle(-6,2,2.1,'#8ca7a4','#7c6a4c',1.5);
   rect(-3,-6,3,29,'#c4ae86',null);
   label('Inner keep',0,-22,{size:15,bold:true});label('Bridge',0,44,{size:13});
   label('Curtain wall',-38,-23,{size:13,align:'left',color:'#756146'});
  }
 }
 // Named destinations come exclusively from the scenario's known places.
 const offsets=inner?{courtyard:[0,19],gate:[0,18],wall:[-7,-17],tower:[15,-18],storehouse:[13,17],workshop:[-12,17],well:[-10,-16],stables:[17,-16],barracks:[-17,-16],chapel:[10,15],infirmary:[-10,15],great_hall:[0,17]}: {courtyard:[0,-14],gate:[0,-17],village:[10,18],wall:[-12,-15],tower:[12,-14],road:[0,16],ridge:[-12,-17],ford:[10,15],camp:[0,15],wood:[10,-16]};
 const overviewFort=fort&&!inner;
 for(const p of chart.places){
  if(p.x<b.x1||p.x>b.x2||p.z<b.z1||p.z>b.z2)continue;
  if(p.plotted&&p.id!==chart.commander&&p.id!==reportedPlace)continue;
  if(overviewFort&&!p.plotted&&!['courtyard','village','gate','wall','tower'].includes(p.id))continue;
  const player=p.id===chart.commander,report=p.id===reportedPlace;
  const [x,y]=pt(p.x,p.z);ctx.beginPath();ctx.arc(x,y,player?9:5,0,Math.PI*2);ctx.fillStyle=player?'#314f73':report?'#c18739':'#8b7047';ctx.fill();ctx.strokeStyle='#f1e4c4';ctx.lineWidth=2;ctx.stroke();
  if(report){ctx.beginPath();ctx.arc(x,y,14,0,Math.PI*2);ctx.strokeStyle='#a36328';ctx.lineWidth=2;ctx.stroke();}
  let [dx,dy]=offsets[p.id]||[8,-15];label(player?p.name+' · You':p.name,p.x,p.z,{size:inner?15:14,dx,dy,bold:player||report,color:player?'#314f73':color.ink,align:dx>8?'left':dx< -8?'right':'center'});
 }
 // Annotations are player-authored and never enemy intelligence. A linked mark
 // has a dotted connector to the actual known destination.
 for(const a of annotations){
  if(a.x<b.x1||a.x>b.x2||a.z<b.z1||a.z>b.z2)continue;
  const dest=chart.places.find(p=>p.id===a.place);
  if(dest){ctx.save();ctx.setLineDash([5,4]);line(a.x,a.z,dest.x,dest.z,'#8d4d38',1.2);ctx.restore();}
  const [x,y]=pt(a.x,a.z);ctx.beginPath();ctx.moveTo(x,y-10);ctx.lineTo(x+10,y);ctx.lineTo(x,y+10);ctx.lineTo(x-10,y);ctx.closePath();ctx.fillStyle=a.id===selected?'#9f3927':'#ad7850';ctx.fill();ctx.strokeStyle='#f5e3bd';ctx.lineWidth=a.id===selected?3:1.5;ctx.stroke();ctx.font='bold 14px system-ui';ctx.fillStyle='#7b392c';ctx.strokeStyle='#f2e4c4';ctx.lineWidth=3;ctx.textAlign='left';ctx.textBaseline='middle';ctx.strokeText(a.id,x+13,y-8);ctx.fillText(a.id,x+13,y-8);
 }
 ctx.restore();
 // Compass and local scale explicitly labelled approximate.
 const nx=W-59,ny=55;ctx.strokeStyle=color.ink;ctx.fillStyle=color.ink;ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(nx,ny+28);ctx.lineTo(nx,ny-9);ctx.stroke();ctx.beginPath();ctx.moveTo(nx,ny-17);ctx.lineTo(nx-6,ny-4);ctx.lineTo(nx+6,ny-4);ctx.closePath();ctx.fill();ctx.font='bold 16px Georgia';ctx.textAlign='center';ctx.fillText('N',nx,ny-25);
 const meters=inner?20:50,bar=meters*sc;ctx.strokeStyle=color.ink;ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(42,H-39);ctx.lineTo(42+bar,H-39);ctx.stroke();for(const x of [42,42+bar/2,42+bar]){ctx.beginPath();ctx.moveTo(x,H-44);ctx.lineTo(x,H-34);ctx.stroke();}ctx.font='13px Georgia';ctx.textAlign='left';ctx.fillText('approx. '+meters+' m',42,H-52);
 ctx.restore();return t;
}
