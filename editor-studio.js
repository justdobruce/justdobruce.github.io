import {TranslationSync} from './translation.js?v=translation-quality-1';
import {LANGS,TARGET_LANGS,languageNames} from './languages.js';
import {addPage,clone} from './editor-core.js?v=zh-hans-1';
const languageOptions=Object.entries(languageNames);
const words={en:{posts:'Manage posts',write:'Write',edit:'Edit article',search:'Search titles',all:'All categories',draft:'Draft',live:'Published',save:'Save draft',publish:'Publish',preview:'Preview',close:'Close',title:'Title',category:'Category',parent:'Parent page',language:'Writing language',move:'Move',remove:'Delete',up:'Up',down:'Down',date:'Created',status:'Status',empty:'No posts',autosave:'Auto-save to GitHub every 30 seconds after changes',translation:'Translation',enable:'Enable on-device translation',retry:'Translate / retry',manual:'Protect this language as a manual translation',source:'Source language',audit:'Translation status',restore:'Resume saved draft',public:'Draft files and their history are accessible in this public repository.',saved:'Draft saved to GitHub. The public page has not changed.',pending:'Unsaved changes',terms:'Protected terms (one per line)',apply:'Apply',cancel:'Cancel'},ko:{posts:'글 관리',write:'새 글 쓰기',edit:'글 수정',search:'제목 검색',all:'모든 카테고리',draft:'임시저장',live:'발행됨',save:'임시저장',publish:'발행하기',preview:'미리보기',close:'닫기',title:'제목',category:'카테고리',parent:'상위 페이지',language:'작성 언어',move:'이동',remove:'삭제',up:'위로',down:'아래로',date:'작성일',status:'상태',empty:'게시글이 없습니다',autosave:'변경 후 30초마다 GitHub에 자동 임시저장',translation:'번역',enable:'기기 내 자동 번역 활성화',retry:'번역 / 재시도',manual:'이 언어의 수동 번역을 덮어쓰지 않도록 보호',source:'원문 언어',audit:'번역 상태',restore:'저장된 초안 이어쓰기',public:'공개 저장소이므로 초안 파일과 변경 이력도 접근 가능합니다.',saved:'GitHub에 임시저장했습니다. 공개 페이지는 변경하지 않았습니다.',pending:'저장하지 않은 변경사항',terms:'보호할 전문용어·고유명사 (한 줄에 하나)',apply:'적용',cancel:'취소'},ja:{posts:'記事管理',write:'新しい記事',edit:'記事を編集',search:'タイトル検索',all:'すべてのカテゴリー',draft:'下書き',live:'公開済み',save:'下書き保存',publish:'公開する',preview:'プレビュー',close:'閉じる',title:'タイトル',category:'カテゴリー',parent:'親ページ',language:'執筆言語',move:'移動',remove:'削除',up:'上へ',down:'下へ',date:'作成日',status:'状態',empty:'記事がありません',autosave:'変更後30秒ごとにGitHubへ自動保存',translation:'翻訳',enable:'端末内翻訳を有効にする',retry:'翻訳・再試行',manual:'この言語の手動翻訳を保護する',source:'原文の言語',audit:'翻訳の状態',restore:'保存した下書きを再開',public:'公開リポジトリのため下書きと変更履歴にもアクセスできます。',saved:'GitHubに下書きを保存しました。公開ページは変わりません。',pending:'未保存の変更',terms:'保護する専門用語・固有名詞（1行ずつ）',apply:'適用',cancel:'キャンセル'},'zh-Hans':{posts:'管理文章',write:'撰写新文章',edit:'编辑文章',search:'搜索标题',all:'所有分类',draft:'草稿',live:'已发布',save:'保存草稿',publish:'发布',preview:'预览',close:'关闭',title:'标题',category:'分类',parent:'上级页面',language:'编辑语言',move:'移动',remove:'删除',up:'上移',down:'下移',date:'创建日期',status:'状态',empty:'暂无文章',autosave:'修改后 30 秒自动保存草稿到 GitHub',translation:'翻译',enable:'启用设备端翻译',retry:'翻译或重试',manual:'保护此语言的手动译文',source:'原文语言',audit:'翻译状态',restore:'继续编辑已保存的草稿',public:'此仓库为公开仓库，草稿文件和历史记录均可访问。',saved:'草稿已保存到 GitHub。公开页面未变更。',pending:'有未保存的修改',terms:'保留原文的术语和专有名词（每行一项）',apply:'应用',cancel:'取消'}};
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function createStudio(bridge){
 const {getSite,language,notify,changed,request,uploadFile,saveDraft,publish,active,current,redraw}=bridge;
 const W=()=>words[language()],text=v=>typeof v==='string'?v:v?.[language()]||v?.en||'';
 let composeDialog,editor,model,writeLang='en',protect=false,timer,syncTimer,translationJob;
 const sync=new TranslationSync({onStatus:(path,l,status)=>{if(status==='translating')notify(W().translation+': '+path+' → '+l);}});
 const act=fn=>async()=>{try{await fn();}catch(e){notify(e.message);const out=composeDialog?.querySelector('.studio-status');if(out)out.textContent=e.message;}};
 const btn=(name,fn)=>{const b=document.createElement('button');b.type='button';b.textContent=name;b.onclick=act(fn);return b;};
 const select=(options,value,change)=>{const e=document.createElement('select');for(const [v,label] of options){const o=document.createElement('option');o.value=v;o.textContent=label;e.append(o);}e.value=value;e.onchange=change;return e;};
 function dialog(title,cls=''){const d=document.createElement('dialog');d.className='studio-dialog '+cls;const h=document.createElement('h2');h.textContent=title;d.append(h);document.body.append(d);d.showModal();return d;}
 const setStatus=msg=>{notify(msg);const el=composeDialog?.querySelector('.studio-status');if(el)el.textContent=msg;};
 function setSnapshot(site){sync.reset(site);}
 function scheduleSave(){clearTimeout(timer);timer=setTimeout(()=>{if(active())void act(()=>saveDraft())();},30000);}
 function cancelAutoSave(){clearTimeout(timer);}
 function onChanged({manual=false,sourceLanguage=language()}={}){
  sync.recordManualEdit(getSite(),sourceLanguage,manual);
  scheduleSave();
  clearTimeout(syncTimer);
  syncTimer=setTimeout(()=>{if(active())void act(()=>translate())();},1500);
 }
 async function translate({pageId,onlyTarget,markDirty=true,useFallback=true}={}){
  while(translationJob)await translationJob;
  const site=getSite();
  translationJob=sync.sync(site,{pageId,onlyTarget,useFallback});
  try{
   const result=await translationJob;
   if(getSite()===site&&(result.complete||result.failed)){
    if(result.updated&&markDirty)bridge.markDirty();
    setStatus(`${W().translation}: ${result.complete} ✓ · ${result.failed} ⚠`);
    if(!composeDialog)redraw();
   }
   return result;
  }finally{translationJob=undefined;}
 }
 async function enable(target){
  setStatus(W().translation+'…');
  await sync.enable(target,p=>setStatus(languageNames[target]+' '+p+'%'));
  setStatus(W().enable+' ✓ '+languageNames[target]);
  await translate({onlyTarget:target});
 }
 function enableButtons(){return TARGET_LANGS.map(lang=>btn(W().enable+' → '+languageNames[lang],()=>enable(lang)));}
 function translationPanel(){
 const d=dialog(W().audit),controls=document.createElement('div');controls.className='studio-controls';
 const source=document.createElement('span');source.textContent=W().source+' · English';
 controls.append(source,...enableButtons(),btn(W().retry,async()=>{await translate({useFallback:true});draw();}));d.append(controls);
 const glossary=document.createElement('textarea');glossary.value=(getSite().translationGlossary||['Bruce','justdobruce','GitHub','SKKU','KAI','AI','AGI']).join('\n');glossary.setAttribute('aria-label',W().terms);const gl=document.createElement('label');gl.append(document.createTextNode(W().terms),glossary);d.append(gl,btn(W().apply,()=>{getSite().translationGlossary=glossary.value.split('\n').map(v=>v.trim()).filter(Boolean);changed();}));
 const list=document.createElement('div');list.className='translation-list';d.append(list);function draw(){list.replaceChildren();for(const item of sync.audit(getSite())){const row=document.createElement('p');row.textContent=item.path+(item.stale.length?' ⚠ '+item.stale.join(', '):'')+' · '+LANGS.map(l=>l+': '+(item.locked?.[l]?'🔒':item.targets?.[l]?.status|| (item.missing.includes(l)?'missing':'not checked'))).join(' / ');if(item.targets)for(const [l,state] of Object.entries(item.targets))if(state.error)row.append(document.createTextNode(' · '+l+': '+state.error));for(const l of TARGET_LANGS){row.append(btn((item.locked?.[l]?'Unlock ':'Lock ')+l,()=>{const st=getSite().translationState??={};st[item.path]??={source:'en',targets:{},locked:{}};st[item.path].locked??={};st[item.path].locked[l]=!st[item.path].locked[l];bridge.markDirty();draw();}));}list.append(row);}}draw();d.append(btn(W().close,()=>d.close()));d.addEventListener('close',()=>d.remove());}
 function blocksHTML(page,l){return (page.blocks?.[l]?.length?page.blocks[l]:page.blocks?.en||[]).map(b=>{switch(b.type){case'richtext':return window.BruceRich.cleanHTML(b.html);case'heading':return `<${['h2','h3','h4'].includes(b.level)?b.level:'h2'}>${esc(b.text)}</${['h2','h3','h4'].includes(b.level)?b.level:'h2'}>`;case'paragraph':case'intro':case'eyebrow':return '<p>'+esc(b.text).replace(/\n/g,'<br>')+'</p>';case'image':return `<img src="${esc(b.src)}" alt="${esc(b.alt||'')}"/><p>${esc(b.caption||'')}</p>`;case'video':return `<div data-video="${esc(b.file||b.url)}"></div>`;case'button':return `<p><a href="${esc(b.page?'#/page/'+b.page:b.url)}">${esc(b.text)}</a></p>`;case'divider':return '<hr>';default:return '';}}).join('');}
 async function compose(page,context=current()){
  if(!active())return;const {createEditor,insertPhoto}=await import('./vendor/richtext.js?v=photo-align-1');if(composeDialog)composeDialog.close();
  writeLang='en';protect=false;const isNew=!page;const site=getSite();
  if(isNew){
   const parent=context.page?.id==='about'?'':context.page?.id||'';
   const category=context.page?.category||context.category?.id||site.categories[0]?.id||'';
   model=addPage(site,{id:'post-'+crypto.randomUUID(),category,parent});
   model.published=false;
   model.createdAt=new Date().toISOString();
  }else model=page;
  const originalTranslationState=Object.fromEntries(Object.entries(site.translationState||{})
    .filter(([path])=>path.startsWith('pages/'+model.id+'/')).map(([path,state])=>[path,clone(state)]));
  const original=isNew?null:clone(model);
  composeDialog=dialog(W().edit,'studio-composer');const d=composeDialog;d.addEventListener('cancel',event=>{if(d.inert)event.preventDefault();});d.querySelector('h2').className='sr-only';
  const actions=document.createElement('div');actions.className='studio-top';const status=document.createElement('span');status.className='studio-status';status.setAttribute('role','status');status.textContent=W().autosave;
  actions.append(btn(W().posts,()=>{listPosts();}),status,btn(W().save,async()=>{await saveDraft();setStatus(W().saved);}),btn(W().preview,()=>{previewArticle();}),btn(W().publish,async()=>{
   if(!active())return;
   const article=model;
   const {published,draftState}=article;
   if(published===false){
    article.published=true;
    article.draftState='published';
    bridge.markDirty();
   }
   d.inert=true;
   try{await publish();d.close();}
   catch(error){
    article.published=published;
    if(draftState===undefined)delete article.draftState;
    else article.draftState=draftState;
    throw error;
   }finally{d.inert=false;}
  }),btn(W().close,()=>{d.close();}));d.append(actions);
  const settings=document.createElement('div');settings.className='studio-controls';
  const langs=select(languageOptions,writeLang,()=>{writeLang=langs.value;lock.hidden=writeLang==='en';title.value=model.title[writeLang]||'';editor.commands.setContent(blocksHTML(model,writeLang),{emitUpdate:false});});langs.setAttribute('aria-label',W().language);
  const cats=select(site.categories.map(c=>[c.id,text(c.title)]),model.category,()=>{model.category=cats.value;model.parent='';parent.value='';changed();});cats.setAttribute('aria-label',W().category);
  const parent=select([['','—'],...site.pages.filter(p=>p.id!==model.id&&p.id!=='about').map(p=>[p.id,text(p.title)||p.id])],model.parent||'',()=>{let p=site.pages.find(p=>p.id===parent.value),seen=new Set([model.id]);while(p){if(seen.has(p.id)){parent.value=model.parent||'';throw Error('Circular parent');}seen.add(p.id);p=site.pages.find(x=>x.id===p.parent);}model.parent=parent.value;if(model.parent){model.category=site.pages.find(p=>p.id===model.parent).category;cats.value=model.category;}changed();});parent.setAttribute('aria-label',W().parent);
  const lock=document.createElement('label'),check=document.createElement('input');check.type='checkbox';check.onchange=()=>{protect=check.checked;};lock.append(check,document.createTextNode(W().manual));lock.hidden=true;settings.append(langs,cats,parent,lock);d.append(settings);
  const title=document.createElement('input');title.className='studio-title';title.placeholder=W().title;title.setAttribute('aria-label',W().title);title.value=model.title[writeLang]||'';title.oninput=()=>{model.title[writeLang]=title.value;touch();};d.append(title);
  const tools=document.createElement('div');tools.className='rich-toolbar';tools.setAttribute('aria-label','Formatting / 서식 / 書式');d.append(tools);const photoPanel=document.createElement('div');photoPanel.className='photo-size-panel';photoPanel.hidden=true;const canvas=document.createElement('div');canvas.className='rich-canvas';d.append(photoPanel,canvas);
  model.blocks??={};editor=createEditor(canvas,blocksHTML(model,writeLang),html=>{model.blocks[writeLang]=[{type:'richtext',html:window.BruceRich.cleanHTML(html)}];touch();},uploadFile,setStatus);
  function touch(){model.draftState='draft';model.updatedAt=new Date().toISOString();changed({sourceLanguage:writeLang,manual:protect});status.textContent=W().pending+' · '+W().autosave;}
  // Edits are written on input. A language switch must not overwrite an updated translation.
  function previewArticle(){const p=dialog(W().preview,'studio-preview');const h=document.createElement('h1');h.textContent=title.value;const content=document.createElement('article');content.className='rich-content';content.innerHTML=window.BruceRich.renderRich(editor.getHTML());p.append(h,content,btn(W().close,()=>p.close()));p.addEventListener('close',()=>p.remove());}
  const command=(name,fn)=>{const b=btn(name,fn);b.onmousedown=e=>e.preventDefault();tools.append(b);};const chain=()=>editor.chain().focus();
  const format=select([['p','Paragraph / 본문'],['h1','Heading 1'],['h2','Heading 2'],['h3','Heading 3']], 'p',()=>{format.value==='p'?chain().setParagraph().run():chain().toggleHeading({level:Number(format.value.slice(1))}).run();});format.setAttribute('aria-label','Heading / 제목');tools.append(format);
  const font=select([['sans-serif','Sans serif'],['serif','Serif'],['monospace','Monospace'],['Arial','Arial'],['Georgia','Georgia']], 'sans-serif',()=>chain().setFontFamily(font.value).run());font.setAttribute('aria-label','Font / 글꼴');tools.append(font);
  const size=select(['12','14','16','18','24','32','40'].map(v=>[v+'px',v]),'16px',()=>chain().setFontSize(size.value).run());size.setAttribute('aria-label','Font size / 글자 크기');tools.append(size);
  for(const [name,cmd] of [['B','toggleBold'],['I','toggleItalic'],['U','toggleUnderline'],['S̶','toggleStrike'],['• List','toggleBulletList'],['1. List','toggleOrderedList'],['❝','toggleBlockquote'],['Code','toggleCodeBlock'],['―','setHorizontalRule'],['↶','undo'],['↷','redo']])command(name,()=>chain()[cmd]().run());
  for(const [name,cmd] of [['Text color','setColor'],['Highlight','setHighlight']]){const label=document.createElement('label');label.textContent=name;const color=document.createElement('input');color.type='color';color.value=cmd==='setColor'?'#243c33':'#fff3a3';color.setAttribute('aria-label',name);color.oninput=()=>cmd==='setColor'?chain().setColor(color.value).run():chain().setHighlight({color:color.value}).run();label.append(color);tools.append(label);}
  for(const align of ['left','center','right','justify'])command({left:'≡ ←',center:'≡ ↔',right:'≡ →',justify:'☰'}[align],()=>editor.isActive('image')&&align!=='justify'?chain().updateAttributes('image',{photoAlign:align}).run():chain().setTextAlign(align).run());
  for(const delta of [-1,1])command(delta<0?'← Indent':'Indent →',()=>{if(editor.isActive('listItem'))chain()[delta>0?'sinkListItem':'liftListItem']('listItem').run();else{const type=editor.isActive('heading')?'heading':'paragraph';chain().updateAttributes(type,{indent:Math.min(8,Math.max(0,(editor.getAttributes(type).indent||0)+delta))}).run();}});
  const picker=(accept,insert)=>{const input=document.createElement('input');input.type='file';input.accept=accept;input.onchange=act(async()=>{if(input.files[0]){const path=await uploadFile(input.files[0]);insert(path,input.files[0]);}});input.click();};
  command('Photo / 사진',()=>picker('.jpg,.jpeg,.png,.webp,.gif',(src,file)=>insertPhoto(editor,src,file.name)));
  const labels={
   en:['Image width (px)','Apply width','Drag a corner to resize'],
   ko:['사진 너비 (px)','너비 적용','모서리를 드래그해 크기 조절'],
   ja:['画像の幅 (px)','幅を適用','角をドラッグしてサイズを変更'],
   'zh-Hans':['图片宽度（像素）','应用宽度','拖动边角调整大小']
  }[language()];
  const widthLabel=document.createElement('label'),widthInput=document.createElement('input');
  widthInput.type='number';widthInput.min='1';widthInput.max='4000';widthInput.step='1';
  widthLabel.append(labels[0]+' ',widthInput);
  const applyWidth=()=>{
   if(!widthInput.value||!widthInput.reportValidity()||!editor.isActive('image'))return;
   editor.chain().focus().updateAttributes('image',{width:widthInput.valueAsNumber,height:null}).run();
  };
  widthInput.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();applyWidth();}};
  const hint=document.createElement('span');hint.textContent=labels[2];
  const alignmentNames={
   en:['Image alignment','Left','Center','Right'],
   ko:['사진 정렬','왼쪽','가운데','오른쪽'],
   ja:['画像の配置','左揃え','中央揃え','右揃え'],
   'zh-Hans':['图片对齐','左对齐','居中','右对齐']
  }[language()];
  const alignmentGroup=document.createElement('div');
  alignmentGroup.className='photo-alignment';
  alignmentGroup.setAttribute('role','group');
  alignmentGroup.setAttribute('aria-label',alignmentNames[0]);
  ['left','center','right'].forEach((value,index)=>{
   const control=btn(alignmentNames[index+1],()=>{
    if(editor.isActive('image'))chain().updateAttributes('image',{photoAlign:value}).run();
   });
   control.dataset.align=value;
   control.onmousedown=event=>event.preventDefault();
   alignmentGroup.append(control);
  });
  photoPanel.append(widthLabel,btn(labels[1],applyWidth),alignmentGroup,hint);
  function syncPhotoPanel(){
   const selection=editor.state.selection;
   photoPanel.hidden=selection.node?.type.name!=='image';
   if(photoPanel.hidden)return;
   for(const control of alignmentGroup.children){
    control.setAttribute('aria-pressed',String(control.dataset.align===(selection.node.attrs.photoAlign||'left')));
   }
   if(document.activeElement===widthInput)return;
   const img=editor.view.nodeDOM(selection.from)?.querySelector('img');
   widthInput.value=selection.node.attrs.width||Math.round(img?.getBoundingClientRect().width||img?.naturalWidth||0)||'';
  }
  editor.on('transaction',syncPhotoPanel);
  canvas.addEventListener('load',event=>{if(event.target.tagName==='IMG')syncPhotoPanel();},true);
  syncPhotoPanel();
  command('Video / YouTube',()=>{const url=prompt('YouTube, Vimeo, HTTPS MP4 / WebM URL');if(url&&/^https:\/\//.test(url))chain().insertContent({type:'videoEmbed',attrs:{url}}).run();});
  command('Link / 링크',()=>{const url=prompt('https://… or #/page/page-id',editor.getAttributes('link').href||'https://');if(url===null)return;if(!/^(https?:\/\/|mailto:|#\/|\/)/.test(url))throw Error('Use a safe link');if(editor.state.selection.empty)chain().insertContent({type:'text',text:prompt('Link label / 링크 이름','Open')||url,marks:[{type:'link',attrs:{href:url}}]}).run();else chain().setLink({href:url}).run();});
  command('Button / 버튼',()=>{const label=prompt('Button label / 버튼 이름','Read more');if(label===null)return;const id=prompt('Internal page ID, or full https:// URL','');if(id===null)return;const url=/^https:\/\//.test(id)?id:'#/page/'+id;if(!/^https:\/\//.test(id)&&!site.pages.some(p=>p.id===id))throw Error('Page ID not found / 페이지 ID가 없습니다');chain().insertContent(`<p><a class="cms-button" href="${esc(url)}">${esc(label)}</a></p>`).run();});
  command('PDF / File',()=>picker('.pdf,.jpg,.jpeg,.png,.webp,.gif',(path,file)=>chain().insertContent(`<p><a href="${esc(path)}">${esc(file.name)}</a></p>`).run()));
  command('Table +',()=>chain().insertTable({rows:3,cols:3,withHeaderRow:true}).run());
  for(const [name,cmd] of [['Row +','addRowAfter'],['Row −','deleteRow'],['Column +','addColumnAfter'],['Column −','deleteColumn'],['Merge cells','mergeCells'],['Split cell','splitCell'],['Delete table','deleteTable']])command(name,()=>chain()[cmd]().run());
  command('LaTeX ∑',()=>{const latex=prompt('LaTeX','E=mc^2');if(latex)chain().insertBlockMath({latex}).run();});
  command('Source code { }',()=>{const code=prompt('Paste source code / 소스 코드'),language=prompt('Language / 언어','javascript');if(code!==null)chain().insertContent({type:'codeBlock',attrs:{language},content:code?[{type:'text',text:code}]:[]}).run();});
  const note=document.createElement('p');note.className='studio-note';note.textContent=W().public;d.append(note,btn(W().cancel,()=>{if(!confirm(W().cancel+'?'))return;if(isNew)site.pages=site.pages.filter(p=>p.id!==model.id);else{for(const k of Object.keys(model))delete model[k];Object.assign(model,original);}
  for(const path of Object.keys(site.translationState||{}))if(path.startsWith('pages/'+model.id+'/'))delete site.translationState[path];
  Object.assign(site.translationState||{},originalTranslationState);
  d.close();changed({sourceLanguage:'en'});}));
  d.addEventListener('cancel',e=>{e.preventDefault();d.close();});d.addEventListener('close',()=>{editor.destroy();editor=null;composeDialog=null;d.remove();redraw();});
  if(isNew)touch();title.focus();
 }
 function listPosts(){if(!active())return;const d=dialog(W().posts,'studio-posts'),bar=document.createElement('div');bar.className='studio-controls';const search=document.createElement('input');search.type='search';search.placeholder=W().search;search.setAttribute('aria-label',W().search);let page=1;const context=current();const topic=context.page;const parentScope=(topic?.parent==='investing-coming-soon-2'||(topic?.parent==='bio-engineering-coming-soon-1'&&topic.id.startsWith('soft-robotics-')))?topic.id:'';const category=select([['',W().all],...getSite().categories.map(c=>[c.id,text(c.title)])],context.category?.id||context.page?.category||'',()=>{page=1;draw();});const state=select([['','All / 전체'],['draft',W().draft],['published',W().live]],'',()=>{page=1;draw();});const per=select([['5','5'],['10','10'],['20','20']], '5',()=>{page=1;draw();});per.setAttribute('aria-label','Posts per page');bar.append(search,...(parentScope?[]:[category]),state,per,btn(W().write,()=>{d.close();compose(null,context);}));d.append(bar);const table=document.createElement('table');table.className='post-table';const pages=document.createElement('div');pages.className='studio-controls';d.append(table,pages,btn(W().close,()=>d.close()));search.oninput=()=>{page=1;draw();};
  function draw(){const all=getSite().pages.filter(p=>p.id!=='about'&&(parentScope?p.parent===parentScope:(!category.value||p.category===category.value))&&(!state.value||(p.published===false||p.draftState==='draft'?'draft':'published')===state.value)&&LANGS.some(l=>(p.title?.[l]||'').toLowerCase().includes(search.value.toLowerCase()))).sort((a,b)=>(a.order||0)-(b.order||0));const total=Math.max(1,Math.ceil(all.length/Number(per.value)));page=Math.min(page,total);table.innerHTML=`<thead><tr><th>${esc(W().title)}</th><th>${esc(W().date)}</th><th>${esc(W().status)}</th><th></th></tr></thead>`;const body=document.createElement('tbody');for(const p of all.slice((page-1)*Number(per.value),page*Number(per.value))){const tr=document.createElement('tr');const title=document.createElement('td');title.append(btn(text(p.title)||p.id,()=>{d.close();compose(p);}));const date=document.createElement('td');date.textContent=p.createdAt?new Date(p.createdAt).toLocaleDateString(language()):'—';const st=document.createElement('td');st.textContent=p.published===false||p.draftState==='draft'?W().draft:W().live;const actions=document.createElement('td');actions.append(btn(W().edit,()=>{d.close();compose(p);}),btn(W().remove,()=>{if(getSite().pages.some(x=>x.parent===p.id))throw Error('Move or remove child pages first / 하위 페이지를 먼저 이동·삭제하세요');if(!confirm(W().remove+' '+text(p.title)+'?'))return;bridge.deletePage(p.id);changed();draw();}),btn(W().move,()=>{const m=dialog(W().move);const c=select(getSite().categories.map(x=>[x.id,text(x.title)]),p.category,()=>{}),parent=select([['','—'],...getSite().pages.filter(x=>x.id!==p.id&&x.id!=='about').map(x=>[x.id,text(x.title)])],p.parent||'',()=>{});m.append(c,parent,btn(W().apply,()=>{let cursor=getSite().pages.find(x=>x.id===parent.value),seen=new Set([p.id]);while(cursor){if(seen.has(cursor.id))throw Error('Circular parent');seen.add(cursor.id);cursor=getSite().pages.find(x=>x.id===cursor.parent);}p.parent=parent.value;p.category=getSite().pages.find(x=>x.id===p.parent)?.category||c.value;const moveChildren=id=>{for(const child of getSite().pages.filter(x=>x.parent===id)){child.category=p.category;moveChildren(child.id);}};moveChildren(p.id);changed();m.close();draw();}),btn(W().close,()=>m.close()));m.addEventListener('close',()=>m.remove());}));for(const delta of [-1,1])actions.append(btn(delta<0?W().up:W().down,()=>{const siblings=getSite().pages.filter(x=>x.category===p.category&&x.parent===p.parent).sort((a,b)=>(a.order||0)-(b.order||0));const i=siblings.indexOf(p),j=i+delta;if(j<0||j>=siblings.length)return;[siblings[i],siblings[j]]=[siblings[j],siblings[i]];siblings.forEach((x,i)=>x.order=i+1);changed();draw();}));tr.append(title,date,st,actions);body.append(tr);}if(!all.length){const tr=document.createElement('tr'),td=document.createElement('td');td.colSpan=4;td.textContent=W().empty;tr.append(td);body.append(tr);}table.append(body);pages.replaceChildren(btn('←',()=>{if(page>1){page--;draw();}}),document.createTextNode(`${page} / ${total} · ${all.length}`),btn('→',()=>{if(page<total){page++;draw();}}));}draw();d.addEventListener('close',()=>d.remove());
 }
 function controls(bar){bar.append(btn(W().posts,listPosts),btn(W().edit,()=>{const p=current().page;if(!p)throw Error('Open a page first / 페이지를 여세요');return compose(p);}),btn(W().save,()=>saveDraft()),btn(W().translation,translationPanel));if(bridge.hasDraft?.())bar.append(btn(W().restore,()=>{if(!confirm(W().restore+'? '+W().public))return;bridge.restoreDraft();onChanged({sourceLanguage:'en'});redraw();}));}
 function stop(){clearTimeout(timer);clearTimeout(syncTimer);}
 function close(){stop();for(const d of document.querySelectorAll('.studio-dialog'))d.close();}
 return {scheduleSave,cancelAutoSave,close,compose,listPosts,controls,onChanged,setSnapshot,translate,stop,translationPanel,isTranslating:()=>Boolean(translationJob)};
}
