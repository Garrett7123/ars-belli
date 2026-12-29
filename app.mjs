import {markerDestination,attachMarkerOrder} from './plotted.mjs?v=13';
import {stockName} from './inventory.mjs?v=13';
import {timelineTime,formatElapsed,createTimeline,recordCheckpoint,loadTimeline,checkpointMetadata,getCheckpoint,timeCheckpoint,restoreCheckpoint,restoreTime} from './timeline.mjs?v=13';
import {knownChart,drawMap,ensureMap,addMarker,removeMarker,markerPoint,isFortChart} from './map.mjs?v=13';
import {routeOrder,errorDetail} from './order-router.mjs?v=13';
import {drawScene} from './scene.mjs?v=13';
import {newBattle,restartBattle,elapsedClock,scenarioOptions,clock,day,liveClock,advanceRealtime,observation,publicState,interpretRules,applyActions,advance,debrief,commandSchema,VERSION} from './engine.mjs?v=13';
import {browserModels,makeBrowserAI} from './local-ai.mjs?v=13';
const $=id=>document.getElementById(id), key='ars-belli-v2', slotsKey='ars-belli-saves-v2';let s,heading=0,localModel='',browserAI=null,aiLoading=false,aiFault='',busy=false,speed=1,paused=false,lastTick=performance.now();try{const saved=JSON.parse(localStorage.getItem(key));if(saved?.version===VERSION){s=saved;paused=!!s.uiPaused;}}catch{}if(!s){s=newBattle();paused=true;}
const timelineKey='ars-belli-rewind-v1';
let timeline,historyDirty=false,lastHistoryWrite=0,historyStorageOk=true,rewindSelection=null;
function freshTimeline(label='Battle begins'){
 s.timelineId=globalThis.crypto?.randomUUID?.()||Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);
 timeline=createTimeline(s.timelineId);checkpoint(label,'start');lastHistoryWrite=0;
}
function checkpoint(label,type='event'){
 recordCheckpoint(timeline,s,heading,label,type);historyDirty=true;
}
publicState(s);
if(s.timelineId){try{timeline=loadTimeline(localStorage.getItem(timelineKey),s);}catch{}}
if(!timeline)freshTimeline(timelineTime(s)>0?'History begins at this saved moment':'Battle begins');
else {const last=timeline.points.at(-1);if(JSON.stringify(s)!==last.state)checkpoint('Resumed saved battle','resume');}
function persistHistory(force=false){
 if(!historyDirty&&!force)return;
 if(!force&&performance.now()-lastHistoryWrite<1500)return;
 lastHistoryWrite=performance.now();
 try{localStorage.setItem(timelineKey,JSON.stringify(timeline));historyDirty=false;historyStorageOk=true;}
 catch{historyStorageOk=false;historyDirty=true;}
}
function periodicCheckpoint(){
 const last=timeline.points.at(-1),interval=s.kind==='siege'?300:60;
 if(!last||timelineTime(s)-last.at>=interval||s.result)checkpoint(s.result?'Battle concluded':'Automatic checkpoint',s.result?'end':'time');
}

function el(tag,cls,text){const node=document.createElement(tag);if(cls)node.className=cls;if(text!=null)node.textContent=text;return node;}
function reportClock(t){return (s.kind==='siege'||day(t)>1?'Day '+day(t)+' · ':'')+clock(t);}
function save(force=false){s.uiPaused=paused;try{localStorage.setItem(key,JSON.stringify(s));persistHistory(force);}catch{historyStorageOk=false;}}
function render(){const p=publicState(s);$('era').textContent=p.era+' · '+p.faction;$('title').textContent=p.scenario;$('objective').textContent=p.objective;updateClock();$('weather').textContent=p.weather;$('place').textContent=p.observation.place;$('guards').textContent=`${p.guards} bodyguards`; $('viewText').textContent=p.observation.view;$('fortSurvey').hidden=!p.stronghold;$('fortStatus').hidden=!p.stronghold;if(p.stronghold){const moat=p.stronghold.moat==='wet'?'Water-filled moat':p.stronghold.moat==='dry'?'Dry ditch':'No continuous moat';$('fortStatus').textContent=`${moat} · Gates ${p.stronghold.gates} · Stronghold survey available`;}$('pending').textContent=`${s.jobs.length} pending`;if($('knownPlaces'))$('knownPlaces').textContent='Known positions: '+Object.values(p.places).join(' · ');$('dispatchCount').textContent=`${s.reports.length} received`;$('aiMode').textContent=aiLoading?'AI · LOADING':aiFault?'AI · CHECK SETTINGS':browserAI?'BROWSER AI · READY':localModel?'OLLAMA · ENABLED':'BASIC · RULES';$('aiNotice').hidden=(!!browserAI||!!localModel)&&!aiFault; $('aiNoticeText').textContent=aiFault?'Local AI reported a problem. Supported orders still work; check AI settings to retry.':'Basic interpreter active. Ordinary orders and ledger questions work without AI; enable local AI for more unusual instructions.';$('openAi').disabled=aiLoading||busy;$('submitOrder').disabled=busy||!!s.result;$('newBattle').disabled=busy;$('restartBattle').disabled=busy;$('dispatchMarker').disabled=busy||!!s.result||!markerDestination(s,markerPoint(s,selectedMarker)).ok;$('resetTime').disabled=busy;$('rewindBattle').disabled=busy;$('rewindTime').disabled=busy;$('savedGames').disabled=busy;$('speed').disabled=!!s.result;$('pauseTime').disabled=!!s.result;$('speed').value=String(speed);$('pauseTime').textContent=paused?'Resume':'Pause';$('order').disabled=!!s.result;document.querySelectorAll('[data-wait]').forEach(b=>b.disabled=busy||!!s.result);$('endBattle').textContent=s.result?'After-action report':'End exercise';
 const list=$('dispatches');list.replaceChildren();for(const r of [...s.reports].reverse()){const item=el('article','parchment'), head=el('div','report-row');head.append(el('h4','',r.from),el('time','',reportClock(r.received)));item.append(head,el('p','',r.text),el('small','',`Received ${reportClock(r.received)}${r.observed!==r.received?' · Observed approximately '+reportClock(r.observed):''}`));if(r.place&&s.places[r.place]){const link=el('button','report-map-link','View reported place');link.type='button';link.onclick=()=>openPlanningMap(r.place);item.append(link);}list.append(item);}
 const roster=$('roster');roster.replaceChildren();let total=0;for(const v of p.units){total+=v.count;const c=el('article','unit');c.append(el('h4','',v.name),el('strong','',v.count.toLocaleString()),el('p','',`${s.places[v.place].name} · ${v.morale}`),el('p','',`${v.order}${v.detached?' · '+v.detached+' detached':''}${v.unarmed?' · '+v.unarmed+' unarmed':''} · ${reportClock(v.time)}`));roster.append(c);}$('total').textContent=`${total.toLocaleString()} reported · not a live count`;
 const r=$('resources');r.replaceChildren();for(const [k,v] of Object.entries(p.resources)){const row=el('div','resource');row.append(el('span','',stockName(k)[0].toUpperCase()+stockName(k).slice(1)),el('b','',v.toLocaleString()));r.append(row);}const w=el('div','resource');w.append(el('span','','Free workers'),el('b','',p.workersAvailable));r.append(w);if(s.kind==='siege'||['keep','siege'].includes(s.kind)){for(const [label,value] of [['Noncombatants inside walls',p.civiliansInside+'/'+p.refugeCapacity],['Covered spaces',p.shelter],['Housed under cover',p.shelteredCivilians],['In open courtyard',p.civiliansInside-p.shelteredCivilians],['Outside the walls',p.civilians-p.civiliansInside]]){const sh=el('div','resource');sh.append(el('span','',label),el('b','',String(value)));r.append(sh);}}
 const loc=$('stockLocations');loc.replaceChildren();for(const [resource,positions] of Object.entries(p.stockLocations)){const counts=Object.entries(positions).filter(([,n])=>n>0);if(!counts.length)continue;loc.append(el('p','stock-line',`${stockName(resource)}: ${counts.map(([id,n])=>`${n} at ${p.places[id]}`).join(' · ')}`));}const assemblies=$('assemblies');assemblies.replaceChildren();for(const a of p.packaged.slice(-12).reverse())assemblies.append(el('div','stock-line',`${a.quantity} ${a.resource} assembled in ${a.container} at ${p.places[a.place]}`));if(!p.packaged.length)assemblies.append(el('p','muted','No completed assemblies.'));const ds=$('detachmentList');ds.replaceChildren();$('detachmentSection').hidden=!p.detachments.length;for(const d of p.detachments){const item=el('div','job',`${d.title} · ${d.count} men · ${d.groups} group${d.groups!==1?'s':''}`);item.append(el('small','',`${d.status==='assembled'?'Assembled · await '+d.start:d.status==='away'?'On assignment; progress unknown':'Returned'} · ${d.mission}`));ds.append(item);}const act=$('activities');act.replaceChildren();for(const j of s.jobs){const n=el('div','job',j.description);n.append(el('small','',j.acknowledged?'Officer acknowledged · awaiting completion':'Dispatched · awaiting confirmation'));act.append(n);}if(!s.jobs.length)act.append(el('p','muted','No outstanding orders.'));draw();if($('mapDialog').open)drawPlanningChart();save();}
function updateClock(){$('clock').textContent=elapsedClock(s);$('localTime').textContent='Local time · '+liveClock(s);}
let lastScene='';function draw(){const p=publicState(s),h=s.time%1440/60,light=h<5||h>=19?'night':h<7||h>=17?'dawn':'day',signature=[s.kind,s.seed,s.commander,heading,light,s.weather,p.stronghold?.moat,p.stronghold?.gates,p.observation.stage,p.units.filter(v=>v.place===s.commander&&v.count>0).map(v=>v.id).join(',')].join('|');if(signature===lastScene)return;lastScene=signature;const m=drawScene($('scene'),{kind:s.kind,seed:s.seed,time:s.time,...p},heading);$('bearing').textContent=m.bearing+' · '+(heading===0?'Facing approach':heading===4?'Looking behind':'Looking '+(heading<4?'right':'left'));$('scene').setAttribute('aria-label',p.observation.view+' Facing '+m.bearing+'.');}
function beginFresh(next){lastScene='';s=next;resetMapUI();heading=0;speed=1;paused=true;freshTimeline();lastTick=performance.now();$('timeStatus').textContent='At the start of the exercise. Read the opening reports, then press Resume or choose a speed.';$('feedback').textContent='';$('order').value='';render();save(true);}
async function submit(raw){
 if(busy||s.result||!raw.trim())return;
 checkpoint('Before order: '+raw.trim(),'before-order');busy=true;render();$('feedback').textContent='Order received. Preparing for dispatch…';
 let model=null;
 if(browserAI)model=(order,state)=>browserAI.interpret(order,state);
 else if(localModel)model=async(order,state)=>{const response=await fetch('/api/interpret',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({model:localModel,order,state,schema:commandSchema}),signal:AbortSignal.timeout(90000)});if(!response.ok)throw Error('Ollama interpreter unavailable (HTTP '+response.status+').');return response.json();};
 try{
  const result=await routeOrder(s,raw,model,()=>{checkpoint('Order received by clerk','receipt');render();$('feedback').textContent='Order received by the clerk. Interpreting locally…';});
  if(result.aiError){aiFault=result.aiError;$('browserAiStatus').textContent='Last AI error: '+aiFault;if(browserAI?.isClosed?.())stopBrowserAI();}
  else if(result.source==='ai'){aiFault='';$('browserAiStatus').textContent='Local AI is ready.';}
  $('feedback').textContent=result.message;
  if(result.ok)$('order').value='';
  else if(result.aiError)$('feedback').textContent+=' Your original order remains in the box. See AI settings for details.';
 }catch(e){$('feedback').textContent='Order not dispatched: '+errorDetail(e)+'. Your original order remains in the box.';}
 finally{busy=false;checkpoint('After order: '+raw.trim(),'after-order');render();save(true);if(s.result)showDebrief();}
}
$('orderForm').addEventListener('submit',ev=>{ev.preventDefault();submit($('order').value);});$('speed').onchange=()=>{speed=Number($('speed').value);paused=false;lastTick=performance.now();$('timeStatus').textContent=speed===1?'Real time.':'Accelerating; reports of enemy activity will return you to real time.';render();};$('pauseTime').onclick=()=>{paused=!paused;lastTick=performance.now();$('timeStatus').textContent=paused?'Time paused.':'Time resumed.';render();};$('lookL').onclick=()=>{heading=(heading+7)%8;draw();checkpoint('Changed viewing direction','view');save();};$('lookR').onclick=()=>{heading=(heading+1)%8;draw();checkpoint('Changed viewing direction','view');save();};$('newBattle').onclick=()=>$('battleDialog').showModal();function resetCurrentBattle(){if(busy)return;if(confirm('Reset this same battle to elapsed 00:00:00? Current progress and its rewind history will be discarded. Named saves will remain.'))beginFresh(restartBattle(s));}
$('restartBattle').onclick=resetCurrentBattle;$('resetTime').onclick=resetCurrentBattle;
function showRewindSelection(){
 const now=timelineTime(s),points=checkpointMetadata(timeline),first=points[0];
 const chosen=rewindSelection,point=chosen?.kind==='point'?getCheckpoint(timeline,chosen.id):null;
 const at=point?.at??chosen?.at;
 $('rewindTarget').textContent=Number.isFinite(at)?formatElapsed(at):'No earlier point';
 $('rewindStatus').textContent=point?point.label:Number.isFinite(at)?'Restore simulation to elapsed '+formatElapsed(at)+'.':'History starts here. Advance time or issue an order to create rewind points.';
 $('restoreRewind').disabled=!chosen||!Number.isFinite(at)||at>now+1e-7||!first;
 if(chosen?.kind==='point')$('rewindCheckpoint').value=String(chosen.id);else $('rewindCheckpoint').value='';
 if(Number.isFinite(at))$('rewindSlider').value=String(Math.floor(at));
}
function selectRewindTime(at){
 const now=timelineTime(s),first=timeline.points[0];at=Math.max(0,Math.floor(at));
 if(!first||at<first.at-1e-7||at>=now)return;
 rewindSelection={kind:'time',at};showRewindSelection();
}
function selectRewindPoint(id){
 const point=getCheckpoint(timeline,id);if(!point)return;
 rewindSelection={kind:'point',id:point.id,at:point.at};showRewindSelection();
}
function openRewind(){
 if(busy)return;
 paused=true;lastTick=performance.now();$('timeStatus').textContent='Time paused for rewind.';render();save(true);
 const now=timelineTime(s),points=checkpointMetadata(timeline),first=points[0],previous=points.filter(p=>p.at<now-1e-7||p.type==='before-order'||p.type==='before-end').at(-1);
 $('rewindCurrent').textContent='Current elapsed time: '+formatElapsed(now);
 $('rewindEarliest').textContent='Earliest retained: '+formatElapsed(first?.at??now);
 $('rewindLatest').textContent=formatElapsed(now);
 const slider=$('rewindSlider');slider.min=String(Math.ceil(first?.at??now));slider.max=String(Math.max(Math.ceil(first?.at??now),Math.ceil(now)-1));slider.disabled=Math.ceil(first?.at??now)>Math.ceil(now)-1;
 const select=$('rewindCheckpoint');select.replaceChildren();const placeholder=el('option','','Choose a checkpoint…');placeholder.value='';select.append(placeholder);
 for(const p of [...points].reverse()){const opt=el('option','',formatElapsed(p.at)+' · '+p.label);opt.value=String(p.id);select.append(opt);}
 for(const b of document.querySelectorAll('[data-rewind]'))b.disabled=!first||now-Number(b.dataset.rewind)<Math.ceil(first.at);
 $('beforeLastOrder').disabled=!points.some(p=>p.type==='before-order');
 rewindSelection=previous?{kind:'point',id:previous.id,at:previous.at}:first&&Math.floor(now)>Math.ceil(first.at)?{kind:'time',at:Math.floor(now)-1}:null;
 showRewindSelection();
 if(!historyStorageOk)$('rewindStatus').textContent+=' Browser storage is limited; these checkpoints may not survive a reload.';
 $('rewindDialog').showModal();
}
$('rewindBattle').onclick=openRewind;$('rewindTime').onclick=openRewind;$('closeRewind').onclick=()=>$('rewindDialog').close();
$('rewindSlider').oninput=()=>selectRewindTime(Number($('rewindSlider').value));
$('rewindCheckpoint').onchange=()=>{if($('rewindCheckpoint').value)selectRewindPoint($('rewindCheckpoint').value);};
for(const b of document.querySelectorAll('[data-rewind]'))b.onclick=()=>selectRewindTime(timelineTime(s)-Number(b.dataset.rewind));
$('beforeLastOrder').onclick=()=>{const p=timeline.points.filter(p=>p.type==='before-order').at(-1);if(p)selectRewindPoint(p.id);};
$('restoreRewind').onclick=()=>{
 if(busy||!rewindSelection)return;
 const restored=rewindSelection.kind==='point'?restoreCheckpoint(timeline,rewindSelection.id):restoreTime(timeline,rewindSelection.at);
 if(!restored){$('rewindStatus').textContent='That moment could not be reconstructed. Choose a retained checkpoint.';return;}
 s=restored.state;heading=restored.heading;speed=1;paused=true;lastTick=performance.now();lastScene='';resetMapUI();$('order').value='';$('feedback').textContent='';
 if($('debriefDialog').open)$('debriefDialog').close();$('rewindDialog').close();
 checkpoint('Restored timeline','restore');$('timeStatus').textContent='Rewound to '+formatElapsed(restored.at)+'. Paused; resume when ready.';render();save(true);
};
for(const option of [{id:'random',title:'Random situation',era:'Any supported historical battle type'},...scenarioOptions]){const label=el('label','scenario-option');const input=document.createElement('input');input.type='radio';input.name='scenario';input.value=option.id;input.checked=option.id==='random';const typeNames={keep:'Keep defence',field:'Field battle',ancient:'Marching column',siege:'Prolonged siege',random:'Random situation'};const text=el('span','',option.id==='random'?option.title:typeNames[option.id]+' — '+option.title);text.append(el('small','',option.era));label.append(input,text);$('scenarios').append(label);}$('startBattle').onclick=()=>{let selected=document.querySelector('input[name=scenario]:checked').value;let seed=$('seed').value;const actualSeed=seed===''?Date.now()>>>0:Number(seed)>>>0;if(selected==='random')selected=scenarioOptions[actualSeed%scenarioOptions.length].id;const next=newBattle(selected,actualSeed);if(selected==='siege'){const days=Number($('siegeDays').value);next.deadline=next.started+days*1440;next.objective=`Hold the keep for ${days} days, when relief is expected.`;} $('battleDialog').close();beginFresh(next);};$('fortSurvey').onclick=()=>{const d=publicState(s).stronghold;if(!d)return;$('fortTitle').textContent=d.title;const plan=$('fortPlan');plan.replaceChildren();plan.dataset.moat=d.moat;const cells=[['chapel','great_hall','infirmary'],['workshop','courtyard','storehouse'],['barracks','gate','stables']];const cap=el('div','plan-caption',`Known interior · schematic, not to scale · ${d.moat==='wet'?'water-filled moat':d.moat==='dry'?'dry outer ditch':'no continuous moat'}`);plan.append(cap);const labels=el('div','plan-grid');for(const row of cells)for(const id of row){const p=d.places.find(x=>x.id===id);const cell=el('div',id==='courtyard'?'plan-cell courtyard':'plan-cell',p?.name||id);if(id===s.commander)cell.append(el('small','','Your position'));if(id==='gate')cell.append(el('small','',`Gates ${d.gates}`));labels.append(cell);}plan.append(labels,el('div','plan-caption','Wall-walk and watchtower overlook the approaches; village lies outside the enclosure.'));const features=$('fortFeatures');features.replaceChildren();for(const f of d.features){const div=el('section','fort-feature');div.append(el('h3','',f.label),el('p','',f.text));features.append(div);}const list=$('fortPlaces');list.replaceChildren();for(const p of d.places){const item=el('div','fort-place');item.append(el('strong','',p.name+(p.id===s.commander?' (your position)':'')),el('p','',p.description));list.append(item);}$('fortDialog').showModal();};$('closeFort').onclick=()=>$('fortDialog').close();
function getSlots(){try{return JSON.parse(localStorage.getItem(slotsKey)||'[]').filter(x=>x.state?.version===VERSION);}catch{return [];}}function renderSlots(){let list=$('saveList');list.replaceChildren();const slots=getSlots();if(!slots.length)list.append(el('p','muted','No named saves yet.'));for(const slot of slots){const box=el('div','save-row');const label=el('div');label.append(el('strong','',slot.name),el('small','',`${slot.state.title} · Day ${day(slot.state.time)} · ${clock(slot.state.time)}`));const b=el('button','','Load');b.type='button';b.onclick=()=>{if(!confirm('Load this saved battle? Your current unsaved progress will be replaced.'))return;s=structuredClone(slot.state);lastScene='';resetMapUI();speed=1;paused=true;lastTick=performance.now();heading=0;freshTimeline('Loaded named save');$('saveDialog').close();$('timeStatus').textContent='Loaded save. Paused until you resume.';render();save(true);};box.append(label,b);list.append(box);}}$('savedGames').onclick=()=>{$('saveName').value=s.title+' — Day '+day(s.time)+' '+clock(s.time);$('saveStatus').textContent='';renderSlots();$('saveDialog').showModal();};$('saveNow').onclick=()=>{const name=$('saveName').value.trim();if(!name){$('saveStatus').textContent='Enter a save name.';return;}let slots=getSlots();if(slots.some(x=>x.name===name)&&!confirm('Replace the existing save with this name?'))return;slots=slots.filter(x=>x.name!==name);slots.unshift({name,state:structuredClone(s)});try{localStorage.setItem(slotsKey,JSON.stringify(slots));$('saveStatus').textContent='Battle saved.';renderSlots();}catch{$('saveStatus').textContent='Browser storage is full or unavailable.';}};$('closeSaves').onclick=()=>$('saveDialog').close();$('settings').onclick=()=>{$('modelName').value=localModel;$('aiDialog').showModal();};$('openAi').onclick=$('settings').onclick;for(const m of browserModels){const o=el('option','',m.name);o.value=m.id;$('browserModel').append(o);}function stopBrowserAI(){if(browserAI){browserAI.close();browserAI=null;}}$('disableAi').onclick=()=>{if(aiLoading||busy)return;stopBrowserAI();localModel='';aiFault='';$('aiStatus').textContent='Basic interpreter enabled.';$('browserAiStatus').textContent='Browser AI disabled.';render();};$('enableBrowserAi').onclick=async()=>{if(aiLoading||busy)return;aiLoading=true;aiFault='';stopBrowserAI();localModel='';$('enableBrowserAi').disabled=true;$('disableAi').disabled=true;$('enableAi').disabled=true;$('aiProgress').hidden=false;$('aiProgress').value=0;$('browserAiStatus').textContent='Checking browser compatibility…';render();try{browserAI=await makeBrowserAI($('browserModel').value,p=>{$('aiProgress').value=Math.max(0,Math.min(1,p.progress||0));$('browserAiStatus').textContent=p.text||'Loading local model…';});$('aiProgress').value=1;$('browserAiStatus').textContent='Local browser AI is ready. Close this window and issue your orders.';}catch(e){aiFault=errorDetail(e);$('browserAiStatus').textContent='AI activation failed: '+aiFault;$('aiProgress').hidden=true;}finally{aiLoading=false;$('enableBrowserAi').disabled=false;$('disableAi').disabled=false;$('enableAi').disabled=false;render();}};$('enableAi').onclick=async()=>{if(aiLoading||busy)return;const model=$('modelName').value.trim();if(!model){$('aiStatus').textContent='Enter the name of an installed model.';return;}try{const r=await fetch('/api/models',{signal:AbortSignal.timeout(5000)});if(!r.ok)throw Error();let d=await r.json();if(!d.models.some(x=>x===model||x===model+':latest'))throw Error('Model not found. Installed: '+d.models.join(', '));stopBrowserAI();localModel=model;aiFault='';$('aiStatus').textContent='Connected to your locally installed model. No cloud calls.';render();}catch(e){$('aiStatus').textContent=e.message?.startsWith('Model not')?e.message:'Local server not detected. Run python server.py on your computer or use browser AI.';}};
// Map annotations belong to the saved battle. The canvas is a known-terrain
// chart, not a second simulation or an omniscient view of the enemy.
let mapView='fort',mapMode='mark',selectedMarker=null,reportHighlight=null,activeChart=null,chartTransform=null,lastChart='';
function resetMapUI(){mapView=isFortChart(s.kind)?'fort':'terrain';mapMode='mark';selectedMarker=null;reportHighlight=null;lastChart='';}
function mapMessage(message){$('mapStatus').textContent=message;}
function drawPlanningChart(force=false){
 const p=publicState(s);
 activeChart=knownChart({kind:s.kind,seed:s.seed,...p},mapView);
 const marks=ensureMap(s),signature=JSON.stringify([s.kind,s.seed,mapView,s.commander,p.stronghold?.moat,p.stronghold?.gates,marks,selectedMarker,reportHighlight]);
 if(!force&&signature===lastChart)return;
 lastChart=signature;chartTransform=drawMap($('commandMap'),activeChart,marks,selectedMarker,reportHighlight);
 $('commandMap').setAttribute('aria-label','Approximate '+(mapView==='fort'?'fortress':'terrain')+' chart. Your current position: '+p.observation.place+'. '+marks.length+' planning markings. No hidden enemy positions are shown.');
}
function fillPlacePicker(node,selected,allowBlank=false){
 node.replaceChildren();if(allowBlank){const opt=el('option','','Use plotted position');opt.value='';node.append(opt);}
 for(const [id,p] of Object.entries(s.places)){if(p.plot)continue;const opt=el('option','',p.name);opt.value=id;node.append(opt);}
 if(selected&&s.places[selected])node.value=selected;else if(allowBlank)node.value='';
}
function refreshMapUI(){
 const fort=isFortChart(s.kind),marks=ensureMap(s),selected=markerPoint(s,selectedMarker);
 $('mapFort').hidden=!fort;$('mapTerrain').textContent=fort?'Surroundings':'Field sketch';
 for(const [id,match] of [['mapFort',mapView==='fort'],['mapTerrain',mapView==='terrain'],['mapSelect',mapMode==='select'],['mapMark',mapMode==='mark'],['mapErase',mapMode==='erase']])$(id).setAttribute('aria-pressed',String(match));
 fillPlacePicker($('mapDestination'),$('mapDestination').value||s.commander);
 const list=$('markerList');list.replaceChildren();
 if(!marks.length)list.append(el('p','muted','No markings yet. Click the chart or mark a known position.'));
 for(const a of marks){
  const row=el('div','marker-item'),button=el('button','',a.id+' · '+a.label);button.type='button';button.setAttribute('aria-pressed',String(a.id===selectedMarker));button.append(el('small','',a.place&&s.places[a.place]?'Linked to '+s.places[a.place].name:markerDestination(s,a).ok?'Plotted destination':'Planning note · inaccessible ground'));button.onclick=()=>{selectedMarker=a.id;if(isFortChart(s.kind))mapView=(a.x>=-64&&a.x<=64&&a.z>=-48&&a.z<=52)?'fort':'terrain';refreshMapUI();mapMessage('Selected '+a.id+'. Write an order for this position, rename it, or erase it.');};
  const erase=el('button','','×');erase.type='button';erase.setAttribute('aria-label','Erase marker '+a.id);erase.onclick=()=>{removeMarker(s,a.id);checkpoint('Erased map marker '+a.id,'map');if(selectedMarker===a.id)selectedMarker=null;mapMessage(a.id+' erased.');refreshMapUI();};row.append(button,erase);list.append(row);
 }
 $('markerEditor').hidden=!selected;$('clearMarkers').disabled=!marks.length;
 if(selected){
  $('markerLabel').value=selected.label;fillPlacePicker($('markerPlace'),selected.place,true);
  const dest=markerDestination(s,selected);$('insertMarker').disabled=!dest.ok;$('dispatchMarker').disabled=!dest.ok||busy||!!s.result;
  $('markerTargetStatus').textContent=dest.ok?(dest.linked?'Orders go to '+dest.name+'.':'Orders go to the plotted point on the chart.'):dest.reason;
  $('markerOrder').value=selected.command||'';updateMarkerPreview();
 }
 drawPlanningChart(true);save();
}
function openPlanningMap(place=null){
 const fort=isFortChart(s.kind);reportHighlight=place&&s.places[place]?place:null;const destination=s.places[place||s.commander],outside=destination?.plot?(destination.plot.x<-64||destination.plot.x>64||destination.plot.z<-48||destination.plot.z>52):place==='village'||(!place&&s.commander==='village');mapView=fort&&outside?'terrain':fort?'fort':'terrain';mapMode='mark';lastChart='';
 if(!$('mapDialog').open)$('mapDialog').showModal();
 refreshMapUI();
 mapMessage(reportHighlight?'Reported place: '+s.places[reportHighlight].name+'. This locates only the known report location, not the enemy.':'Click the chart to mark a destination; select it to write an attached order.');
}
$('openMap').onclick=()=>openPlanningMap();$('closeMap').onclick=()=>$('mapDialog').close();
$('mapFort').onclick=()=>{mapView='fort';refreshMapUI();};
$('mapTerrain').onclick=()=>{mapView='terrain';refreshMapUI();};
for(const [id,mode,text] of [['mapSelect','select','Click a marker or a known position to select it.'],['mapMark','mark','Click to place a destination marker; a mark near a landmark links to it.'],['mapErase','erase','Click a marker to erase it. Other chart information is unchanged.']])$(id).onclick=()=>{mapMode=mode;refreshMapUI();mapMessage(text);};
function markAt(x,z,place=null){
 const a=addMarker(s,mapView,x,z,place);if(!a){mapMessage('That point is outside the chart or the marking limit has been reached.');return;}
 selectedMarker=a.id;checkpoint('Placed map marker '+a.id,'map');refreshMapUI();mapMessage(a.id+' added'+(a.place?' · linked to '+s.places[a.place].name:(markerDestination(s,a).ok?' · plotted destination; write your order in the marker panel':' · '+markerDestination(s,a).reason))+'.');
}
$('commandMap').addEventListener('click',event=>{
 if(!chartTransform||!activeChart)return;
 const canvas=$('commandMap'),r=canvas.getBoundingClientRect(),px=(event.clientX-r.left)*canvas.width/r.width,py=(event.clientY-r.top)*canvas.height/r.height;
 const dist=(x,z)=>{const [u,v]=chartTransform.toPixel(x,z);return Math.hypot(u-px,v-py);};
 const mark=ensureMap(s).map(a=>({a,d:dist(a.x,a.z)})).sort((a,b)=>a.d-b.d)[0];
 const named=activeChart.places.filter(p=>!p.plotted&&!(isFortChart(s.kind)&&mapView==='terrain'&&!['courtyard','gate','wall','tower','village'].includes(p.id))).map(p=>({p,d:dist(p.x,p.z)})).sort((a,b)=>a.d-b.d)[0];
 if(mapMode==='erase'){if(mark?.d<23){removeMarker(s,mark.a.id);checkpoint('Erased map marker '+mark.a.id,'map');if(selectedMarker===mark.a.id)selectedMarker=null;mapMessage(mark.a.id+' erased.');refreshMapUI();}else mapMessage('Click directly on a marking to erase it.');return;}
 if(mark?.d<18){selectedMarker=mark.a.id;refreshMapUI();mapMessage('Selected '+mark.a.id+'.');return;}
 if(mapMode==='select'){if(named?.d<25){$('mapDestination').value=named.p.id;reportHighlight=named.p.id;drawPlanningChart(true);mapMessage('Known position: '+named.p.name+'. Use Mark position to create a destination marker.');}else mapMessage('Select a named position or an existing marker.');return;}
 const world=chartTransform.toWorld(px,py);markAt(world.x,world.z,named?.d<22?named.p.id:null);
});
$('markDestination').onclick=()=>{
 const id=$('mapDestination').value;const p=activeChart?.places.find(x=>x.id===id);
 if(!p)return;
 if(isFortChart(s.kind))mapView=id==='village'?'terrain':'fort';
 markAt(p.x,p.z,id);
};
$('markerLabel').onchange=()=>{const a=markerPoint(s,selectedMarker);if(a){a.label=$('markerLabel').value.trim()||'Planning mark';checkpoint('Renamed map marker '+a.id,'map');refreshMapUI();}};
$('markerPlace').onchange=()=>{const a=markerPoint(s,selectedMarker),value=$('markerPlace').value;if(a){a.place=s.places[value]?value:null;checkpoint('Changed map destination '+a.id,'map');refreshMapUI();mapMessage(a.place?a.id+' now refers to '+s.places[a.place].name+'.':a.id+' now refers to its plotted position.');}};
function updateMarkerPreview(){const a=markerPoint(s,selectedMarker),raw=$('markerOrder').value.trim();$('markerOrderPreview').textContent=a&&raw?'To dispatch: '+attachMarkerOrder(raw,a.id):'';}
$('markerOrder').oninput=updateMarkerPreview;
$('markerOrder').onchange=()=>{
 const a=markerPoint(s,selectedMarker);if(!a)return;
 a.command=$('markerOrder').value.slice(0,4000);checkpoint('Attached order to '+a.id,'map');save(true);
};
$('dispatchMarker').onclick=()=>{
 const a=markerPoint(s,selectedMarker),dest=markerDestination(s,a);if(!a||!dest.ok||busy||s.result)return;
 const draft=$('markerOrder').value.trim();if(!draft){mapMessage('Write the order you want delivered to this marker.');return;}
 a.command=draft.slice(0,4000);checkpoint('Attached order to '+a.id,'map');
 const raw=attachMarkerOrder(a.command,a.id);$('order').value=raw;$('mapDialog').close();submit(raw);
};
$('deleteMarker').onclick=()=>{if(selectedMarker){removeMarker(s,selectedMarker);checkpoint('Erased map marker '+selectedMarker,'map');mapMessage(selectedMarker+' erased.');selectedMarker=null;refreshMapUI();}};
$('clearMarkers').onclick=()=>{if(!ensureMap(s).length)return;if(!confirm('Erase all your planning markings on this battle chart?'))return;s.mapAnnotations=[];checkpoint('Cleared map markings','map');selectedMarker=null;refreshMapUI();mapMessage('All your planning markings have been erased.');};
$('insertMarker').onclick=()=>{const a=markerPoint(s,selectedMarker);const d=markerDestination(s,a);if(!d.ok)return;const input=$('order'),reference='marker '+a.id;const start=input.selectionStart??input.value.length,end=input.selectionEnd??start;const prefix=input.value.slice(0,start),suffix=input.value.slice(end);input.value=prefix+(prefix&&!/\s$/.test(prefix)?' ':'')+reference+(suffix&&!/^\s/.test(suffix)?' ':'')+suffix;$('mapDialog').close();input.focus();$('feedback').textContent='Marker '+a.id+' refers to '+d.name+'. Write the rest of your order, then dispatch it.';};
function showDebrief(){const d=debrief(s);if(!d)return;const a=$('debrief');a.replaceChildren(el('h3','',d.outcome),el('p','',d.reason));const dl=el('dl');for(const [k,v] of Object.entries({'Elapsed time':d.elapsed+' minutes','Initial own strength':d.initial,'Own remaining strength':d.remaining,'Volunteers enrolled':d.recruited,'Enemy initial strength':d.enemyInitial,'Enemy remaining strength':d.enemyRemaining,'Enemy disposition':d.enemyDisposition,'Orders issued':d.orders,'Civilian confidence':d.civilianConfidence+'/100'}))dl.append(el('dt','',k),el('dd','',v));a.append(dl);const ul=el('ul');for(const n of d.notes)ul.append(el('li','',n));a.append(ul);if(!$('debriefDialog').open)$('debriefDialog').showModal();}$('endBattle').onclick=()=>{if(!s.result){if(!confirm('End this standalone exercise and reveal the after-action report?'))return;checkpoint('Before ending exercise','before-end');applyActions(s,[{type:'end'}],'End exercise');checkpoint('Exercise ended','end');render();save(true);}showDebrief();};$('closeDebrief').onclick=()=>$('debriefDialog').close();$('rewindDebrief').onclick=()=>{$('debriefDialog').close();openRewind();};if(paused)$('timeStatus').textContent=timelineTime(s)>0?'Loaded battle paused at its saved time.':'At the start of the exercise. Read the opening reports, then press Resume or choose a speed.';render();save(true);setInterval(()=>{const now=performance.now();const elapsed=(now-lastTick)/1000;lastTick=now;if(paused||s.result)return;const previous=s.time;const previousPlace=s.commander;const wasFinished=!!s.result;const out=advanceRealtime(s,Math.min(elapsed,3600),speed);if(s.commander!==previousPlace)heading=0;periodicCheckpoint();if(out.interrupted){speed=1;$('timeStatus').textContent='Acceleration interrupted: '+out.reason;render();}else if(s.time!==previous||s.result){render();}else{updateClock();}if(!wasFinished&&s.result){speed=1;render();showDebrief();}},250);window.addEventListener('pagehide',()=>save(true));
