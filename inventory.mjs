// The initial stock of tools is allocated into useful implements, not duplicated.
// The proportions are illustrative scenario parameters, not historical census data.
export const TOOL_KEYS=['shovels','axes','mattocks','hammers','saws','chisels','whetstones','tools'];
const WEIGHTS=[10,6,5,4,3,2,2,6];
export function detailToolStock(s,home){
 if(s.toolLedgerVersion===1)return;
 const total=Math.max(0,Math.floor(s.resources.tools||0));
 const old=s.stockLocations.tools||{[home]:total};
 const detailed=Object.fromEntries(TOOL_KEYS.map(k=>[k,{}]));
 for(const [place,value] of Object.entries(old)){
  const count=Math.max(0,Math.floor(value||0));const portions=WEIGHTS.map(w=>count*w/38);
  const split=portions.map(Math.floor);let leftover=count-split.reduce((sum,n)=>sum+n,0);
  const rank=portions.map((n,i)=>({i,remainder:n-split[i]})).sort((a,b)=>b.remainder-a.remainder||a.i-b.i);
  for(let i=0;i<leftover;i++)split[rank[i].i]++;
  TOOL_KEYS.forEach((k,i)=>{if(split[i])detailed[k][place]=split[i];});
 }
 for(const k of TOOL_KEYS){s.stockLocations[k]=detailed[k];s.resources[k]=Object.values(detailed[k]).reduce((sum,n)=>sum+n,0);}
 s.toolLedgerVersion=1;
}
// Names that refer to the same ledger category, never a second pool of stock.
const aliases={timber:'wood',lumber:'wood',broomsticks:'handles',broomstick:'handles',brooms:'handles',broom:'handles','wooden shafts':'handles','wooden shaft':'handles',shaft:'handles',shafts:'handles',bread:'food',rations:'food',ration:'food',cloths:'cloth',medicines:'medicine',pot:'pots',barrel:'barrels',basket:'baskets',sack:'sacks',bucket:'buckets',oils:'oil',shovel:'shovels',spade:'shovels',spades:'shovels','digging spades':'shovels','digging shovels':'shovels',axe:'axes',ax:'axes',hatchet:'axes',hatchets:'axes',mattock:'mattocks',pick:'mattocks',picks:'mattocks',pickaxe:'mattocks',pickaxes:'mattocks',hammer:'hammers',mallet:'hammers',mallets:'hammers',saw:'saws',chisel:'chisels',whetstone:'whetstones',horse:'horses',arrow:'arrows',cart:'carts',candle:'candles',tool:'tools',implements:'tools',implement:'tools','miscellaneous tools':'tools','other tools':'tools','spare arm':'spare arms',linen:'linen'};
export function stockName(k){return k==='tools'?'other tools':k;}
export function canonicalResource(s,term){
 const name=String(term).toLowerCase().trim().replace(/\s+/g,' ');
 if(Object.hasOwn(s.resources,name)&&name!=='workers')return name;
 const k=aliases[name];return k&&Object.hasOwn(s.resources,k)?k:null;
}
export function mentionedResource(s,t){
 const entries=[...Object.keys(s.resources).filter(k=>k!=='workers'),...Object.keys(aliases)];
 return entries.map(name=>({key:canonicalResource(s,name),index:t.search(new RegExp('\\b'+name.replace(/[.*+?^$${}()|[\]\\]/g,'\\$&')+'\\b','i')),length:name.length})).filter(x=>x.key&&x.index>=0).sort((a,b)=>a.index-b.index||b.length-a.length)[0]?.key;
}
const cleanText=t=>String(t).trim().toLowerCase().replace(/[.!?]+$/,'').replace(/\s+/g,' ');
const isNonStock=/(?:\b(?:enemy|enemies|opposing|foe|hostile|soldiers|troops|men|warriors|knights|spearmen|archers|bowmen|levies|cavalry|retainers|bodyguards|scouts|officers|workers|craftsmen|labou?rers|civilian|civilians|inhabitants|villagers|peasants|people|women|children|casualties|dead|wounded|prisoners|hours|minutes|days|time|gates?|walls?|towers?|moats?|ditches?|shelters?|buildings?|wells?|village|road|river|ford|woodland|keep|fortress|castle|stronghold|courtyard|gatehouse|watchtower|quarters|camp)\b)/i;
const actionWords=/\b(?:send|dispatch|order|instruct|summon|march|attack|defend|move|collect|gather|build|make|close|open|hold|then|give|bring|requisition)\b/i;
export function parseStockQuestion(s,raw){
 let t=cleanText(raw).replace(/^(?:please\s+)?(?:(?:my lord|quartermaster)[,:]\s*)?/,'');
 const addressed=t.match(/^(?:ask|have|tell|request)\s+(?:the\s+|our\s+|my\s+)?quartermaster\s+(?:to\s+)?(?:tell\s+me\s+|report\s+)?(.+)$/);
 if(addressed)t=addressed[1];
 t=t.replace(/^(?:tell me|report|let me know|find out)\s+(?:whether\s+)?/,'');
 let name='',verify=false,where=false,place=null,scope=null;
 let m=t.match(/^(?:how many|how much)\s+(.+)$/);
 if(m)name=m[1];
 else if((m=t.match(/^what\s+(?:kinds? of\s+|types? of\s+)?(tools|implements)\b(?:\s+do we have)?$/))){name=m[1]==='implements'?'tools':m[1];}
 else if((m=t.match(/^(?:do we have|have we|are there|is there|what stock of)\s+(?:any\s+|some\s+)?(.+)$/)))name=m[1];
 else if((m=t.match(/^where\s+(?:are|is|do we keep|have we stored)\s+(?:our\s+|the\s+)?(.+)$/))){name=m[1];where=true;}
 else if((m=t.match(/^(?:count|check|inspect|verify|take stock of|report the number of|report on the stock of)\s+(?:all\s+|the\s+|our\s+)?(.+)$/))){name=m[1];verify=true;}
 else return null;
 // Resolve a precise location only if it is a modeled position in the scenario.
 const location=name.match(/\s+(?:at|in|inside|within|from)\s+(?:the\s+|our\s+)?([^,?]+)$/);
 if(location){
  const site=location[1].trim().replace(/\s+(?:do we have|have we|are there|remain|are left|left|available|on hand|in stock)$/,'');
  const found=Object.entries(s.places).find(([id,p])=>site===id||site===p.name.toLowerCase()||(id==='courtyard'&&site==='courtyard')||(id==='workshop'&&['workshop','workshops'].includes(site))||(id==='storehouse'&&['storeroom','store room','stores','store house'].includes(site)));
  if(found){place=found[0];name=name.slice(0,location.index);}
  else if(['keep','fort','fortress','castle','walls','fortification','stronghold'].includes(site)&&s.fortification){scope='fort';name=name.slice(0,location.index);}
 }
 name=name.replace(/\s+(?:do we (?:currently )?have|have we (?:got|left)|are (?:there|available|left|currently available)|remain(?:s|ing)?|left|available|on hand|in stock|in our possession|at our disposal|have we got|can we spare|are|is|at all)$/,'')
  .replace(/\s+(?:do we have|have we|are there|remain|left|available)(?:\s+(?:in stock|on hand|right now|today))?$/,'')
  .replace(/\s+(?:right now|today|currently|please|at all)$/,'').replace(/^(?:any|all|the|our|some|serviceable|usable|spare)\s+/,'').trim();
 // 'spare arms' is a genuine ledger key.
 if(name==='arms'&&/\bspare arms\b/.test(t))name='spare arms';
 if(!name||name.length>120||actionWords.test(name)||/[?;.!]/.test(name)||/\b(?:and|or)\s+(?:can|should|will|do|have|is|are|we|you|i|what|how|where)\b/.test(name))return null;
 // Keep personnel, enemy intelligence, and physical site questions out of the stock interpreter.
 if(isNonStock.test(name)||Object.values(s.places).some(p=>p.name.toLowerCase()===name)||/^(?:a |any )?(?:plan|chance|strategy|hope|advantage|idea|reason|news|information|way|option)s?$/.test(name))return null;
 const parts=name.split(/\s*,\s*|\s+and\s+/).filter(Boolean);
 if(parts.length>6||parts.some(p=>p.length>48||!/^[-a-z' ]+$/.test(p)))return null;
 if(verify&&!addressed&&parts.every(p=>!canonicalResource(s,p))&&/^(?:count|check|inspect|verify)\b/.test(t)&&!/^count\s+(?:all\s+|the\s+|our\s+)?[a-z -]+$/.test(t))return null;
 return {type:'inventory_query',items:parts.map(x=>({name:x,resource:canonicalResource(s,x)})),place,scope,verify,where};
}
export function cleanInventoryRequest(s,a){
 if(!Array.isArray(a.items)||!a.items.length||a.items.length>6)return null;
 const items=[];
 for(const item of a.items){
  const name=cleanText(item?.name??item?.resource??'');
  if(!name||name.length>48||!/^[-a-z' ]+$/.test(name)||isNonStock.test(name)||actionWords.test(name))return null;
  const resource=canonicalResource(s,name);
  items.push({name,resource});
 }
 return {items,place:a.place&&s.places[a.place]?a.place:null,scope:a.scope==='fort'&&s.fortification?'fort':null,verify:!!a.verify,where:!!a.where};
}
function locations(s,key,d){
 const stock=s.stockLocations[key]||{};
 return Object.entries(stock).filter(([place])=>(!d.place||place===d.place)&&(d.scope!=='fort'||place!=='village'&&s.places[place]?.plot?.inside!==false));
}
function countStock(s,k,d){return locations(s,k,d).reduce((n,[,count])=>n+count,0);}
export function inventoryAnswer(s,d){
 const scope=d.place?' at the '+s.places[d.place].name.toLowerCase():d.scope==='fort'?' within the walls':' in our accounted stores';
 const notes=d.items.map(({resource,name})=>{
  if(!resource)return `${name[0].toUpperCase()+name.slice(1)}: no separate tally in the present ledger. I cannot give a reliable number, nor say that none exist.`;
  const allTools=resource==='tools'&&!/other|miscellaneous/.test(name),keys=allTools?TOOL_KEYS:[resource];
  const total=keys.reduce((n,k)=>n+countStock(s,k,d),0);
  const label=allTools?'implements':stockName(resource);
  const unit=/^(?:wood|iron|food|water|oil|grain|cloth|rope|medicine|leather|wax|linen|firewood)$/.test(resource)?'ledger units of ':'';
  const totalsByPlace={};
  for(const k of keys)for(const [p,n] of locations(s,k,d))if(n>0)totalsByPlace[p]=(totalsByPlace[p]||0)+n;
  const detail=Object.entries(totalsByPlace).map(([p,n])=>`${n} at the ${s.places[p].name.toLowerCase()}`).join('; ');
  let line=`${total} ${unit}${label} available${scope}.`;
  if(detail&&!d.place)line+=' '+detail+'.';
  if(allTools)line+=' Breakdown: '+keys.map(k=>`${countStock(s,k,d)} ${stockName(k)}`).join(', ')+'.';
  else if(name!==resource&&name!==stockName(resource))line+=' The ledger records these under '+stockName(resource)+'; it does not separately tally every variant.';
  const inTransit=s.jobs.filter(j=>j.type==='gather'&&keys.includes(j.data?.resource)&&(!d.place||j.data.place===d.place)&&(d.scope!=='fort'||j.data.place!=='village'&&s.places[j.data.place]?.plot?.inside!==false)).reduce((n,j)=>n+(j.data.quantity||0),0);
  if(inTransit)line+=` ${inTransit} more are assigned to transfers and not yet available at their destinations.`;
  return line;
 });
 return (s.kind==='ancient'?'Commander, ':'My lord, ')+(d.verify?'the stock check reports: ':'the quartermaster’s ledger records: ')+notes.join(' ')+' This does not include uncounted private property or enemy possessions.';
}
