// Deploy on Workers Free only. Secrets belong in Worker secret bindings.
const REPO='justdobruce/justdobruce.github.io';
const OWNER_ID=267357763;
const SITE='https://justdobruce.github.io';
const encoder=new TextEncoder();
const decoder=new TextDecoder();
const MAX_BODY=12*1024*1024;
const fail=(status,message)=>{throw Object.assign(new Error(message),{status});};
const b64=bytes=>{let str='';for(let i=0;i<bytes.length;i+=8192)str+=String.fromCharCode(...bytes.subarray(i,i+8192));return btoa(str);};
const unb64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
const base64url=bytes=>b64(bytes).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
const fromurl=s=>unb64(s.replace(/-/g,'+').replace(/_/g,'/'));
const random=()=>base64url(crypto.getRandomValues(new Uint8Array(32)));
async function key(env){if(!env.SESSION_KEY&&!env.GITHUB_CLIENT_SECRET)fail(503,'Authentication has not been configured.');const raw=env.SESSION_KEY?unb64(env.SESSION_KEY):new Uint8Array(await crypto.subtle.digest('SHA-256',encoder.encode('justdobruce/session/v1:'+env.GITHUB_CLIENT_SECRET)));if(raw.length!==32)fail(503,'Invalid session configuration.');return crypto.subtle.importKey('raw',raw,'AES-GCM',false,['encrypt','decrypt']);}
async function seal(data,env){const iv=crypto.getRandomValues(new Uint8Array(12));const out=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:encoder.encode(REPO)},await key(env),encoder.encode(JSON.stringify(data)));return base64url(iv)+'.'+base64url(new Uint8Array(out));}
async function open(value,env,kind){try{const [iv,body]=String(value).split('.');const raw=await crypto.subtle.decrypt({name:'AES-GCM',iv:fromurl(iv),additionalData:encoder.encode(REPO)},await key(env),fromurl(body));const data=JSON.parse(decoder.decode(raw));if(data.kind!==kind||data.exp<Date.now())throw Error();return data;}catch{fail(401,'Session expired. Please sign in again.');}}
const cookie=(req,name)=>req.headers.get('Cookie')?.split(';').map(v=>v.trim()).find(v=>v.startsWith(name+'='))?.slice(name.length+1)||'';
const json=(body,status=200)=>new Response(JSON.stringify(body),{status,headers:{'Content-Type':'application/json; charset=utf-8'}});
function credentials(env){if(!env.GITHUB_CLIENT_ID||!env.GITHUB_CLIENT_SECRET)fail(503,'GitHub login has not been configured.');}
async function github(path,token,options={}){
  const res=await fetch('https://api.github.com'+path,{...options,headers:{Accept:'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28','User-Agent':'justdobruce-inline-editor',Authorization:'Bearer '+token,...(options.body?{'Content-Type':'application/json'}:{}),...options.headers}});
  if(!res.ok){if(res.status===401)fail(401,'GitHub authorization expired.');if(res.status===403)fail(403,'GitHub denied access or a free API limit was reached.');if(res.status===409||res.status===422)fail(409,'The repository changed. Reload the latest version before publishing.');fail(502,'GitHub request failed ('+res.status+').');}
  return res.status===204?{}:res.json();
}
async function authorize(req,env){
  const header=req.headers.get('Authorization')||'';if(!header.startsWith('Bearer '))fail(401,'Sign in required.');
  const session=await open(header.slice(7),env,'session');
  const user=await github('/user',session.token);
  if(user.id!==OWNER_ID||session.uid!==OWNER_ID)fail(403,'Only the website owner can edit this website.');
  const repo=await github('/repos/'+REPO,session.token);
  if(repo.full_name?.toLowerCase()!==REPO||!repo.permissions?.admin||!repo.permissions?.push)fail(403,'Owner repository write permission required.');
  return session;
}
async function head(token){return (await github('/repos/'+REPO+'/git/ref/heads/main',token)).object.sha;}
async function content(token,sha){const file=await github('/repos/'+REPO+'/contents/site.json?ref='+sha,token);if(file.encoding!=='base64')fail(413,'Content file exceeds supported size.');return JSON.parse(decoder.decode(unb64(file.content.replace(/\s/g,''))));}
const DRAFT_BRANCH='editor-drafts';
async function draftHead(token){const res=await fetch('https://api.github.com/repos/'+REPO+'/git/ref/heads/'+DRAFT_BRANCH,{headers:{Authorization:'Bearer '+token,Accept:'application/vnd.github+json','User-Agent':'justdobruce-inline-editor'}});if(res.status===404)return null;if(!res.ok)fail(502,'Could not read saved drafts.');return (await res.json()).object.sha;}
async function saveDraft(token,body){
 validateSite(body.site);if(!/^[a-f0-9]{40}$/.test(body.base||''))fail(400,'Missing main version.');
 if(await head(token)!==body.base)fail(409,'Published content changed. Reload before saving the draft.');
 const oldHead=await draftHead(token);if(oldHead!==(body.draftHead||null))fail(409,'Another device saved a newer draft. Nothing was overwritten.');
 const uploads=validateUploads(body.uploads),main=await github('/repos/'+REPO+'/git/commits/'+body.base,token);
 const tree=await github('/repos/'+REPO+'/git/trees/'+main.tree.sha+'?recursive=1',token);if(tree.truncated)fail(413,'Repository too large.');
 for(const file of uploads)if(tree.tree.some(e=>e.path===file.path))fail(409,'Upload filename already exists.');
 const site={...body.site,_draftBase:body.base,_draftSavedAt:new Date().toISOString()};delete site._editorDraft;
 const post=(path,data)=>github('/repos/'+REPO+path,token,{method:'POST',body:JSON.stringify(data)});
 const blob=await post('/git/blobs',{content:JSON.stringify(site,null,2)+'\n',encoding:'utf-8'}),entries=[{path:'site.json',mode:'100644',type:'blob',sha:blob.sha}];
 // Keep previously uploaded draft assets in the draft tree; main publication copies them atomically.
 const parent=oldHead?await github('/repos/'+REPO+'/git/commits/'+oldHead,token):main;
 for(const file of uploads){const b=await post('/git/blobs',{content:file.content,encoding:'base64'});entries.push({path:file.path,mode:'100644',type:'blob',sha:b.sha});}
 const nextTree=await post('/git/trees',{base_tree:parent.tree.sha,tree:entries});
 const commit=await post('/git/commits',{message:'Save editor draft (not deployed)',tree:nextTree.sha,parents:[oldHead||body.base]});
 if(oldHead)await github('/repos/'+REPO+'/git/refs/heads/'+DRAFT_BRANCH,token,{method:'PATCH',body:JSON.stringify({sha:commit.sha,force:false})});
 else await post('/git/refs',{ref:'refs/heads/'+DRAFT_BRANCH,sha:commit.sha});
 return {draftHead:commit.sha,savedAt:site._draftSavedAt,deploying:false};
}
export function validateSite(site){
  if(!site||!site.profile||!Array.isArray(site.pages)||!Array.isArray(site.categories))fail(400,'Invalid site data.');
  if(encoder.encode(JSON.stringify(site)).length>1024*1024)fail(413,'Content must be smaller than 1 MB.');
  const ids=new Set(),cats=new Set();
  for(const category of site.categories){if(!/^[a-z0-9-]+$/.test(category.id)||cats.has(category.id))fail(400,'Category IDs must be unique.');cats.add(category.id);}
  for(const page of site.pages){if(!/^[a-z0-9-]+$/.test(page.id)||ids.has(page.id)||cats.has(page.id))fail(400,'Page IDs must be unique and different from category IDs.');ids.add(page.id);if(!page.blocks||typeof page.blocks!=='object')fail(400,'Missing language blocks.');for(const lang of ['en','ko','ja'])if(page.blocks[lang]!==undefined&&!Array.isArray(page.blocks[lang]))fail(400,'Invalid blocks.');if(page.category&&!cats.has(page.category))fail(400,'Unknown category: '+page.category);}
  if(!ids.has('about'))fail(400,'The About me page must be preserved.');
  for(const list of [site.pages,site.categories])for(const item of list){const visited=new Set([item.id]);let cursor=item;while(cursor.parent){if(visited.has(cursor.parent))fail(400,'Circular parent relationship.');visited.add(cursor.parent);cursor=list.find(x=>x.id===cursor.parent);if(!cursor)fail(400,'Parent does not exist.');}}
  return site;
}
async function readBody(req){if(Number(req.headers.get('Content-Length'))>MAX_BODY)fail(413,'Upload too large.');const reader=req.body?.getReader();if(!reader)fail(400,'Missing request body.');let size=0;const parts=[];while(true){const {value,done}=await reader.read();if(done)break;size+=value.length;if(size>MAX_BODY){await reader.cancel();fail(413,'Upload too large.');}parts.push(value);}const bytes=new Uint8Array(size);let offset=0;for(const p of parts){bytes.set(p,offset);offset+=p.length;}try{return JSON.parse(decoder.decode(bytes));}catch{fail(400,'Invalid JSON.');}}
export function validateUploads(uploads=[]){
  if(!Array.isArray(uploads)||uploads.length>10)fail(400,'At most 10 files per publication.');let total=0;const paths=new Set();
  for(const file of uploads){if(!/^uploads\/inline-[a-z0-9-]+\.(jpg|jpeg|png|webp|gif|pdf)$/.test(file.path)||paths.has(file.path))fail(400,'Invalid upload path.');paths.add(file.path);if(typeof file.content!=='string'||!/^[A-Za-z0-9+/]*={0,2}$/.test(file.content)||file.content.length%4)fail(400,'Invalid upload.');const bytes=unb64(file.content);total+=bytes.length;if(bytes.length>3*1024*1024||total>8*1024*1024)fail(413,'File limit is 3 MB each and 8 MB in total.');
    const ext=file.path.split('.').pop();const valid=ext==='pdf'?decoder.decode(bytes.slice(0,5))==='%PDF-':ext==='png'?b64(bytes.slice(0,8))==='iVBORw0KGgo=':ext==='gif'?decoder.decode(bytes.slice(0,6)).startsWith('GIF8'):ext==='webp'?decoder.decode(bytes.slice(0,4))==='RIFF'&&decoder.decode(bytes.slice(8,12))==='WEBP':bytes[0]===255&&bytes[1]===216&&bytes[2]===255;
    if(!valid)fail(400,'File contents do not match the extension.');
  }
  return uploads;
}
async function publish(token,body){
  if(!/^[a-f0-9]{40}$/.test(body.base||''))fail(400,'Missing base version.');validateSite(body.site);const uploads=validateUploads(body.uploads);
  if(await head(token)!==body.base)fail(409,'Changes from Pages CMS or another editor were detected. Your draft was not overwritten. Download your draft, then reload the latest content.');
  const old=await github('/repos/'+REPO+'/git/commits/'+body.base,token);
  const existing=await github('/repos/'+REPO+'/git/trees/'+old.tree.sha+'?recursive=1',token);if(existing.truncated)fail(413,'Repository tree too large to validate safely.');
  for(const f of uploads)if(existing.tree.some(e=>e.path===f.path))fail(409,'Upload filename already exists.');
  const post=(path,data)=>github('/repos/'+REPO+path,token,{method:'POST',body:JSON.stringify(data)});
  const blob=await post('/git/blobs',{content:JSON.stringify(body.site,null,2)+'\n',encoding:'utf-8'});
  const entries=[{path:'site.json',mode:'100644',type:'blob',sha:blob.sha}];
  if(body.draftHead){
    if(!/^[a-f0-9]{40}$/.test(body.draftHead)||await draftHead(token)!==body.draftHead)fail(409,'A newer draft exists. Reload before publication.');
    const saved=await content(token,body.draftHead);if(saved._draftBase!==body.base)fail(409,'Saved draft is based on another published version.');
    const draftCommit=await github('/repos/'+REPO+'/git/commits/'+body.draftHead,token),draftTree=await github('/repos/'+REPO+'/git/trees/'+draftCommit.tree.sha+'?recursive=1',token);
    if(draftTree.truncated)fail(413,'Draft tree too large.');const serialized=JSON.stringify(body.site);
    for(const file of draftTree.tree)if(file.type==='blob'&&/^uploads\/inline-[a-f0-9-]+\.(jpg|jpeg|png|webp|gif|pdf)$/.test(file.path)&&serialized.includes(file.path)&&!existing.tree.some(e=>e.path===file.path)&&!uploads.some(e=>e.path===file.path))entries.push({path:file.path,mode:'100644',type:'blob',sha:file.sha});
  }
  for(const f of uploads){const b=await post('/git/blobs',{content:f.content,encoding:'base64'});entries.push({path:f.path,mode:'100644',type:'blob',sha:b.sha});}
  const tree=await post('/git/trees',{base_tree:old.tree.sha,tree:entries});
  const commit=await post('/git/commits',{message:'Update website content via inline editor',tree:tree.sha,parents:[body.base]});
  // A sibling commit is rejected if main advanced after our initial check. Never force.
  await github('/repos/'+REPO+'/git/refs/heads/main',token,{method:'PATCH',body:JSON.stringify({sha:commit.sha,force:false})});
  return {head:commit.sha,url:'https://github.com/'+REPO+'/commit/'+commit.sha,deploying:true};
}
function authPage(session,env,error=''){
  const nonce=random();const payload=JSON.stringify({kind:'bruce-editor-auth',...(session?{session}:{error})}).replace(/</g,'\\u003c');
  const html=`<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>justdobruce 관리자 로그인</title><body><h1>${error?'로그인할 수 없습니다':'로그인이 완료되었습니다'}</h1><p>${error?'GitHub 계정과 앱 설치 권한을 확인하세요.':'이 창을 닫고 홈페이지로 돌아가세요. 연결되지 않았다면 관리자 로그인을 다시 누르세요.'}</p><a href="${SITE}/">홈페이지로 돌아가기</a><script nonce="${nonce}">if(window.opener){window.opener.postMessage(${payload},${JSON.stringify(SITE)});window.close();}</script></body></html>`;
  return new Response(html,{headers:{'Content-Type':'text/html; charset=utf-8','Content-Security-Policy':`default-src 'none'; script-src 'nonce-${nonce}'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'`,...(session?{'Set-Cookie':'__Host-bruce_session='+session+'; Path=/; Max-Age=3600; Secure; HttpOnly; SameSite=Lax'}:{})}});
}
async function route(req,env){
  const url=new URL(req.url),path=url.pathname;
  if(path==='/health')return json({service:'justdobruce-editor',configured:Boolean(env.GITHUB_CLIENT_ID&&env.GITHUB_CLIENT_SECRET),storage:'GitHub',planRequired:'Workers Free'});
  credentials(env);
  if(path==='/auth/login'&&req.method==='GET'){
    const prior=cookie(req,'__Host-bruce_session');if(prior){try{const s=await open(prior,env,'session');await authorize(new Request(req.url,{headers:{Authorization:'Bearer '+prior}}),env);return authPage(prior,env);}catch{}}
    const state=random(),verifier=random();const challenge=base64url(new Uint8Array(await crypto.subtle.digest('SHA-256',encoder.encode(verifier))));
    const data=await seal({kind:'oauth',state,verifier,exp:Date.now()+600000},env);
    const redirect=new URL('https://github.com/login/oauth/authorize');redirect.search=new URLSearchParams({client_id:env.GITHUB_CLIENT_ID,redirect_uri:url.origin+'/auth/callback',state,code_challenge:challenge,code_challenge_method:'S256'}).toString();
    return new Response(null,{status:302,headers:{Location:redirect.href,'Set-Cookie':'__Host-bruce_oauth='+data+'; Path=/; Max-Age=600; Secure; HttpOnly; SameSite=Lax'}});
  }
  if(path==='/auth/callback'&&req.method==='GET'){
    const state=await open(cookie(req,'__Host-bruce_oauth'),env,'oauth');if(!url.searchParams.get('code')||url.searchParams.get('state')!==state.state)fail(401,'Invalid OAuth state.');
    const res=await fetch('https://github.com/login/oauth/access_token',{method:'POST',headers:{Accept:'application/json','Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({client_id:env.GITHUB_CLIENT_ID,client_secret:env.GITHUB_CLIENT_SECRET,code:url.searchParams.get('code'),redirect_uri:url.origin+'/auth/callback',code_verifier:state.verifier,repository_id:'1476438627'})});
    const data=await res.json();if(!res.ok||!data.access_token)fail(401,'GitHub login failed.');
    const user=await github('/user',data.access_token);if(user.id!==OWNER_ID)fail(403,'Only the owner can sign in.');
    const session=await seal({kind:'session',token:data.access_token,uid:user.id,exp:Date.now()+Math.min(3600,data.expires_in||3600)*1000},env);
    await authorize(new Request(req.url,{headers:{Authorization:'Bearer '+session}}),env);
    const out=authPage(session,env);out.headers.append('Set-Cookie','__Host-bruce_oauth=; Path=/; Max-Age=0; Secure; HttpOnly; SameSite=Lax');return out;
  }
  if(path.startsWith('/api/')){
    if(req.headers.get('Origin')!==SITE)fail(403,'Origin not permitted.');
    const session=await authorize(req,env),token=session.token;
    if(path==='/api/session'&&req.method==='GET')return json({login:'justdobruce',owner:true});
    if(path==='/api/content'&&req.method==='GET'){const version=await head(token);return json({head:version,site:await content(token,version)});}
    if(path==='/api/draft'&&req.method==='GET'){const sha=await draftHead(token);return json(sha?{draftHead:sha,site:await content(token,sha)}:{draftHead:null});}
    if(path==='/api/draft'&&req.method==='POST'){if(!req.headers.get('Content-Type')?.startsWith('application/json'))fail(415,'JSON required.');return json(await saveDraft(token,await readBody(req)));}
    if(path==='/api/publish'&&req.method==='POST'){if(!req.headers.get('Content-Type')?.startsWith('application/json'))fail(415,'JSON required.');return json(await publish(token,await readBody(req)));}
    if(path==='/api/history'&&req.method==='GET'){const commits=await github('/repos/'+REPO+'/commits?path=site.json&per_page=20',token);return json(commits.map(c=>({sha:c.sha,message:c.commit.message,date:c.commit.author.date,url:c.html_url})));}
    if(path==='/api/version'&&req.method==='GET'){const sha=url.searchParams.get('sha');if(!/^[a-f0-9]{40}$/.test(sha||''))fail(400,'Invalid version.');return json({site:await content(token,sha)});}
    if(path==='/api/logout'&&req.method==='POST'){
      const res=await fetch('https://api.github.com/applications/'+env.GITHUB_CLIENT_ID+'/token',{method:'DELETE',headers:{Authorization:'Basic '+btoa(env.GITHUB_CLIENT_ID+':'+env.GITHUB_CLIENT_SECRET),'Content-Type':'application/json','User-Agent':'justdobruce-inline-editor',Accept:'application/vnd.github+json'},body:JSON.stringify({access_token:token})});
      if(!res.ok&&res.status!==404)fail(502,'Could not revoke the session. Retry logout.');
      return json({loggedOut:true});
    }
  }
  fail(404,'Not found.');
}
export default {async fetch(req,env){
  const origin=req.headers.get('Origin');let res;
  try{if(req.method==='OPTIONS'){if(origin!==SITE)fail(403,'Origin not permitted.');res=new Response(null,{status:204,headers:{'Access-Control-Allow-Methods':'GET, POST, OPTIONS','Access-Control-Allow-Headers':'Authorization, Content-Type','Access-Control-Max-Age':'600'}});}else res=await route(req,env);}catch(e){res=json({error:e.status?e.message:'Server error. No changes were published.'},e.status||500);}
  res.headers.set('Cache-Control','no-store');res.headers.set('X-Content-Type-Options','nosniff');res.headers.set('Referrer-Policy','no-referrer');res.headers.set('Vary','Origin');
  if(origin===SITE)res.headers.set('Access-Control-Allow-Origin',SITE);
  return res;
}};
export const testing={seal,open,publish,authorize,saveDraft};
