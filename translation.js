// Runs on the owner's device. No translation server, API key, or billing.
export const LANGS=['en','ko','ja'];
const clone=x=>JSON.parse(JSON.stringify(x));
export function fields(site){
 const out=[];const add=(object,key,path)=>{if(object?.[key]&&typeof object[key]==='object')out.push({object,key,path});};
 for(const k of ['name','description','location','imageAlt'])add(site.profile,k,'profile/'+k);
 for(const c of site.categories)for(const k of ['title','description'])add(c,k,'categories/'+c.id+'/'+k);
 for(const p of site.pages)for(const k of ['title','summary','blocks'])add(p,k,'pages/'+p.id+'/'+k);
 if(site.ui)for(const k of Object.keys(site.ui))add(site.ui,k,'ui/'+k);
 return out;
}
const fingerprint=value=>{let h=2166136261;for(const ch of JSON.stringify(value??'')){h^=ch.charCodeAt(0);h=Math.imul(h,16777619);}return (h>>>0).toString(16);};
export class TranslationSync{
 constructor({translate,onStatus=()=>{},document=globalThis.document}={}){this.translate=translate;this.onStatus=onStatus;this.document=document;this.snapshot=new Map();this.translators=new Map();}
 reset(site){this.snapshot=new Map(fields(site).map(f=>[f.path,clone(f.object[f.key])]));}
 async enable(source='en',progress=()=>{},onlyTarget){
  if(!globalThis.Translator)throw Error('이 브라우저는 기기 내 번역을 지원하지 않습니다. 데스크톱 Chrome에서 열어 번역을 활성화하세요. 기존 번역은 보존됩니다.');
  // create() calls start in the click handler, before awaiting model downloads.
  const targets=onlyTarget?[onlyTarget]:[LANGS.find(l=>l!==source&&!this.translators.has(source+'-'+l))].filter(Boolean);
  const jobs=targets.map(target=>{const key=source+'-'+target;if(this.translators.has(key))return Promise.resolve();return globalThis.Translator.create({sourceLanguage:source,targetLanguage:target,monitor:m=>m.addEventListener('downloadprogress',e=>progress(Math.round(e.loaded*100)))}).then(t=>this.translators.set(key,t));});
  await Promise.all(jobs);this.translate=async(text,s,t)=>{const translator=this.translators.get(s+'-'+t);if(!translator)throw Error('이 원문 언어의 번역을 먼저 활성화하세요 / Enable translation for this source language.');return translator.translate(text);};
 }
 async text(text,source,target,terms=[]){
  if(!text?.trim())return text||'';
  // Protected terms are split out, never submitted to the model.
  const escaped=[...new Set(terms.filter(Boolean))].sort((a,b)=>b.length-a.length).map(s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'));
  const chunks=escaped.length?text.split(new RegExp('('+escaped.join('|')+')','g')):[text];
  let result='';for(const chunk of chunks){if(!chunk||terms.includes(chunk)||!chunk.trim())result+=chunk;else result+=await this.translate(chunk,source,target);}return result;
 }
 async html(html,source,target,terms){const doc=this.document.implementation.createHTMLDocument('');doc.body.innerHTML=html;const visit=async node=>{if(node.nodeType===3){node.textContent=await this.text(node.textContent,source,target,terms);return;}if(node.nodeType!==1||node.matches('pre,code,[data-latex],[data-type="inline-math"],[data-type="block-math"],[translate="no"]'))return;for(const child of [...node.childNodes])await visit(child);for(const attr of ['alt','title'])if(node.hasAttribute(attr))node.setAttribute(attr,await this.text(node.getAttribute(attr),source,target,terms));};await visit(doc.body);return doc.body.innerHTML;}
 async value(value,source,target,terms){if(typeof value==='string')return this.text(value,source,target,terms);if(!Array.isArray(value))return clone(value);const blocks=clone(value);for(const b of blocks){if(b.type==='richtext')b.html=await this.html(b.html||'',source,target,terms);else if(!['code','math'].includes(b.type))for(const key of ['text','caption','alt'])if(typeof b[key]==='string')b[key]=await this.text(b[key],source,target,terms);}return blocks;}
 audit(site){return fields(site).map(f=>{const state=site.translationState?.[f.path];return {path:f.path,...state,stale:Boolean(state?.hash&&state.hash!==fingerprint(f.object[f.key][state.source||'en'])),missing:LANGS.filter(l=>!f.object[f.key][l]?.length)};});}
 async sync(site,{source:requested='en',force=false,manual=false,terms=[],pageId}={}){
  site.translationState??={};let complete=0,failed=0,protectedCount=0;
  for(const f of fields(site)){
   if(pageId&&!f.path.startsWith('pages/'+pageId+'/'))continue;
   const values=f.object[f.key],prior=this.snapshot.get(f.path);
   const state=site.translationState[f.path]||{source:'en',targets:{},locked:{}};
   const changed=prior?fingerprint(prior[requested])!==fingerprint(values[requested]):Boolean(values[requested]?.length);
   const retry=Object.values(state.targets).some(target=>target.status==='failed');
   const source=!changed&&retry?state.source:requested;
   const hash=fingerprint(values[source]);
   if(!changed&&!force&&!retry&&!(state.source===source&&state.hash&&state.hash!==hash))continue;
   if(!changed&&!values[source]?.length)continue;
   site.translationState[f.path]=state;
   if(manual&&changed){state.locked[source]=true;this.snapshot.set(f.path,clone(values));continue;}
   state.source=source;state.hash=hash;
   for(const target of LANGS.filter(l=>l!==source)){
    if(state.locked[target]){protectedCount++;continue;}
    if(!changed&&!force&&state.targets[target]?.status==='complete'&&state.targets[target].hash===hash)continue;
    const targetHash=fingerprint(values[target]);
    state.targets[target]={status:'translating',hash};this.onStatus(f.path,target,'translating');
    try{if(!this.translate)throw Error('번역 미활성화 / Translation is not enabled.');const result=await this.value(values[source],source,target,terms);if(fingerprint(values[source])!==hash)throw Error('원문이 변경되었습니다. 재시도하세요 / Source changed; retry.');if(fingerprint(values[target])!==targetHash){state.locked[target]=true;throw Error('Manual edit preserved.');}values[target]=result;state.targets[target]={status:'complete',hash};complete++;}
    catch(e){state.targets[target]={status:'failed',hash,error:e.message};failed++;}
    this.onStatus(f.path,target,state.targets[target].status);
   }
   this.snapshot.set(f.path,clone(values));
  }
  return {complete,failed,protected:protectedCount};
 }
}
