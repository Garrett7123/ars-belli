// Approximate point destinations, on the same schematic geometry as the chart.
// Coordinates are local simulation metres, not geographic locations.
import {chartPositions} from './scene.mjs?v=13';
const forts=['keep','siege'];
export function classifyPlot(s,x,z){
 if(!Number.isFinite(x)||!Number.isFinite(z))return {ok:false,reason:'The plotted coordinates are invalid.'};
 const fort=forts.includes(s.kind),river=fort?105:s.kind==='field'?40:25;
 if(z>=river&&z<=river+11&&Math.abs(x)>4)return {ok:false,reason:'This point lies in the river away from the ford. Put the destination on a bank or the crossing.'};
 const inside=fort&&x>=-44&&x<=44&&z>=-31&&z<=33;
 const moat=fort&&(s.fortification?.moat||['wet','dry','none'][s.seed%3]);
 const moatBand=fort&&x>=-55&&x<=55&&z>=-42&&z<=47&&!(x>=-47&&x<=47&&z>=-35&&z<=37);
 const bridge=Math.abs(x)<=4.8&&z>=33;
 if(moat==='wet'&&moatBand&&!bridge)return {ok:false,reason:'This point lies in the water-filled moat. Mark the bridge, wall-walk or a bank instead.'};
 const wall=inside&&(x<=-41||x>=41||z<=-28||z>=30&&Math.abs(x)>=7);
 const gate=inside&&Math.abs(x)<7&&z>=25;
 let zone,description,y=1.8,rough=moat==='dry'&&moatBand&&!bridge;
 if(fort){
  if(wall){zone='wall';description='A marked section of the curtain wall and wall-walk.';y=10.9;}
  else if(gate){zone='gate';description='A marked position at the gate passage.';}
  else if(inside){zone='courtyard';description='A marked position inside the enclosure.';}
  else {zone=Math.abs(x)<22&&z>=33&&z<=70?'gate':'village';description=bridge?'A marked position on the gate approach.':rough?'A marked position in the dry outer ditch.':'A marked position on the surrounding ground.';}
 }else{
  const positions=chartPositions(s.kind);
  const nearest=Object.entries(positions).filter(([id])=>s.places[id]).sort((a,b)=>Math.hypot(a[1].x-x,a[1].z-z)-Math.hypot(b[1].x-x,b[1].z-z))[0];
  zone=nearest?.[0]||s.commander;description='A marked position on the known field terrain.';
  if(zone==='ridge'){y=3.5;description='A marked position on or near the low ridge.';}
 }
 return {ok:true,x,z,y,zone,inside:!!inside,exposed:fort?wall||gate||!inside&&z>=65&&Math.abs(x)<25:['ridge','ford','road','wood'].includes(zone),rough,description};
}
export function plotId(marker){return 'plot_'+String(marker.id).toLowerCase();}
export function markerDestination(s,marker){
 if(marker?.place&&s.places[marker.place])return {ok:true,id:marker.place,name:s.places[marker.place].name,linked:true};
 if(!marker)return {ok:false,reason:'This marker has been erased.'};
 const plot=classifyPlot(s,marker.x,marker.z);
 if(!plot.ok)return plot;
 return {...plot,id:plotId(marker),name:'Plotted point '+marker.id,linked:false};
}
export function registerPlot(s,marker){
 const d=markerDestination(s,marker);if(!d.ok||d.linked)return d;
 if(!s.places[d.id]){
  s.places[d.id]={name:d.name,view:d.description+' The chart gives only an approximate position.',x:Math.round(d.x/35),z:Math.round(d.z/35),plot:{x:d.x,z:d.z,y:d.y,zone:d.zone,inside:d.inside,exposed:d.exposed,rough:d.rough}};
 }
 return d;
}
export function plottedPositions(s){return Object.fromEntries(Object.entries(s.places).filter(([,p])=>p.plot).map(([id,p])=>[id,{...p.plot}]));}
export function travelExtra(s,from,to){
 if(!from||!to||from===to||!s.places[from]||!s.places[to])return 0;
 const a=s.places[from],b=s.places[to];
 if(!a.plot&&!b.plot)return 2*Math.abs(a.z-b.z);
 const points=chartPositions(s.kind),start=a.plot||points[from],end=b.plot||points[to];
 if(!start||!end)return 2*Math.abs(a.z-b.z);
 const stairs=(a.plot?.y>5||b.plot?.y>5||['wall','tower'].includes(from)||['wall','tower'].includes(to))?3:0;
 const outside=forts.includes(s.kind)&&(Boolean(a.plot?.inside??from!=='village')!==Boolean(b.plot?.inside??to!=='village'))?2:0;
 return Math.ceil(Math.hypot(start.x-end.x,start.z-end.z)/40)+stairs+outside+(a.plot?.rough||b.plot?.rough?2:0);
}
export function attachMarkerOrder(raw,id){
 let t=String(raw).trim();if(!t)return '';
 const ref='marker '+id;
 if(/\b(?:here|this (?:point|marker|position))\b/i.test(t))return t.replace(/\b(?:here|this (?:point|marker|position))\b/gi,ref);
 if(new RegExp('\\b(?:marker\\s+)?'+id+'\\b','i').test(t))return t;
 t=t.replace(/[.!?]+$/,'').trim();
 return t+(/\b(?:to|toward|towards|at|in|near|by|on)$/i.test(t)?' ':' at ')+ref+'.';
}
