import test from 'node:test';import assert from 'node:assert/strict';import {newBattle,publicState,observation,interpretRules,applyActions,advance,debrief} from './engine.mjs';
test('all scenarios reproducible, no enemy truth in model context',()=>{for(const kind of ['keep','field','ancient']){let a=newBattle(kind,42),b=newBattle(kind,42);assert.deepEqual(a,b);let p=publicState(a);assert.ok(!('enemy' in p));assert.equal(p.result,null);assert.equal(observation(a).visible,false);assert.equal(debrief(a),null);}});
test('improvised arms consume materials, reserve labour, and finish only after delay',()=>{let s=newBattle('keep',42),i=s.units.find(v=>v.id==='levy').unarmed;let a=interpretRules(s,'Gather every broomstick in the fortification and from the peasantry and make ramshackle spears');assert.equal(a[0].kind,'improvised_arms');assert.equal(a[0].civilian,true);assert.ok(applyActions(s,a,'broomstick order').ok);assert.equal(s.units.find(v=>v.id==='levy').unarmed,i);assert.ok(s.workersBusy>0);assert.ok(s.resources.handles<145);assert.ok(s.resources.iron>=0);advance(s,60);assert.ok(s.units.find(v=>v.id==='levy').unarmed<i);assert.equal(s.workersBusy,0);assert.ok(s.reports.some(r=>r.from==='Master craftsman'));});
test('movement and scouts require elapsed time',()=>{let s=newBattle('keep',42);assert.ok(applyActions(s,interpretRules(s,'I will go to the watchtower with my bodyguards')).ok);assert.equal(s.commander,'courtyard');advance(s,8);assert.equal(s.commander,'tower');let n=s.reports.length;applyActions(s,interpretRules(s,'Send scouts towards the village'));assert.equal(s.reports.length,n+1);assert.equal(s.reports.at(-1).from,'Order clerk');assert.match(s.reports.at(-1).text,/Acknowledged/);advance(s,25);assert.ok(s.reports.some(r=>r.from==='Returned scout'&&r.received>r.observed));});
test('muster does not update merely because hidden casualties occur',()=>{let s=newBattle('keep',4);let before=structuredClone(s.known);advance(s,100);assert.deepEqual(s.known,before);});
test('unsupported actions cannot invent new items or move to imaginary places',()=>{let s=newBattle('field',2),t=s.time;assert.equal(applyActions(s,[{type:'move_commander',place:'moon'},{type:'magic'}]).ok,false);assert.equal(s.time,t);assert.equal(s.commander,'ridge');});
test('deadline or early end unlocks debrief',()=>{let s=newBattle('ancient',1);applyActions(s,[{type:'end'}]);assert.equal(debrief(s).outcome,'Battle abandoned');assert.equal(applyActions(s,[{type:'wait',minutes:15}]).ok,false);});
test('stores never go negative even if model asks for enormous project',()=>{let s=newBattle('keep',4);for(let n=0;n<20;n++){applyActions(s,[{type:'project',kind:'improvised_arms',quantity:999,civilian:true}]);advance(s,10);}assert.ok(Object.values(s.resources).every(x=>x>=0));});
test('multiple clearly independent orders can be parsed together',()=>{const s=newBattle('keep',42);const actions=interpretRules(s,'Order the levies to rest and summon the quartermaster for a report.');assert.equal(actions.length,2);assert.equal(actions[0].type,'assign');assert.equal(actions[1].type,'inspect');assert.ok(applyActions(s,actions,'Compound order').ok);});
test('realtime progresses fractions of a minute and a new battle does not skip time on dispatch',async()=>{const {advanceRealtime}=await import('./engine.mjs');const s=newBattle('keep',42);const start=s.time;applyActions(s,interpretRules(s,'Send scouts towards the village'));assert.equal(s.time,start);advanceRealtime(s,30,1);assert.equal(s.time,start);assert.equal(s.second,30);advanceRealtime(s,30,1);assert.equal(s.time,start+1);assert.equal(s.second,0);});
test('siege fast-forward stops at the precise minute of an observed enemy report',async()=>{const {advanceRealtime}=await import('./engine.mjs');const s=newBattle('siege',42);const expected=s.enemy.next;const out=advanceRealtime(s,1,86400);assert.equal(out.interrupted,true);assert.equal(s.time,expected);assert.equal(s.second,0);assert.ok(s.reports.some(r=>r.from==='Lookout'));assert.ok(s.deadline-s.started>=60*1440);});
test('prolonged siege supplies are consumed as days pass',async()=>{const {advanceRealtime}=await import('./engine.mjs');const s=newBattle('siege',42);const food=s.resources.food;s.enemy.next=s.time+7*1440;const start=s.time;advanceRealtime(s,1,86400);assert.equal(s.time,start+1440);assert.ok(s.resources.food<food);});
test('generic initiative consumes declared materials, labour and elapsed time; rejects impossible resources',()=>{let s=newBattle('siege',2),before=s.resources.cloth;const good={type:'initiative',title:'Prepare shelter for villagers',intent:'shelter',difficulty:'medium',minutes:30,workers:4,materials:{cloth:6,wood:4},place:'courtyard'};assert.equal(applyActions(s,[good]).ok,true);assert.equal(s.resources.cloth,before-6);assert.equal(s.workersBusy,4);assert.equal(applyActions(s,[{...good,materials:{magic:1}}]).ok,false);advance(s,30);assert.equal(s.workersBusy,0);assert.ok(s.reports.some(r=>r.from==='Officer responsible'));});
test('the reported oil order uses general stock, containers, location and delayed completion',async()=>{const {ensureInventory}=await import('./engine.mjs');const s=newBattle('keep',42);ensureInventory(s);const oil=s.resources.oil,pots=s.resources.pots;const order='Collect all the oil into pots in the courtyard.';const actions=interpretRules(s,order);assert.deepEqual(actions,[{type:'gather',resource:'oil',quantity:'all',place:'courtyard',container:'pots'}]);assert.ok(applyActions(s,actions,order).ok);const n=Math.min(oil,pots);assert.equal(s.resources.oil,oil-n);assert.equal(s.resources.pots,pots-n);assert.ok(s.jobs.some(j=>j.type==='gather'));assert.equal(s.packaged.length,0);advance(s,35);assert.equal(s.resources.oil,oil);assert.equal(s.stockLocations.oil.courtyard,n);assert.equal(s.packaged[0].quantity,n);});
test('ordinary supplies and other containers are also movable, and nonexistent material is refused',async()=>{const {ensureInventory}=await import('./engine.mjs');const s=newBattle('keep',3);ensureInventory(s);const a=interpretRules(s,'Gather all grain into sacks in the gatehouse.');assert.equal(a[0].type,'gather');assert.equal(a[0].resource,'grain');assert.equal(a[0].container,'sacks');assert.equal(a[0].place,'gate');assert.ok(applyActions(s,a).ok);assert.equal(applyActions(s,[{type:'gather',resource:'unobtainium',place:'gate',quantity:'all'}]).ok,false);advance(s,45);assert.ok(s.stockLocations.grain.gate>0);});
test('local model parser accepts structured plans and excludes hidden enemy state',async()=>{const {decodeReply,promptFor}=await import('./local-ai.mjs');const s=newBattle('keep',8);const state=publicState(s);const reply=decodeReply('{"actions":[{"type":"gather","resource":"oil","quantity":"all","place":"courtyard","container":"pots"}],"clarification":""}');assert.equal(reply.actions[0].resource,'oil');assert.throws(()=>decodeReply('no JSON'));assert.throws(()=>decodeReply('{"foo":"bar"}'));const msg=JSON.parse(promptFor('Collect supplies.',state)[1].content);assert.equal(msg.known.enemy,undefined);assert.equal(msg.known.resources.oil,state.resources.oil);});
test('stronghold survey exposes owned physical features and facilities but no hidden enemy information',async()=>{const {strongholdSurvey}=await import('./engine.mjs');const variants=new Set();for(let seed=0;seed<3;seed++){const s=newBattle('siege',seed);const survey=strongholdSurvey(s);variants.add(survey.moat);assert.ok(survey.features.some(f=>f.label==='Water supply'));assert.ok(survey.places.some(p=>p.id==='workshop'));assert.ok(survey.places.some(p=>p.id==='well'));assert.equal(survey.enemy,undefined);}assert.equal(variants.size,3);assert.equal(strongholdSurvey(newBattle('field',42)),null);});
test('compound recruitment order preserves four volunteers, pairs, rendezvous, deadline, nighttime condition, and independent gates order',async()=>{const {strongholdSurvey}=await import('./engine.mjs');const s=newBattle('siege',42);const raw='Find 4 volunteers from the Men-at-arms who will cover themselves in soot and split into pairs of two. During the cover of night, they will go out and scout out our foe. Bring them to me as soon as you find all 4. You have an hour. In the meantime, close all the gates.';const a=interpretRules(s,raw);assert.equal(a.length,2);assert.equal(a[0].count,4);assert.equal(a[0].groupSize,2);assert.equal(a[0].start,'night');assert.equal(a[0].deadlineMinutes,60);assert.equal(a[0].rendezvous,'commander');assert.equal(a[1].type,'site_control');assert.ok(applyActions(s,a).ok);advance(s,60);assert.equal(s.detachments[0].count,4);assert.equal(s.detachments[0].groups,2);assert.equal(s.detachments[0].status,'assembled');assert.equal(s.units.find(v=>v.id==='men').detached,4);assert.equal(strongholdSurvey(s).gates,'closed');assert.equal(s.jobs.find(j=>j.type==='detachment_depart').due,1080);});
test('closing or opening a gate changes its known state only after an officer has executed the order',async()=>{const {strongholdSurvey}=await import('./engine.mjs');const s=newBattle('keep',11);assert.equal(strongholdSurvey(s).gates,'open');assert.ok(applyActions(s,interpretRules(s,'Close all the gates.')).ok);assert.equal(strongholdSurvey(s).gates,'open');advance(s,4);assert.equal(strongholdSurvey(s).gates,'closed');assert.ok(s.reports.some(r=>r.from==='Gate captain'));});
test('a detachment with an impossible recruitment deadline is not dispatched by magic',()=>{const s=newBattle('siege',42);const a={type:'detachment',title:'Special party',unit:'men',count:20,voluntary:false,groupSize:5,mission:'prepare',start:'on_order',deadlineMinutes:1,rendezvous:'commander'};assert.ok(applyActions(s,[a]).ok);advance(s,1);assert.equal(s.detachments.length,0);assert.ok(s.reports.some(r=>r.text.includes('has not been dispatched')));});
test('restart restores elapsed zero and original seed, scenario duration, roster and hidden enemy',async()=>{const {elapsedClock,restartBattle,advanceRealtime}=await import('./engine.mjs');for(const kind of ['keep','siege','field','ancient']){let s=newBattle(kind,42);if(kind==='siege'){s.deadline=s.started+90*1440;s.objective='Hold 90 days';}const duration=s.deadline-s.started;const startingCount=s.enemy.count;advanceRealtime(s,75,1);assert.equal(elapsedClock(s),'00:01:15');const r=restartBattle(s);assert.equal(elapsedClock(r),'00:00:00');assert.equal(r.time,r.started);assert.equal(r.second,0);assert.equal(r.enemy.count,startingCount);assert.equal(r.enemy.stage,'unseen');assert.equal(r.deadline-r.started,duration);assert.equal(r.orders.length,0);assert.equal(r.jobs.length,0);assert.equal(r.result,null);}});
test('renderer receives no hidden enemy coordinates or count, with gates and darkness restricting visibility',async()=>{const {sceneModel}=await import('./scene.mjs');let s=newBattle('siege',42);s.enemy.stage='contact';s.commander='gate';let p=publicState(s);assert.equal(p.observation.visible,false);assert.equal(sceneModel({kind:s.kind,...p}).enemy,null);s.commander='tower';p=publicState(s);let m=sceneModel({kind:s.kind,...p});assert.equal(m.enemy.stage,'contact');assert.equal(m.enemy.count,undefined);assert.equal(m.moat,'wet');assert.equal(sceneModel({kind:s.kind,...p},4).bearing,'S');s.time=1200;s.enemy.stage='approaching';p=publicState(s);assert.equal(p.observation.visible,false);assert.equal(sceneModel({kind:s.kind,...p}).enemy,null);});
test('the exact shelter order treats haste as urgency and actually accommodates inhabitants',async()=>{
 const {directOrder}=await import('./engine.mjs');
 const s=newBattle('siege',42),raw='Shelter the inhabitants. make haste';
 const a=directOrder(s,raw);assert.deepEqual(a,[{type:'admit_civilians',quantity:'all',urgent:true}]);assert.deepEqual(interpretRules(s,raw),a);
 const initial=publicState(s),t=s.time;
 assert.ok(applyActions(s,a,raw).ok);assert.equal(s.time,t);assert.equal(s.shelteredCivilians,0);assert.equal(s.shelter,initial.shelter);
 assert.match(s.reports.at(-1).text,/Acknowledged.*Completion has not yet been confirmed/);
 const job=s.jobs.find(j=>j.type==='admit_civilians');assert.ok(job.due>t);
 advance(s,job.due-t);const after=publicState(s);assert.equal(after.shelteredCivilians,75);assert.equal(after.shelterFree,0);
 assert.equal(after.civiliansInside,185);assert.match(s.reports.at(-1).text,/110 are accommodated in the open courtyard/);assert.equal(s.workersBusy,0);assert.equal(s.fortification.gateState,'closed');
 assert.equal(applyActions(s,a,raw).ok,false);assert.equal(s.jobs.filter(j=>j.type==='admit_civilians').length,0);
});
test('urgency modifier accelerates admission but does not teleport people or change gates',()=>{
 const a=newBattle('keep',5),b=newBattle('keep',5);
 assert.ok(applyActions(a,interpretRules(a,'Shelter the inhabitants. At once.')).ok);
 assert.ok(applyActions(b,interpretRules(b,'Shelter the inhabitants.')).ok);
 assert.ok(a.jobs[0].due<b.jobs[0].due);assert.equal(a.shelteredCivilians,0);assert.equal(a.fortification.gateState,'open');
});
test('additional shelter construction is distinct from admitting inhabitants',()=>{
 const s=newBattle('keep',2);const a=interpretRules(s,'Build additional shelter for the villagers.');assert.equal(a[0].type,'initiative');assert.equal(a[0].intent,'shelter');
 const b=interpretRules(s,'Shelter the inhabitants.');assert.equal(b[0].type,'admit_civilians');
});
test('model is bypassed for a fully recognized admission, and failed inference falls back for another supported command',async()=>{
 const {routeOrder}=await import('./order-router.mjs');let calls=0;const model=async()=>{calls++;throw 'Test GPU inference failure';};
 const s=newBattle('siege',42);const r=await routeOrder(s,'Shelter the inhabitants. make haste',model);assert.equal(r.source,'direct');assert.equal(calls,0);assert.equal(s.jobs.length,1);
 const b=newBattle('keep',42);const out=await routeOrder(b,'Collect all the oil into pots in the courtyard.',model);
 assert.equal(out.ok,true);assert.equal(out.source,'rules');assert.equal(out.aiError,'Test GPU inference failure');assert.equal(b.jobs.length,1);assert.ok(b.reports.some(r=>r.from==='Order clerk'&&r.text.includes('Acknowledged')));
});
test('unsupported orders remain unexecuted on AI failure; partial plans are never replayed',async()=>{
 const {routeOrder}=await import('./order-router.mjs');const s=newBattle('keep',42);
 const invalid=await routeOrder(s,'Invent an interdimensional portal',async()=>{throw new Error('bad model');});
 assert.equal(invalid.ok,false);assert.equal(s.jobs.length,0);
 const b=newBattle('keep',42);const r=await routeOrder(b,'Close all the gates.',async()=>({actions:[{type:'site_control',feature:'gates',state:'closed'},{type:'not_in_engine'}]}));
 assert.equal(r.ok,true);assert.equal(b.jobs.length,1);assert.match(r.message,/Only 1 of 2/);
});
test('already active admission is not duplicated and blocked admission has a report',async()=>{
 const {routeOrder}=await import('./order-router.mjs');const s=newBattle('siege',42);
 const raw='Shelter the inhabitants. make haste';
 assert.ok((await routeOrder(s,raw)).ok);assert.equal((await routeOrder(s,raw)).ok,false);assert.equal(s.jobs.length,1);
 s.enemy.stage='contact';s.enemy.next=s.time+100;advance(s,20);assert.equal(s.civiliansInside,0);assert.equal(s.shelteredCivilians,0);assert.equal(s.workersBusy,0);assert.match(s.reports.at(-1).text,/No new inhabitants have been admitted/);
});
test('recipient acknowledgement precedes completion and is not proof of success',()=>{
 const s=newBattle('siege',4),raw='Shelter the inhabitants. make haste';
 assert.ok(applyActions(s,interpretRules(s,raw),raw).ok);
 const j=s.jobs.find(j=>j.type==='admit_civilians');assert.ok(j.ackDue<j.due);
 advance(s,j.ackDue-s.time);assert.ok(j.acknowledged);assert.equal(s.civiliansInside,0);
 assert.match(s.reports.at(-1).text,/No result can yet be confirmed/);
 advance(s,j.due-s.time);assert.equal(s.civiliansInside,185);
});
test('questions about shelter produce information instead of changing the world',()=>{
 const s=newBattle('keep',5);assert.deepEqual(interpretRules(s,'How much shelter do we have for villagers?'),[{type:'survey'}]);
 assert.deepEqual(interpretRules(s,'Do not shelter the inhabitants.'),[]);
});
test('planning chart shows known terrain and commander without enemy truth',async()=>{
 const {knownChart,mapTransform}=await import('./map.mjs');
 for(const kind of ['keep','siege','field','ancient']){
  const s=newBattle(kind,42),chart=knownChart({kind:s.kind,seed:s.seed,...publicState(s)},'terrain');
  assert.equal(chart.commander,s.commander);assert.ok(chart.places.some(p=>p.id===s.commander));
  assert.equal(chart.enemy,undefined);const before=JSON.stringify(chart);s.enemy.count+=999;s.enemy.stage='contact';s.enemy.next+=20;
  assert.equal(JSON.stringify(knownChart({kind:s.kind,seed:s.seed,...publicState(s)},'terrain')),before);
  const t=mapTransform(1120,820,chart.bounds);const p=chart.places.find(p=>p.id===chart.commander);const w=t.toWorld(...t.toPixel(p.x,p.z));assert.ok(Math.abs(w.x-p.x)<1e-7&&Math.abs(w.z-p.z)<1e-7);
 }
});
test('map marks survive a save, linked and free marks route orders, erased marks cannot dispatch',async()=>{
 const {knownChart,addMarker,removeMarker,resolveMarkerReferences}=await import('./map.mjs');const {routeOrder}=await import('./order-router.mjs');
 const s=newBattle('siege',42),chart=knownChart({kind:s.kind,seed:s.seed,...publicState(s)},'fort');
 const gate=chart.places.find(p=>p.id==='gate');const m=addMarker(s,'fort',gate.x,gate.z,'gate');assert.equal(m.id,'M1');
 const free=addMarker(s,'fort',12,12);assert.equal(free.id,'M2');assert.equal(free.place,null);
 const copy=JSON.parse(JSON.stringify(s));assert.deepEqual(copy.mapAnnotations,s.mapAnnotations);
 assert.equal(resolveMarkerReferences(copy,'Send scouts toward marker M1').text,'Send scouts toward Gatehouse');
 assert.ok((await routeOrder(copy,'I will go to marker M1 with my bodyguards')).ok);
 assert.equal(copy.commander,'courtyard');const j=copy.jobs.find(j=>j.type==='move');assert.ok(j);
 advance(copy,j.due-copy.time);assert.equal(copy.commander,'gate');assert.ok(copy.reports.some(r=>r.place==='gate'));
 assert.equal((await routeOrder(copy,'Send scouts toward marker M2')).ok,true);assert.equal(copy.jobs.find(j=>j.type==='scout').data.place,'plot_m2');assert.equal(copy.places.plot_m2.plot.x,12);
 assert.ok(removeMarker(copy,m.id));assert.equal((await routeOrder(copy,'Send scouts toward M1')).ok,false);
 assert.equal(addMarker(copy,'fort',0,0,'courtyard').id,'M3');
 assert.equal(addMarker(copy,'fort',999,999),null);
});
test('report location links identify known destinations and not hidden enemy positions',()=>{
 const s=newBattle('siege',42);assert.ok(s.reports.every(r=>!r.place));applyActions(s,interpretRules(s,'Close all the gates.'));
 advance(s,4);const report=s.reports.find(r=>r.from==='Gate captain');assert.equal(report.place,'gate');
});
test('rewind restores complete pre-order snapshot and discards future decisions',async()=>{
 const {createTimeline,recordCheckpoint,restoreCheckpoint,timelineTime,checkpointMetadata}=await import('./timeline.mjs');const {addMarker}=await import('./map.mjs');
 const s=newBattle('siege',42);s.timelineId='training-A';const t=createTimeline(s.timelineId);
 recordCheckpoint(t,s,0,'Battle begins','start');
 addMarker(s,'fort',0,24,'gate');recordCheckpoint(t,s,0,'Placed M1','map');
 const point=recordCheckpoint(t,s,3,'Before shelter order','before-order');const before=JSON.parse(point.state);
 assert.ok(applyActions(s,interpretRules(s,'Shelter the inhabitants. make haste')).ok);recordCheckpoint(t,s,3,'After order','after-order');
 advance(s,25);assert.equal(s.civiliansInside,185);recordCheckpoint(t,s,3);s.mapAnnotations=[];recordCheckpoint(t,s,3,'Cleared marks','map');
 const r=restoreCheckpoint(t,point.id);assert.deepEqual(r.state,before);assert.equal(r.state.civiliansInside,0);assert.equal(r.state.mapAnnotations.length,1);assert.equal(r.state.jobs.length,0);assert.equal(r.heading,3);assert.equal(timelineTime(r.state),0);
 assert.ok(checkpointMetadata(t).every(p=>p.id<=point.id&&!('state' in p)));
 assert.equal(restoreCheckpoint(t,point.id+1),null);
});
test('rewind to exact elapsed seconds deterministically recreates state following a long siege fast-forward',async()=>{
 const {createTimeline,recordCheckpoint,restoreTime,timelineTime}=await import('./timeline.mjs');const {advanceRealtime}=await import('./engine.mjs');
 const s=newBattle('siege',42);s.timelineId='training-B';const t=createTimeline(s.timelineId);publicState(s);
 const p=recordCheckpoint(t,s,0,'Beginning','start');const expected=JSON.parse(p.state);const elapsed=48*3600+133;
 advanceRealtime(expected,elapsed,1);publicState(expected);
 advanceRealtime(s,4*86400,1);recordCheckpoint(t,s,0,'Automatic checkpoint','time');assert.ok(timelineTime(s)>elapsed);
 const r=restoreTime(t,elapsed);assert.equal(r.at,elapsed);assert.deepEqual(r.state,expected);
 const replay=structuredClone(r.state);advanceRealtime(replay,47*3600,1);publicState(replay);const original=JSON.parse(p.state);advanceRealtime(original,elapsed+47*3600,1);publicState(original);assert.deepEqual(replay,original);
});
test('rewind retention thins automatic checkpoints but preserves mutations until a contiguous prefix must be evicted',async()=>{
 const {createTimeline,recordCheckpoint,restoreTime,checkpointMetadata,loadTimeline,formatElapsed}=await import('./timeline.mjs');
 const s=newBattle('keep',7);s.timelineId='training-C';const t=createTimeline(s.timelineId);const limits={maxPoints:5,maxChars:1000000};
 recordCheckpoint(t,s,0,'Start','start',limits);advance(s,1);recordCheckpoint(t,s,0,'Time','time',limits);
 advance(s,1);const before=recordCheckpoint(t,s,0,'Before close gates','before-order',limits);applyActions(s,interpretRules(s,'Close all the gates.'));const after=recordCheckpoint(t,s,0,'After close gates','after-order',limits);
 for(let i=0;i<15;i++){advance(s,1);recordCheckpoint(t,s,0,'Time','time',limits);}
 const ids=checkpointMetadata(t).map(p=>p.id);assert.ok(ids.includes(before.id)&&ids.includes(after.id));assert.ok(t.points.length<=5);
 const loaded=loadTimeline(JSON.stringify(t),s);assert.ok(loaded);assert.equal(loadTimeline(JSON.stringify(t),{...s,timelineId:'other-battle'}),null);
 const r=restoreTime(loaded,7*60+12);assert.equal(r.state.fortification.gateState,'closed');assert.equal(r.at,432);assert.equal(formatElapsed(r.at),'00:07:12');
 for(let i=0;i<8;i++){recordCheckpoint(loaded,r.state,0,'Map mutation '+i,'map',limits);}
 assert.ok(loaded.points.length<=5);assert.equal(restoreTime(loaded,1),null);
});
test('reset starts same scenario at zero while rewind can recover a concluded exercise',async()=>{
 const {createTimeline,recordCheckpoint,restoreCheckpoint}=await import('./timeline.mjs');const {restartBattle,elapsedClock}=await import('./engine.mjs');
 const s=newBattle('siege',42);s.timelineId='training-D';const t=createTimeline(s.timelineId);
 advance(s,15);const p=recordCheckpoint(t,s,0,'Before end','before-end');
 applyActions(s,[{type:'end'}]);assert.ok(s.result);recordCheckpoint(t,s,0,'End','end');
 const r=restoreCheckpoint(t,p.id);assert.equal(r.state.result,null);assert.equal(elapsedClock(r.state),'00:15:00');
 const reset=restartBattle(r.state);assert.equal(elapsedClock(reset),'00:00:00');assert.equal(reset.seed,s.seed);assert.equal(reset.deadline-reset.started,s.deadline-s.started);assert.equal(reset.timelineId,undefined);assert.equal(reset.jobs.length,0);assert.equal(reset.orders.length,0);
});
test('individual tool inventory migrates once and conserves old tool stock by location',async()=>{
 const {TOOL_KEYS}=await import('./inventory.mjs');
 const s=newBattle('siege',42);s.resources.tools=27;s.stockLocations={tools:{courtyard:9,workshop:18}};
 publicState(s);
 assert.equal(TOOL_KEYS.reduce((n,k)=>n+s.resources[k],0),27);
 assert.equal(TOOL_KEYS.reduce((n,k)=>n+(s.stockLocations[k].courtyard||0),0),9);
 assert.equal(TOOL_KEYS.reduce((n,k)=>n+(s.stockLocations[k].workshop||0),0),18);
 assert.ok(s.resources.shovels>0);
 const copy=JSON.parse(JSON.stringify(s));publicState(s);assert.deepEqual(s,copy);
});
test('exact shovel question answers from the ledger immediately without invoking AI, including aliases',async()=>{
 const {routeOrder}=await import('./order-router.mjs');const s=newBattle('siege',42);let invoked=false;
 const before=publicState(s).resources.shovels,now=s.time;
 const out=await routeOrder(s,'how many shovels do we have?',async()=>{invoked=true;throw Error('unavailable');});
 assert.equal(out.ok,true);assert.equal(out.source,'direct');assert.equal(invoked,false);assert.equal(s.time,now);assert.equal(s.jobs.length,0);
 assert.match(s.reports.at(-1).text,new RegExp(before+' shovels available'));
 assert.match(s.reports.at(-1).text,/storehouse/);
 await routeOrder(s,'How many spades and axes do we have?');assert.match(s.reports.at(-1).text,new RegExp(before+' shovels'));assert.match(s.reports.at(-1).text,/axes available/);
 await routeOrder(s,'How much oil remains?');assert.match(s.reports.at(-1).text,/34 ledger units of oil/);
 await routeOrder(s,'How many shovels are in the storehouse?');assert.match(s.reports.at(-1).text,new RegExp(before+' shovels available at the storehouse'));
});
test('tool transfers, inspections and repeated questions respect reserved stock and actual locations',async()=>{
 const {routeOrder}=await import('./order-router.mjs');const s=newBattle('siege',42);const initial=publicState(s).resources.shovels;
 assert.ok((await routeOrder(s,'Gather all shovels in the courtyard.')).ok);assert.equal(s.resources.shovels,0);
 await routeOrder(s,'How many shovels are in the courtyard?');assert.match(s.reports.at(-1).text,/0 shovels available at the inner courtyard/);assert.match(s.reports.at(-1).text,/assigned to transfers/);
 const job=s.jobs.find(j=>j.type==='gather');advance(s,job.due-s.time);assert.equal(s.resources.shovels,initial);
 await routeOrder(s,'Where are the shovels?');assert.match(s.reports.at(-1).text,new RegExp(initial+' at the inner courtyard'));
 const out=await routeOrder(s,'Count all the shovels.');assert.ok(out.ok);assert.equal(s.jobs.at(-1).type,'inventory_query');assert.match(s.reports.at(-1).text,/Acknowledged/);
 advance(s,6);assert.match(s.reports.at(-1).text,/stock check reports/);assert.match(s.reports.at(-1).text,new RegExp(initial+' shovels'));
});
test('unknown stock is not invented; unrelated questions or compound orders do not get swallowed',async()=>{
 const {routeOrder}=await import('./order-router.mjs');const s=newBattle('keep',42);
 const result=await routeOrder(s,'Do we have pulleys?');assert.ok(result.ok);assert.match(s.reports.at(-1).text,/no separate tally.*nor say that none exist/i);assert.equal(s.resources.pulleys,undefined);
 assert.equal(interpretRules(s,'How many enemy troops are there?').some(a=>a.type==='inventory_query'),false);
 assert.equal(interpretRules(s,'How many men-at-arms do we have?')[0].type,'inspect');
 const parsed=interpretRules(s,'How many shovels do we have? Close all the gates.');assert.equal(parsed.length,2);assert.equal(parsed[0].type,'inventory_query');assert.equal(parsed[1].type,'site_control');
});
const civilianOrder='Find how many men in the inhabitants that are being brought in between the ages of 17 and 50 there are. Ask if they are willing to fight. Only take those who agree.';
test('exact compound civilian order waits for admission, reports voluntary consent, and adds only eligible recruits',async()=>{
 const {routeOrder}=await import('./order-router.mjs');const s=newBattle('siege',42);const originalRations=s.units.reduce((n,v)=>n+v.count,0)+s.civilians;let calls=0;
 assert.ok((await routeOrder(s,'Shelter the inhabitants. make haste')).ok);
 const admission=s.jobs.find(j=>j.type==='admit_civilians');
 const r=await routeOrder(s,civilianOrder,async()=>{calls++;throw Error('No model');});assert.equal(r.ok,true);assert.equal(r.source,'direct');assert.equal(calls,0);
 const j=s.jobs.find(j=>j.type==='civilian_muster');assert.ok(j.due>admission.due);assert.deepEqual(j.data,{minAge:17,maxAge:50,sex:'male',mode:'recruit'});
 assert.match(s.reports.at(-1).text,/Acknowledged/);assert.equal(s.units.some(v=>v.id==='volunteers'),false);
 advance(s,admission.due-s.time);assert.equal(s.civiliansInside,185);assert.equal(s.units.some(v=>v.id==='volunteers'),false);
 advance(s,j.due-s.time);
 const recruited=s.units.find(v=>v.id==='volunteers');assert.ok(recruited.count>0);assert.equal(recruited.unarmed,recruited.count);assert.equal(recruited.initial,0);
 const enlisted=s.civilianRoll.filter(p=>p[4]===2);assert.equal(enlisted.length,recruited.count);
 assert.ok(enlisted.every(p=>p[0]>=17&&p[0]<=50&&p[1]===1&&p[2]===1&&p[5]===1));assert.ok(s.civilianRoll.some(p=>p[5]===0&&p[4]===1));
 assert.equal(s.civiliansInside+recruited.count,185);assert.equal(s.civilians+s.units.reduce((n,v)=>n+v.count,0),originalRations);
 assert.match(s.reports.at(-1).text,/declined.*unarmed and awaiting instruction/);assert.equal(publicState(s).civilianRoll,undefined);
 assert.equal(publicState(s).units.find(v=>v.id==='volunteers').unarmed,recruited.count);
});
test('count-only and consent-only civilian inquiries do not enlist anybody; repeated consent never rerolls',async()=>{
 const {routeOrder}=await import('./order-router.mjs');
 const s=newBattle('siege',42);await routeOrder(s,'Shelter the inhabitants. make haste');advance(s,25);
 assert.ok((await routeOrder(s,'Count the men among the admitted inhabitants aged 17 to 50.')).ok);advance(s,30);
 assert.equal(s.units.length,5);assert.ok(s.civilianRoll.every(p=>p[5]===-1));
 assert.ok((await routeOrder(s,'Ask the men among admitted inhabitants aged 17 to 50 if they are willing to fight.')).ok);advance(s,55);
 assert.equal(s.units.length,5);const consent=s.civilianRoll.map(p=>p[5]);assert.ok(consent.includes(1));assert.ok(consent.includes(0));
 assert.ok((await routeOrder(s,civilianOrder)).ok);advance(s,55);const count=s.units.find(v=>v.id==='volunteers').count;
 assert.deepEqual(s.civilianRoll.map(p=>p[5]),consent);
 assert.ok((await routeOrder(s,civilianOrder)).ok);advance(s,55);
 assert.equal(s.units.filter(v=>v.id.startsWith('volunteers')).reduce((n,v)=>n+v.count,0),count);
 assert.ok(s.reports.some(r=>/already been enrolled/.test(r.text)));
});
test('blocked admission cannot create civilian combatants; migrated admitted populations can be counted',async()=>{
 const {routeOrder}=await import('./order-router.mjs');const s=newBattle('siege',42);
 await routeOrder(s,'Shelter the inhabitants. make haste');await routeOrder(s,civilianOrder);
 s.enemy.stage='contact';s.enemy.next=s.time+150;advance(s,100);
 assert.equal(s.civiliansInside,0);assert.equal(s.units.length,5);assert.match(s.reports.at(-1).text,/No inhabitants have yet been admitted/);
 const old=newBattle('siege',42);publicState(old);old.civiliansInside=50;old.shelteredCivilians=50;
 await routeOrder(old,civilianOrder);advance(old,50);assert.equal(old.civilianRoll.length,185);assert.equal(old.civilianRoll.filter(p=>p[4]!==0).length,50);
});
test('volunteers can be equipped only from real stock; reservations and rewind preserve civilian status',async()=>{
 const {routeOrder}=await import('./order-router.mjs');const {createTimeline,recordCheckpoint,restoreCheckpoint}=await import('./timeline.mjs');
 const s=newBattle('siege',42);s.timelineId='civilian-test';const t=createTimeline(s.timelineId);
 await routeOrder(s,'Shelter the inhabitants. make haste');advance(s,25);const p=recordCheckpoint(t,s,0,'Before civilian recruitment','before-order');
 await routeOrder(s,civilianOrder);advance(s,55);const v=s.units.find(q=>q.id==='volunteers');const initial=v.unarmed;
 assert.ok(initial>3);assert.equal((await routeOrder(s,'Arm the village volunteers.')).ok,false);
 s.resources['spare arms']=3;publicState(s);assert.ok((await routeOrder(s,'Issue 3 spare arms to the village volunteers.')).ok);
 assert.equal(s.resources['spare arms'],0);assert.equal(v.unarmed,initial);advance(s,10);assert.equal(v.unarmed,initial-3);
 recordCheckpoint(t,s,0,'Equipped volunteers','time');const r=restoreCheckpoint(t,p.id);
 assert.equal(r.state.units.length,5);assert.equal(r.state.civiliansInside,185);assert.ok(r.state.civilianRoll.every(p=>p[4]!==2));
});
test('attached map orders use their free plotted destination, travel time, view and durable save state',async()=>{
 const {addMarker,removeMarker,knownChart}=await import('./map.mjs');const {attachMarkerOrder}=await import('./plotted.mjs');const {routeOrder}=await import('./order-router.mjs');const {sceneModel}=await import('./scene.mjs');
 const s=newBattle('siege',42),a=addMarker(s,'fort',12,12);a.command='I will go here with my bodyguards';
 const copy=JSON.parse(JSON.stringify(s));assert.equal(copy.mapAnnotations[0].command,a.command);
 assert.ok((await routeOrder(copy,attachMarkerOrder(a.command,a.id))).ok);
 assert.equal(copy.commander,'courtyard');const j=copy.jobs.find(j=>j.type==='move');assert.ok(j.due>copy.time);advance(copy,j.due-copy.time);
 assert.equal(copy.commander,'plot_m1');const scene=sceneModel({kind:copy.kind,seed:copy.seed,...publicState(copy)});
 assert.equal(scene.cam[0],12);assert.equal(scene.cam[2],12);
 assert.ok(knownChart({kind:s.kind,seed:s.seed,...publicState(copy)},'fort').places.some(p=>p.id==='plot_m1'&&p.x===12&&p.z===12));
 assert.ok(removeMarker(copy,a.id));assert.equal(copy.commander,'plot_m1');assert.equal(copy.places.plot_m1.plot.x,12);assert.equal((await routeOrder(copy,'Go to marker M1')).ok,false);
});
test('water markings are annotations only; land markings allow unit assignments and material deliveries',async()=>{
 const {addMarker}=await import('./map.mjs');const {attachMarkerOrder,markerDestination}=await import('./plotted.mjs');const {routeOrder}=await import('./order-router.mjs');
 const s=newBattle('siege',42),wet=addMarker(s,'fort',51,0);assert.equal(markerDestination(s,wet).ok,false);assert.equal((await routeOrder(s,'I will go to marker M1 with my bodyguards')).ok,false);assert.equal(s.jobs.length,0);
 const point=addMarker(s,'fort',-42,10);const r=await routeOrder(s,attachMarkerOrder('Send the archers here and hold position',point.id));assert.ok(r.ok,r.message);
 const assignment=s.jobs.find(j=>j.type==='assign');assert.equal(assignment.data.place,'plot_m2');assert.equal(s.places.plot_m2.plot.zone,'wall');advance(s,assignment.due-s.time);assert.equal(s.units.find(u=>u.id==='bows').place,'plot_m2');
 const delivery=addMarker(s,'fort',15,10);const rr=await routeOrder(s,attachMarkerOrder('Collect all oil into pots',delivery.id));assert.ok(rr.ok,rr.message);
 const j=s.jobs.find(j=>j.type==='gather');assert.equal(j.data.place,'plot_m3');advance(s,j.due-s.time);assert.ok(s.stockLocations.oil.plot_m3>0);
});
