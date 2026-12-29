// A compact, fictional population roll. It is internal simulation state, not
// known to the player until the reeve returns a census. Separate randomness
// preserves the existing enemy sequence when old saves are upgraded.
// Row: [age, male (1), fit (1), willingness threshold 0..999, status, consent]
// status 0 outside, 1 admitted noncombatant, 2 voluntarily enlisted;
// consent -1 not asked, 0 declined, 1 agreed.
export function ensureCivilianRoll(s){
 if(s.civilianRoll)return s.civilianRoll;
 let seed=(s.seed^0x27d4eb2d)>>>0;
 const next=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
 const roll=[];
 for(let i=0;i<s.civilians;i++){
  const fraction=next();
  // Broad age bands and a variable sex ratio are scenario assumptions.
  const age=fraction<.38?Math.floor(next()*16):fraction<.61?16+Math.floor(next()*15):fraction<.89?31+Math.floor(next()*25):56+Math.floor(next()*30);
  const male=next()<.49?1:0,fitness=next()<(age>=16&&age<=55?.80:.46)?1:0,willingness=Math.floor(next()*1000);
  roll.push([age,male,fitness,willingness,i<s.civiliansInside?1:0,-1]);
 }
 s.civilianRoll=roll;
 return roll;
}
export function recordAdmission(s,count){
 const roll=ensureCivilianRoll(s);let remaining=count;
 for(const p of roll){if(p[4]===0&&remaining>0){p[4]=1;remaining--;}}
}
export function parseCivilianMuster(s,raw){
 if(!['keep','siege'].includes(s.kind))return null;
 const t=String(raw).toLowerCase().trim();
 if(!/\b(?:inhabitants?|villagers?|peasants?|civilian(?:s)?|refugees?|local population|village people)\b/.test(t))return null;
 const range=t.match(/\b(?:between\s+(?:the\s+)?(?:ages?\s+(?:of\s+)?)?|(?:from\s+)?(?:ages?|aged)\s+)(\d{1,2})\s*(?:and|to|through|–|-)\s*(\d{1,2})\b/)||t.match(/\b(\d{1,2})\s*(?:to|–|-)\s*(\d{1,2})\s*(?:years?(?:\s+old)?|year.old|of age)\b/);
 if(!range)return null;
 if(!/\b(?:find|how many|count|muster|census|ask|recruit|enlist|volunteers?|register|take)\b/.test(t))return null;
 // Do not swallow a separate directive in the guise of a census.
 if(/(?:[;.!?]\s*|\band\s+(?:then\s+)?|\bin the meantime\s+)(?:then\s+)?(?:close|open|send|move|dispatch|order|gather|build|attack|collect|hold|arm|requisition)\b/.test(t))return null;
 const minAge=Number(range[1]),maxAge=Number(range[2]);if(minAge>maxAge||maxAge>99)return null;
 const sex=/\b(?:men|males?|boys)\b/.test(t)?'male':/\b(?:women|females?|girls)\b/.test(t)?'female':'any';
 const consent=/\b(?:willing|volunteer(?:s|ed|ing)?|agree|consent|choose freely|of their own accord)\b/.test(t);
 const recruit=consent&&/\b(?:recruit|enlist|take|accept|form(?: a)? company)\b/.test(t)&&!/(?:do not|don't|never)\s+(?:recruit|enlist|take|accept)/.test(t);
 const ask=consent&&/\b(?:ask|willing|volunteer|agree|consent)\b/.test(t);
 if(/\b(?:force|conscript|compel)\b/.test(t)||!consent&&/\b(?:recruit|enlist|take)\b/.test(t))return null;
 return {type:'civilian_muster',minAge,maxAge,sex,mode:recruit?'recruit':ask?'ask':'count'};
}
export function validateCivilianMuster(s,a){
 if(!['keep','siege'].includes(s.kind)||!['count','ask','recruit'].includes(a.mode))return null;
 const minAge=Number(a.minAge),maxAge=Number(a.maxAge);
 if(!Number.isInteger(minAge)||!Number.isInteger(maxAge)||minAge<0||maxAge>99||minAge>maxAge||a.mode==='recruit'&&minAge<16)return null;
 return {minAge,maxAge,sex:['male','female','any'].includes(a.sex)?a.sex:'any',mode:a.mode};
}
export function assessCivilianRoll(s,d){
 const roll=ensureCivilianRoll(s),eligible=roll.filter(p=>p[4]===1&&p[0]>=d.minAge&&p[0]<=d.maxAge&&(d.sex==='any'||p[1]===(d.sex==='male'?1:0)));
 const result={present:s.civiliansInside,count:eligible.length,unfit:0,willing:0,declined:0,enlisted:0,previous:roll.filter(p=>p[4]===2&&p[0]>=d.minAge&&p[0]<=d.maxAge&&(d.sex==='any'||p[1]===(d.sex==='male'?1:0))).length};
 if(d.mode==='count')return result;
 const chance=Math.max(.08,Math.min(.80,.12+s.civilianConfidence*.004-(s.dailyShortage?.10:0)));
 for(const p of eligible){
  if(p[5]===-1)p[5]=p[3]<chance*1000?1:0;
  if(p[5]===0){result.declined++;continue;}
  result.willing++;
  if(!p[2]||p[0]<16){result.unfit++;continue;}
  if(d.mode==='recruit'){p[4]=2;result.enlisted++;}
 }
 return result;
}
