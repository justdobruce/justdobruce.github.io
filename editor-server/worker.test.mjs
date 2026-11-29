import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import worker,{testing,validateSite,validateUploads} from './worker.mjs';
import {clone,translated,addPage,deletePage,deleteCategory,editableBlocks,moveBlock,safeUploadName} from '../editor-core.js';
const source=JSON.parse(fs.readFileSync(new URL('../site.json',import.meta.url)));
const env={GITHUB_CLIENT_ID:'test-client',GITHUB_CLIENT_SECRET:'test-secret',SESSION_KEY:Buffer.alloc(32,7).toString('base64')};
const siteOrigin='https://justdobruce.github.io';
const nativeFetch=globalThis.fetch;
let remoteHead='a'.repeat(40),remoteDraft=null,race=false,calls=[],uid=267357763,permission=true,revoked=false;
const reply=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{'Content-Type':'application/json'}});
function mockGitHub(){calls=[];race=false;remoteHead='a'.repeat(40);remoteDraft=null;uid=267357763;permission=true;revoked=false;globalThis.fetch=async(url,opts={})=>{
  const path=new URL(url).pathname,body=opts.body?JSON.parse(opts.body):{};calls.push({path,body,method:opts.method||'GET'});
  if(path==='/user')return revoked?reply({},401):reply({id:uid,login:'justdobruce'});
  if(path==='/repos/justdobruce/justdobruce.github.io')return reply({full_name:'justdobruce/justdobruce.github.io',permissions:{admin:permission,push:permission}});
  if(path.endsWith('/git/ref/heads/main'))return reply({object:{sha:remoteHead}});
  if(path.endsWith('/git/ref/heads/editor-drafts'))return remoteDraft?reply({object:{sha:remoteDraft}}):reply({},404);
  if(path.endsWith('/git/refs')){remoteDraft=body.sha;return reply({object:{sha:body.sha}});}
  if(path.endsWith('/git/refs/heads/editor-drafts')){if(race)return reply({},422);assert.equal(body.force,false);remoteDraft=body.sha;return reply({object:{sha:body.sha}});}
  if(remoteDraft&&path.endsWith('/git/commits/'+remoteDraft))return reply({tree:{sha:'b'.repeat(40)}});
  if(path.endsWith('/contents/site.json'))return reply({encoding:'base64',content:Buffer.from(JSON.stringify(source)).toString('base64')});
  if(path.endsWith('/git/commits/'+remoteHead))return reply({tree:{sha:'b'.repeat(40)}});
  if(path.endsWith('/git/trees/'+'b'.repeat(40)))return reply({tree:[{path:'site.json'}]});
  if(path.endsWith('/git/blobs'))return reply({sha:'c'.repeat(40)});
  if(path.endsWith('/git/trees'))return reply({sha:'d'.repeat(40)});
  if(path.endsWith('/git/commits'))return reply({sha:'e'.repeat(40)});
  if(path.endsWith('/git/refs/heads/main')){if(race)return reply({},422);assert.equal(body.force,false);remoteHead=body.sha;return reply({object:{sha:body.sha}});}
  if(path.endsWith('/applications/test-client/token')){revoked=true;return new Response(null,{status:204});}
  throw Error('Unexpected GitHub request '+url);
};}
async function session(extra={}){return testing.seal({kind:'session',uid:267357763,token:'test-token',exp:Date.now()+60000,...extra},env);}
async function api(path,{token,origin=siteOrigin,body}={}){return worker.fetch(new Request('https://test.workers.dev'+path,{method:body?'POST':'GET',headers:{Origin:origin,...(token?{Authorization:'Bearer '+token}:{}),...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})}),env);}
test.after(()=>{globalThis.fetch=nativeFetch;});
test('latest CMS content validates without data migration',()=>assert.equal(validateSite(source),source));
test('English category rename preserves Korean, Japanese and unknown fields',()=>{const s=clone(source),c=s.categories[0];c.extra={preserve:true};const old=clone(c);translated(c,'title','en','Exploration');assert.equal(c.title.en,'Exploration');assert.equal(c.title.ko,old.title.ko);assert.equal(c.title.ja,old.title.ja);assert.deepEqual(c.extra,old.extra);});
test('new post belongs under Physical AI and has independent language blocks',()=>{const s=clone(source);const p=addPage(s,{id:'new-study',category:'explorations',parent:'physical-ai',title:'What I want to study',lang:'en'});p.blocks.en.push({type:'paragraph',text:'Draft'});p.blocks.ko.push({type:'paragraph',text:'별도 본문'});assert.equal(validateSite(s),s);assert.notEqual(p.blocks.en,p.blocks.ko);deletePage(s,p.id);assert.equal(s.pages.length,source.pages.length);});
test('block ordering and fallback edit preserve source language',()=>{const p={blocks:{en:[{type:'paragraph',text:'one'},{type:'heading',text:'two'}],ko:[]}};editableBlocks(p,'ko')[0].text='하나';moveBlock(p,'ko',0,1);assert.equal(p.blocks.en[0].text,'one');assert.equal(p.blocks.ko[1].text,'하나');});
test('parent deletion is rejected while children exist',()=>{const s=clone(source);addPage(s,{id:'child-study',category:'explorations',parent:'physical-ai',title:'Study'});assert.throws(()=>deletePage(s,'physical-ai'));});
test('About and populated category deletion are rejected',()=>{assert.throws(()=>deletePage(clone(source),'about'));assert.throws(()=>deleteCategory(clone(source),'hobbies'));});
test('cycles and duplicate IDs are rejected',()=>{const s=clone(source);s.pages[1].parent=s.pages[1].id;assert.throws(()=>validateSite(s));const d=clone(source);d.pages.push(clone(d.pages[0]));assert.throws(()=>validateSite(d));});
test('active file types and oversize uploads are rejected',()=>{assert.throws(()=>safeUploadName({name:'x.html',size:2}));assert.throws(()=>safeUploadName({name:'x.png',size:4*1024*1024}));assert.throws(()=>validateUploads([{path:'index.html',content:'AAAA'}]));assert.throws(()=>validateUploads([{path:'uploads/inline-a.jpg',content:Buffer.from('<html>').toString('base64')}]));});
test('valid new PDF upload accepted',()=>assert.equal(validateUploads([{path:'uploads/inline-test.pdf',content:Buffer.from('%PDF-1.7\n').toString('base64')}]).length,1));
test('session is encrypted and tampering/expiry is rejected',async()=>{const value=await session();assert.ok(!value.includes('test-token'));assert.equal((await testing.open(value,env,'session')).uid,267357763);await assert.rejects(()=>testing.open(value.slice(0,-3)+'abc',env,'session'));await assert.rejects(()=>testing.open(awaitToken,env,'session'));});
const awaitToken=await session({exp:Date.now()-1000});
test('visitor cannot read administrator API or publish',async()=>{mockGitHub();assert.equal((await api('/api/content')).status,401);assert.equal((await api('/api/publish',{body:{}})).status,401);assert.equal(calls.length,0);});
test('wrong origin is rejected even with an authentic session',async()=>{mockGitHub();assert.equal((await api('/api/content',{token:await session(),origin:'https://attacker.example'})).status,403);assert.equal(calls.length,0);});
test('non-owner and missing repository write rights are rejected',async()=>{mockGitHub();uid=123;assert.equal((await api('/api/content',{token:await session()})).status,403);uid=267357763;permission=false;assert.equal((await api('/api/content',{token:await session()})).status,403);});
test('authorized load returns latest repository version',async()=>{mockGitHub();const res=await api('/api/content',{token:await session()});assert.equal(res.status,200);const data=await res.json();assert.equal(data.head,remoteHead);assert.deepEqual(data.site,source);});
test('stale version is rejected before creating any Git objects',async()=>{mockGitHub();const res=await api('/api/publish',{token:await session(),body:{base:'f'.repeat(40),site:source,uploads:[]}});assert.equal(res.status,409);assert.ok(!calls.some(c=>c.method==='POST'));});
test('publication atomically changes only site.json and validated uploads',async()=>{mockGitHub();const res=await api('/api/publish',{token:await session(),body:{base:remoteHead,site:source,uploads:[{path:'uploads/inline-test.pdf',content:Buffer.from('%PDF-1.7').toString('base64')}]}});assert.equal(res.status,200);const tree=calls.find(c=>c.path.endsWith('/git/trees')&&c.method==='POST').body;assert.deepEqual(tree.tree.map(v=>v.path),['site.json','uploads/inline-test.pdf']);const commit=calls.find(c=>c.path.endsWith('/git/commits')&&c.method==='POST').body;assert.deepEqual(commit.parents,['a'.repeat(40)]);assert.equal(remoteHead,'e'.repeat(40));});
test('race after initial read is rejected by non-forced reference update',async()=>{mockGitHub();race=true;const res=await api('/api/publish',{token:await session(),body:{base:remoteHead,site:source,uploads:[]}});assert.equal(res.status,409);assert.equal(remoteHead,'a'.repeat(40));});
test('logout revokes token; copied session cannot be reused',async()=>{mockGitHub();const token=await session();assert.equal((await api('/api/logout',{token,body:{}})).status,200);assert.equal((await api('/api/content',{token})).status,401);});
test('OAuth state and API CORS fail closed',async()=>{const callback=await worker.fetch(new Request('https://test.workers.dev/auth/callback?code=wrong&state=wrong'),env);assert.equal(callback.status,401);const preflight=await worker.fetch(new Request('https://test.workers.dev/api/publish',{method:'OPTIONS',headers:{Origin:'https://attacker.example'}}),env);assert.equal(preflight.status,403);assert.equal(preflight.headers.get('Access-Control-Allow-Origin'),null);});
test('server-only secret derives encryption key and rotation invalidates sessions',async()=>{const single={GITHUB_CLIENT_ID:'test-client',GITHUB_CLIENT_SECRET:'test-high-entropy-secret'};const sealed=await testing.seal({kind:'session',exp:Date.now()+60000,uid:267357763},single);assert.equal((await testing.open(sealed,single,'session')).uid,267357763);await assert.rejects(()=>testing.open(sealed,{...single,GITHUB_CLIENT_SECRET:'rotated-test-secret'},'session'));});
test('draft save creates only editor-drafts, preserving main and disabling deployment',async()=>{mockGitHub();const res=await api('/api/draft',{token:await session(),body:{base:remoteHead,draftHead:null,site:source,uploads:[]}});assert.equal(res.status,200);assert.equal((await res.json()).deploying,false);assert.equal(remoteHead,'a'.repeat(40));assert.equal(remoteDraft,'e'.repeat(40));assert.ok(!calls.some(c=>c.path.endsWith('/git/refs/heads/main')));});
test('draft conflict and changed main reject before writing; guests cannot save drafts',async()=>{mockGitHub();assert.equal((await api('/api/draft',{body:{}})).status,401);remoteDraft='f'.repeat(40);const token=await session();assert.equal((await api('/api/draft',{token,body:{base:remoteHead,draftHead:null,site:source,uploads:[]}})).status,409);assert.ok(!calls.some(c=>c.method==='POST'));assert.equal((await api('/api/draft',{token,body:{base:'0'.repeat(40),draftHead:remoteDraft,site:source,uploads:[]}})).status,409);});
test('draft updates use non-forced CAS and preserve first parent',async()=>{mockGitHub();remoteDraft='f'.repeat(40);const res=await api('/api/draft',{token:await session(),body:{base:remoteHead,draftHead:remoteDraft,site:source,uploads:[]}});assert.equal(res.status,200);assert.deepEqual(calls.find(c=>c.path.endsWith('/git/commits')&&c.method==='POST').body.parents,['f'.repeat(40)]);assert.equal(remoteHead,'a'.repeat(40));});
