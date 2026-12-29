// A small, asset-free perspective renderer. Only the player's observable state
// enters this module; distant formations are illustrative, not actual troop counts.
const FORTS=['keep','siege'];
const cameraFort={
 courtyard:[0,1.8,-3,0],gate:[0,1.8,24,0],wall:[-30,10.9,32.2,32],tower:[9.1,16.8,32,0],
 village:[9,1.8,79,180],storehouse:[24,1.8,7,270],workshop:[-24,1.8,7,90],
 well:[-6,1.8,2,0],stables:[25,1.8,18,270],barracks:[-25,1.8,18,90],
 chapel:[25,1.8,-18,0],infirmary:[-25,1.8,-18,0],great_hall:[0,1.8,-12,0],
};
const cameraField={ridge:[-14,9,0,0],ford:[0,2,35,0],camp:[-33,2,-20,40],wood:[37,2,10,340],road:[0,2,0,0]};
// The commander's known chart and first-person illustration share these landmarks.
export function chartPositions(kind){const cameras=FORTS.includes(kind)?cameraFort:cameraField;return Object.fromEntries(Object.entries(cameras).map(([id,v])=>[id,{x:v[0],z:v[2]}]));}
const rgb=(hex)=>[0,2,4].map(i=>parseInt(hex.replace('#','').slice(i,i+2),16));
function mix(a,b,t){const v=rgb(a),w=rgb(b);return '#'+v.map((n,i)=>Math.round(n+(w[i]-n)*Math.min(1,Math.max(0,t))).toString(16).padStart(2,'0')).join('');}
function random(seed,n){const t=Math.sin((seed%7919)*.17+n*127.1)*43758.5453;return t-Math.floor(t);}
export function sceneModel(state,heading=0){
 const fort=FORTS.includes(state.kind);const plotted=state.plottedPositions?.[state.commander];const cam=plotted?[plotted.x,plotted.y,plotted.z,0]:(fort?cameraFort:cameraField)[state.commander]||[0,2,0,0];
 const hour=state.time%1440/60,night=hour<5||hour>=19;
 const obs=state.observation;
 const stage=obs.visible?obs.stage:'unknown';
 const contact=stage==='contact',withdrawn=stage==='withdrawn',blockade=stage==='blockade';
 // No source of enemy numbers, exact coordinates, or hidden stage here.
 const enemy=stage==='unknown'?null:{stage,z:contact?(fort?74:83):blockade?178:withdrawn?225:138,groups:contact?3:blockade?1:2,night,visible:!night||contact};
 const angle=(cam[3]+heading*45+360)%360;
 return {fort,cam,angle,enemy,night,dawn:hour>=5&&hour<7||hour>=17&&hour<19,moat:state.stronghold?.moat??'none',gates:state.stronghold?.gates??'open',bearing:['N','NE','E','SE','S','SW','W','NW'][Math.round(angle/45)%8]};
}
export function drawScene(canvas,state,heading=0){
 const m=sceneModel(state,heading),ctx=canvas.getContext('2d'),W=canvas.width,H=canvas.height;
 const fog=state.weather.toLowerCase().includes('mist'),skyTop=m.night?'#273b52':m.dawn?'#9aabb3':'#739bb2',skyBottom=m.night?'#52627a':m.dawn?'#e1c7a0':'#d6d7ba',ground=m.night?'#384838':'#718154',horizon=H*.43+(m.cam[1]>5?-H*.22:0),f=W*.68;
 const [cx,cy,cz]=m.cam,angle=m.angle*Math.PI/180,co=Math.cos(angle),si=Math.sin(angle);
 const q=[];
 function transform(p){let [x,y,z]=p;let dx=x-cx,dz=z-cz;return [dx*co-dz*si,y-cy,dx*si+dz*co];}
 function project(p){return [W/2+f*p[0]/p[2],horizon-f*p[1]/p[2]];}
 function polygon(points,color,stroke=null,width=1,sortBias=0){
  const ps=points.map(transform),clipped=[];let last=ps.at(-1);
  for(const p of ps){if((p[2]>=.7)!==(last[2]>=.7)){let t=(.7-last[2])/(p[2]-last[2]);clipped.push([last[0]+(p[0]-last[0])*t,last[1]+(p[1]-last[1])*t,.7]);}if(p[2]>=.7)clipped.push(p);last=p;}
  if(clipped.length<3)return;const xy=clipped.map(project);if(xy.every(p=>p[0]<0)||xy.every(p=>p[0]>W)||xy.every(p=>p[1]<0)||xy.every(p=>p[1]>H))return;
  const depth=clipped.reduce((a,p)=>a+p[2],0)/clipped.length;
  const air=Math.min(.58,Math.max(0,(depth-35)/(fog?230:460))),light=m.night ? .47 : m.dawn ? .09 : 0;
  const shade=c=>mix(mix(c,'#273546',light),skyBottom,air);
  q.push({xy,color:shade(color),stroke:stroke?shade(stroke):null,width,depth:depth+sortBias});
 }
 function flush(){q.sort((a,b)=>b.depth-a.depth);for(const p of q){ctx.beginPath();p.xy.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();ctx.fillStyle=p.color;ctx.fill();if(p.stroke){ctx.strokeStyle=p.stroke;ctx.lineWidth=p.width;ctx.stroke();}}q.length=0;}
 function grad(y0,y1,a,b){const g=ctx.createLinearGradient(0,y0,0,y1);g.addColorStop(0,a);g.addColorStop(1,b);return g;}
 ctx.fillStyle=grad(0,horizon,skyTop,skyBottom);ctx.fillRect(0,0,W,H);
 // Far horizon, rolling hills and a textured foreground, no overhead representation.
 for(let row=0;row<3;row++){ctx.fillStyle=[mix('#85978b',skyBottom,.45),mix('#667c63',skyBottom,.3),mix('#647952',skyBottom,.2)][row];ctx.beginPath();ctx.moveTo(0,H);for(let x=0;x<=W;x+=8){let xx=x+m.angle*6;ctx.lineTo(x,horizon-(2-row)*32+Math.sin(xx/(123+row*67))*24+Math.sin(xx/67+row)*10);}ctx.lineTo(W,H);ctx.fill();}
 ctx.fillStyle=grad(horizon,H,mix(ground,skyBottom,.23),mix(ground,'#414927',.22));ctx.fillRect(0,horizon+9,W,H);
 function flat(x1,z1,x2,z2,y,color){polygon([[x1,y,z1],[x2,y,z1],[x2,y,z2],[x1,y,z2]],color);}
 const seed=state.seed||1;
 for(let i=0;i<330;i++){let x=(random(seed,i)*2-1)*175,z=(random(seed,i+700)*2-1)*175+60;let a=.14+random(seed,i+230)*1.6;flat(x,z,x+a,z+.2+a,.005,i%2?'#7e8c60':'#697a4d');}
 for(let z=-180;z<290;z+=12){flat(-4,z,4,z+12,.018,'#aa9876');flat(-3.1,z,-2.6,z+12,.021,'#b9a785');flat(2.5,z,3,z+12,.021,'#b9a785');}
 // River runs behind the village; ford is visible from the wall.
 const riverZ=m.fort?105:state.kind==='field'?40:25;for(let x=-300;x<300;x+=20){flat(x,riverZ,x+20,riverZ+11,.03,'#678e95');flat(x,riverZ+1,x+20,riverZ+2,.031,'#a2b6b1');}flat(-4,riverZ,4,riverZ+11,.035,'#a99e82');
 if(m.fort){
  flat(-42,-29,42,30,.045,'#9a9079');
  if(m.moat!=='none'){
   const c=m.moat==='wet'?'#54808a':'#685c43';
   for(let x=-55;x<55;x+=5){flat(x,36,x+5,47,.07,'#6e7053');flat(x,38,x+5,45,.08,c);if(m.moat==='wet')flat(x,40,x+5,40.28,.09,'#a0bbb9');}
   for(let z=-42;z<38;z+=5){flat(-55,z,-47,z+5,.07,c);flat(47,z,55,z+5,.07,c);}
   for(let x=-47;x<47;x+=5)flat(x,-42,x+5,-35,.07,c);
   for(let z=32;z<50;z+=1)flat(-4.8,z,4.8,z+.98,.14,z%2?'#93764c':'#aa8859');
  }
 }
 flush();
 // Cuboids are split into visible wall faces and courses of stone. The wall
 // segmentation keeps near parapets and adjacent surfaces in correct depth order.
 function box(x,y,z,dx,dy,dz,c,stone=false){
  const side=mix(c,'#302d2a',.24),end=mix(c,'#302d2a',.11),top=mix(c,'#eadfbd',.23);
  function face(a,b,hue){let [ax,az]=a,[bx,bz]=b;let len=Math.hypot(bx-ax,bz-az);
   const rows=stone?Math.max(1,Math.ceil(dy/.85)):1,cols=stone?Math.max(1,Math.ceil(len/1.8)):1;
   for(let row=0;row<rows;row++){let y1=y+dy*row/rows,y2=y+dy*(row+1)/rows;for(let col=0;col<cols;col++){let offset=stone&&row%2?.42:0;let t=col===0?0:(col+offset)/cols,t2=col===cols-1?1:(col+1+offset)/cols,shade=stone?mix(hue,(row+col)%3?'#e2d5b9':'#554d3f',random(seed,Math.round(x*13+z*29+row*191+col*7))*.22):hue;polygon([[ax+(bx-ax)*t,y1,az+(bz-az)*t],[ax+(bx-ax)*t2,y1,az+(bz-az)*t2],[ax+(bx-ax)*t2,y2,az+(bz-az)*t2],[ax+(bx-ax)*t,y2,az+(bz-az)*t]],shade,stone?'#655f51':null,.65);}}
  }
  if(cx<=x)face([x,z],[x,z+dz],side);
  if(cx>=x+dx)face([x+dx,z+dz],[x+dx,z],side);
  if(cz<=z)face([x+dx,z],[x,z],end);
  if(cz>=z+dz)face([x,z+dz],[x+dx,z+dz],c);
  if(cy>y+dy)flat(x,z,x+dx,z+dz,y+dy,top);
 }
 function wallX(x1,x2,z,h=9){for(let x=x1;x<x2;x+=4){let dx=Math.min(4,x2-x);box(x,0,z,dx,h,3,'#a59e88',true);box(x,h,z,Math.min(2,dx),1.5,1.2,'#a9a18a',true);box(x,h,z+2,dx,.65,1,'#a59e88',true);}}
 function wallZ(z1,z2,x){for(let z=z1;z<z2;z+=4){let dz=Math.min(4,z2-z);box(x,0,z,3,9,dz,'#a7a28d',true);box(x,9,z,1.25,1.5,Math.min(2,dz),'#b4ab91',true);box(x+2,9,z,1,.65,dz,'#9a9683',true);}}
 function tower(x,z,h,w){box(x,0,z,w,h,w,'#aaa38e',true);for(let s=0;s<w;s+=2.7){box(x+s,h,z,1.5,1.7,1.4,'#b5af98',true);box(x+s,h,z+w-1.4,1.5,1.7,1.4,'#b5af98',true);box(x,h,z+s,1.4,1.7,1.5,'#aaa38e',true);box(x+w-1.4,h,z+s,1.4,1.7,1.5,'#aaa38e',true);}}
 function house(x,z,w,d,h,stone='#a99d86'){box(x,0,z,w,h,d,stone,true);const ridge=h+2.8;polygon([[x-.4,h,z-.4],[x+w+.4,h,z-.4],[x+w/2,ridge,z-.4]],stone);polygon([[x-.4,h,z+d+.4],[x+w+.4,h,z+d+.4],[x+w/2,ridge,z+d+.4]],stone);polygon([[x-.4,h,z-.4],[x+w/2,ridge,z-.4],[x+w/2,ridge,z+d+.4],[x-.4,h,z+d+.4]],'#655445','#4c4135');polygon([[x+w+.4,h,z-.4],[x+w/2,ridge,z-.4],[x+w/2,ridge,z+d+.4],[x+w+.4,h,z+d+.4]],'#87705b','#55473b');}
 function flag(x,y,z,c){box(x,y,z,.10,3,.10,'#554934');polygon([[x,y+2.95,z],[x+1.7,y+2.6,z],[x+1.3,y+1.65,z],[x,y+1.75,z]],c,'#443c2d',.7);}
 if(m.fort){
  wallX(-44,-7,30);wallX(7,44,30);wallX(-44,44,-31);wallZ(-31,33,-44);wallZ(-31,33,41);
  tower(-44,27,13,7);tower(37,27,14,7);tower(-44,-31,13,7);tower(37,-31,13,7);
  tower(-13,27,15,6);tower(7,27,15,6);
  // Gatehouse bridge above its opening; doors actually occlude the outside when shut.
  box(-7,5.5,28,14,6,5,'#a29c88',true);for(let x=-7;x<7;x+=2.5)box(x,11.5,28,1.5,1.7,1.3,'#b3aa92',true);
  if(m.gates==='closed'){for(let x=-6.9;x<7;x+=.55)box(x,0,30,.54,5.5,.4,x<0?'#66503b':'#71563c');box(-7,2,29.9,14,.24,.1,'#3a3028');box(-7,4.2,29.9,14,.24,.1,'#3a3028');}
  else {box(-7,0,27,.5,5.5,3,'#624b34');box(6.5,0,27,.5,5.5,3,'#624b34');}
  tower(-10,-26,19,20);flag(9,19,-7,'#a07e35');
  house(-36,4,10,12,4.5);house(25,4,10,12,4.5);house(-36,-16,10,10,4);house(25,-16,10,10,4);house(-35,19,10,8,4);house(25,19,10,8,4);
  // Well, with open space around it.
  box(-8,0,0,3.6,1.2,3.6,'#a6a090',true);box(-7.7,1.2,.3,3,.06,3,'#4a5d5d');box(-8,1.2,0,.16,2.4,.16,'#59472f');box(-4.6,1.2,3.4,.16,2.4,.16,'#59472f');box(-8,3.6,0,3.6,.16,3.6,'#79654b');
  for(let i=0;i<7;i++){let x=(i%2?1:-1)*(15+random(seed,i+88)*12),z=61+Math.floor(i/2)*11;house(x,z,7,9,3.3,'#ada184');}
 }else if(state.commander==='camp'||state.kind==='ancient'){
  for(let i=0;i<8;i++){const x=-36+(i%4)*7,z=-8+Math.floor(i/4)*9;const c='#cfba87';polygon([[x,0,z],[x+5,0,z],[x+2.5,3,z]],c,'#7b6b50');polygon([[x,0,z],[x+2.5,3,z],[x+2.5,3,z+6],[x,0,z+6]],'#b3a37d','#786b52');polygon([[x+5,0,z],[x+2.5,3,z],[x+2.5,3,z+6],[x+5,0,z+6]],'#dbc89b','#786b52');}
 }
 // Trees act as real foreground obstructions rather than a map.
 for(let i=0;i<135;i++){let x=(random(seed,i+500)*2-1)*145,z=53+random(seed,i+930)*190;if(Math.abs(x)<45&&z<125)continue;if(Math.abs(x)<20)continue;let h=4+random(seed,i+200)*6;box(x-.24,0,z-.24,.48,h*.52,.48,'#66553a');for(let k=0;k<3;k++){let b=h*(.22+k*.19),top=b+h*.62,r=h*(.35-k*.07);polygon([[x-r,b,z],[x+r,b,z],[x,top,z]],k===0?'#536645':'#435b3a','#405238',.4);polygon([[x,b,z-r],[x,b,z+r],[x,top,z]],'#506749');}}
 function soldier(x,y,z,enemy=false,kind='spears',i=0,scale=1){
  const p=transform([x,y,z]);if(p[2]<.7)return;let c=Math.cos(angle),d=Math.sin(angle),w=.36*scale,b=(a,h)=>[x+c*a*scale,y+h*scale,z-d*a*scale];const cloth=enemy?'#703b30':kind==='bows'?'#5b6550':'#a29b77';
  polygon([b(-.14,0),b(-.04,0),b(.02,.85),b(-.22,.85)],'#383a32');polygon([b(.06,0),b(.19,0),b(.22,.85),b(-.01,.85)],'#464538');
  polygon([b(-.34,.78),b(.32,.78),b(.25,1.46),b(-.28,1.46)],cloth,'#343a34',.55);
  polygon([b(-.15,1.43),b(.15,1.43),b(.20,1.68),b(0,1.82),b(-.2,1.68)],'#9fa5a0','#414844',.6);
  if(kind!=='bows'){polygon([b(-.35,1.36),b(.05,1.36),b(.11,.83),b(-.14,.64),b(-.35,.83)],enemy?'#9c5341':'#887044','#494339',.8);polygon([b(.42,.15),b(.48,.15),b(.48,2.55),b(.42,2.55)],'#7d6948');polygon([b(.37,2.5),b(.53,2.5),b(.45,2.83)],'#c3c7bd');}
  if(i===0)flag(x,y+1.5,z,enemy?'#a1503a':'#d5b459');
 }
 // Nearby own troops: only representative soldiers, no numerical count conveyed.
 const friendly=(state.units||[]).filter(v=>v.place===state.commander&&v.count>0);
 const loc=m.cam;
 // Keep the immediate viewing lane clear. Nearby men stand to either side, not in the camera.
 for(let j=0;j<Math.min(3,friendly.length);j++)for(let i=0;i<4;i++){
  if(m.fort&&['wall','tower'].includes(state.commander))continue;
  let x=loc[0]+(j%2?1:-1)*(6+(i%2)*2+j*3),z=loc[2]+8+Math.floor(i/2)*3+j*3;
  if(state.commander==='gate'){x=loc[0]+(j%2?1:-1)*(4+i*.35);z=loc[2]+3.5;}
  soldier(x,0,z,false,friendly[j].id,1);
 }
 if(m.enemy?.visible){
  const e=m.enemy;for(let group=0;group<e.groups;group++)for(let row=0;row<3;row++)for(let i=0;i<9;i++){let x=(group-(e.groups-1)/2)*17+(i-4)*1.35+random(seed,i+row*19)*.5,z=e.z+row*2.1+Math.abs(x)*.065; soldier(x,0,z,true,'spears',i===4&&row===0?0:1);}
  if(e.stage==='blockade'){for(let i=0;i<5;i++){let x=-15+i*8,z=e.z+10;polygon([[x,0,z],[x+5,0,z],[x+2.5,3.5,z]],'#bbaa83','#80765e');polygon([[x+5,0,z],[x+2.5,3.5,z],[x+2.5,3.5,z+5],[x+5,0,z+5]],'#988667');}}
 }
 flush();
 if(fog&&!m.night){const mist=ctx.createLinearGradient(0,horizon-80,0,horizon+150);mist.addColorStop(0,'#e2e1d300');mist.addColorStop(.45,'#d8ded22b');mist.addColorStop(1,'#d8ded200');ctx.fillStyle=mist;ctx.fillRect(0,horizon-80,W,230);}
 if(m.night){ctx.fillStyle='#1521372a';ctx.fillRect(0,0,W,H);}
 return m;
}
