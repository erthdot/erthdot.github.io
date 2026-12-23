// Presentation-only grouping and counts. Never mutates stored tasks.
export const stageCounts=entries=>{
 const total=entries.length,done=entries.filter(t=>t.done===true).length;
 return {total,done,open:total-done,pct:total?Math.round(100*done/total):0};
};
const splitTitle=title=>{
 const m=/^(.{2,55}?)(?:\s+[—–|]\s+|\s+-\s+|:\s+)(.+)$/.exec(String(title||''));
 return m?{prefix:m[1].trim(),detail:m[2].trim()}:null;
};
export function checklistGroups(entries){
 const occurrences=new Map();
 for(const t of entries){const a=splitTitle(t.title);if(a){const k=a.prefix.toLowerCase();occurrences.set(k,(occurrences.get(k)||0)+1);}}
 const groups=new Map();
 for(const t of entries){
  const a=splitTitle(t.title),key=a&&occurrences.get(a.prefix.toLowerCase())>1?a.prefix.toLowerCase():'__general';
  if(!groups.has(key))groups.set(key,{title:key==='__general'?'Project tasks':a.prefix,items:[]});
  groups.get(key).items.push({task:t,label:key==='__general'?t.title:a.detail});
 }
 return [...groups.values()];
}
export function previewMode(owner,view){return owner===true&&view==='client'?'client-preview':'normal';}
