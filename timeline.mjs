// Local training timeline. Each checkpoint is a complete snapshot, including
// the PRNG and hidden state. The UI receives only time and non-secret labels.
import {advance, publicState} from './engine.mjs?v=11';
const MAX_POINTS=96, MAX_CHARS=1500000;
export const timelineTime=s=>Math.max(0,(s.time-s.started)*60+(s.second||0));
export function formatElapsed(seconds){
 const n=Math.max(0,Math.floor(seconds)),d=Math.floor(n/86400),h=Math.floor(n/3600)%24,m=Math.floor(n/60)%60;
 return (d?d+'d ':'')+[h,m,n%60].map(v=>String(v).padStart(2,'0')).join(':');
}
export function createTimeline(id){return {id,next:1,points:[]};}
export function recordCheckpoint(timeline,s,heading,label='Automatic checkpoint',type='time',limits={}){
 if(timeline.id!==s.timelineId)throw new Error('Checkpoint belongs to another battle.');
 publicState(s); // Normalize derived inventory before serializing the checkpoint.
 const state=JSON.stringify(s),at=timelineTime(s),last=timeline.points.at(-1);
 if(last&&at<last.at-1e-6)throw new Error('Cannot append a checkpoint from an abandoned future.');
 const point={id:timeline.next++,at,heading,label:String(label).slice(0,140),type,state};timeline.points.push(point);
 // Thin redundant automatic checkpoints first. Orders, map edits, and
 // other player mutations must remain intact throughout the retained interval.
 // If those points alone exceed the budget, evict the oldest ones in order.
 const maxPoints=limits.maxPoints??MAX_POINTS,maxChars=limits.maxChars??MAX_CHARS;
 let chars=timeline.points.reduce((sum,p)=>sum+p.state.length+p.label.length+120,0);
 while(timeline.points.length>1&&(timeline.points.length>maxPoints||chars>maxChars)){
  const idx=timeline.points.findIndex((p,i)=>i>0&&i<timeline.points.length-1&&p.type==='time');
  const [removed]=timeline.points.splice(idx<0?0:idx,1);chars-=removed.state.length+removed.label.length+120;
 }
 return point;
}
export function loadTimeline(raw,s){
 try{
  const t=typeof raw==='string'?JSON.parse(raw):raw;
  if(!t||t.id!==s.timelineId||!Array.isArray(t.points)||!Number.isSafeInteger(t.next))return null;
  const now=timelineTime(s);
  t.points=t.points.filter(p=>p&&typeof p.state==='string'&&Number.isFinite(p.at)&&p.at<=now+1e-6&&Number.isSafeInteger(p.id)&&p.id<t.next);
  if(!t.points.length)return null;
  for(let i=1;i<t.points.length;i++)if(t.points[i-1].at>t.points[i].at||t.points[i-1].id>=t.points[i].id)return null;
  const latest=JSON.parse(t.points.at(-1).state);if(latest.timelineId!==s.timelineId||latest.kind!==s.kind||latest.seed!==s.seed)return null;
  return t;
 }catch{return null;}
}
export function checkpointMetadata(timeline){return timeline.points.map(({id,at,label,type})=>({id,at,label,type}));}
export function getCheckpoint(timeline,id){return timeline.points.find(p=>p.id===Number(id))||null;}
export function timeCheckpoint(timeline,at){return [...timeline.points].reverse().find(p=>p.at<=at+1e-7)||null;}
export function restoreCheckpoint(timeline,id){
 const point=getCheckpoint(timeline,id);if(!point)return null;
 const state=JSON.parse(point.state);
 timeline.points=timeline.points.filter(p=>p.id<=point.id);
 return {state,heading:point.heading,at:point.at};
}
export function restoreTime(timeline,at){
 if(!Number.isFinite(at)||at<0)return null;
 const point=timeCheckpoint(timeline,at);if(!point)return null;
 const state=JSON.parse(point.state),before=state.commander;
 // All player mutations have their own snapshots; between them the engine is
 // deterministic. Reconstruct the chosen second without re-running AI.
 const target=state.started+Math.floor(at/60);let minutes=target-state.time;
 if(minutes<0||state.result&&at>point.at+1e-6)return null;
 while(minutes>0&&!state.result){const prior=state.time;advance(state,Math.min(minutes,10080),false);minutes-=state.time-prior;if(state.time===prior)break;}
 if(state.time!==target)return null;
 state.second=at%60;publicState(state);
 const heading=state.commander===before?point.heading:0;
 timeline.points=timeline.points.filter(p=>p.id<=point.id);
 return {state,heading,at:timelineTime(state)};
}
