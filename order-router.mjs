import {resolveMarkerReferences} from './map.mjs?v=12';
// Route straightforward complete requests without waiting for a language model.
// For more complex requests the model is optional; a rejected or broken response
// never prevents a complete, supported rules interpretation. Never replay an
// order after *any* part has been accepted by the engine.
import {directOrder,interpretRules,applyActions,publicState,receiveOrder,clarifyOrder} from './engine.mjs?v=12';
export function errorDetail(error){
 if(typeof error==='string'&&error.trim())return error.trim().slice(0,500);
 if(error?.message)return String(error.message).slice(0,500);
 if(error?.error)return errorDetail(error.error);
 if(error?.reason)return errorDetail(error.reason);
 if(error?.name)return String(error.name).slice(0,500);
 try{const value=JSON.stringify(error);if(value&&value!=='{}'&&value!=='null')return value.slice(0,500);}catch{}
 return 'The inference worker failed without diagnostic details.';
}
function decodePlan(plan){
 if(!plan||!Array.isArray(plan.actions))throw new Error('The interpreter did not return a valid order plan.');
 return {actions:plan.actions.slice(0,8).filter(a=>a&&typeof a==='object'&&typeof a.type==='string'),clarification:typeof plan.clarification==='string'?plan.clarification.slice(0,500):''};
}
export async function routeOrder(s,raw,model=null,onReceipt=()=>{}){
 const resolved=resolveMarkerReferences(s,raw);if(resolved.missing){const message='Map marker '+resolved.missing+' is not linked to a known destination. Link it on the map before dispatching an order there.';clarifyOrder(s,message);return {ok:false,message,source:'none',aiError:null};}
 const text=resolved.text;const direct=directOrder(s,text);
 if(direct.length){const result=applyActions(s,direct,raw);if(!result.ok)clarifyOrder(s,result.message);return {...result,source:'direct',aiError:null};}
 let plan=null,aiError=null,modelRejected=null;
 if(model){
  receiveOrder(s);onReceipt();
  try{plan=decodePlan(await model(text,publicState(s)));}catch(error){aiError=errorDetail(error);}
  if(s.result)return {ok:false,message:'The exercise ended before this order could be dispatched.',source:'none',aiError};
  if(plan?.actions.length){
   const result=applyActions(s,plan.actions,raw);
   if(result.ok){
    const partial=result.accepted<result.requested?' · Only '+result.accepted+' of '+result.requested+' parts were dispatched; the rest require further instructions.':'';
    return {...result,source:'ai',aiError:null,message:result.message+partial+(plan.clarification?' · '+plan.clarification:'')};
   }
   modelRejected=result.message;
  }
 }
 // The rule interpreter returns a plan only if all its independent clauses
 // are recognized. It is still a bounded parser, not a general strategist.
 const fallback=interpretRules(s,text);
 if(fallback.length){
  const result=applyActions(s,fallback,raw);
  const partial=result.ok&&result.accepted<result.requested?' · Only '+result.accepted+' of '+result.requested+' parts were dispatched; the remainder was not.':'';
  const suffix=model&&(aiError||modelRejected||!plan?.actions.length)?' · Handled by the built-in interpreter.':'';
  if(!result.ok)clarifyOrder(s,result.message);
  return {...result,source:'rules',aiError,message:result.message+partial+suffix};
 }
 const message=aiError?'Local AI is unavailable. No complete built-in interpretation exists for this order; it has not been dispatched.':plan?.clarification||modelRejected||'The built-in interpreter cannot safely translate the whole order. Try the free local AI for more flexible requests.';
 clarifyOrder(s,message);
 return {ok:false,source:'none',aiError,message};
}
