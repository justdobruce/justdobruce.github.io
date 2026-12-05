import {LANGS, aboutLabels, localized, localizeName} from './languages.js?v=translation-quality-1';
(async()=>{
  'use strict';
  const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const safe=v=>{const pending=window.BruceEditorMedia?.get(v);if(pending)return pending;try{const u=new URL(v,location.href);return ['https:','http:','mailto:'].includes(u.protocol)?u.href:'#';}catch{return '#';}};
  const storedLanguage=()=>{try{return localStorage.getItem('site-language');}catch{return null;}};
  function routeLanguage(){
    const requested=new URLSearchParams(location.hash.split('?')[1]).get('lang');
    const saved=storedLanguage();
    return LANGS.includes(requested)?requested:LANGS.includes(saved)?saved:'en';
  }
  const ui={
    en:{home:'Home',skip:'Skip to content',profile:'Profile',nav:'Main navigation',youtube:'YouTube',linkedin:'LinkedIn',email:'Email',cv:'CV',video:'Video',error:'Content could not be loaded. Please refresh.',description:'Bruceniverse — Bruce’s personal universe of investing, reading, and technology.'},
    ko:{home:'홈',skip:'본문으로 건너뛰기',profile:'프로필',nav:'주 메뉴',youtube:'유튜브',linkedin:'링크드인',email:'이메일',cv:'이력서',video:'동영상',error:'콘텐츠를 불러올 수 없습니다. 새로고침해 주세요.',description:'Bruceniverse — 투자, 독서, 기술에 대한 브루스의 개인 홈페이지입니다.'},
    ja:{home:'ホーム',skip:'本文へ移動',profile:'プロフィール',nav:'メインナビゲーション',youtube:'ユーチューブ',linkedin:'リンクトイン',email:'メール',cv:'履歴書',video:'動画',error:'コンテンツを読み込めませんでした。再読み込みしてください。',description:'Bruceniverse — 投資、読書、テクノロジーを紹介するBruceの個人サイトです。'},
    'zh-Hans':{home:'首页',skip:'跳到正文',profile:'个人简介',nav:'主导航',youtube:'YouTube（优兔）',linkedin:'领英',email:'电子邮件',cv:'个人简历',video:'视频',error:'无法加载内容，请刷新页面。',description:'Bruceniverse — 布鲁斯分享投资、阅读与科技兴趣的个人网站。'}
  };
  function localizeShell(lang){
    const copy=ui[lang];
    document.documentElement.lang=lang;
    document.querySelector('.wordmark').setAttribute('aria-label',copy.home);
    document.querySelector('.skip-link').textContent=copy.skip;
    document.getElementById('profile').setAttribute('aria-label',copy.profile);
    document.getElementById('navigation').setAttribute('aria-label',copy.nav);
    document.querySelector('meta[name=description]').content=copy.description;
  }
  let site;
  try{const res=await fetch('site.json',{cache:'no-store'});if(!res.ok)throw Error();site=await res.json();}catch{const lang=routeLanguage();localizeShell(lang);document.getElementById('main').textContent=ui[lang].error;return;}
  let lang='en',mode='light';try{mode=localStorage.getItem('view-mode')==='dark'?'dark':'light';}catch{}
  const display=value=>localizeName(value,lang);
  const value=(object,key,prefix)=>display(localized(object?.[key],lang,site.translationState?.[prefix+'/'+key]));
  function localizeRichName(node){
    if(node.nodeType===3){node.textContent=display(node.textContent);return;}
    if(node.nodeType!==1||node.matches('pre,code,math,[data-latex],[translate="no"]'))return;
    for(const attr of ['alt','title','aria-label']){
      if(node.hasAttribute(attr))node.setAttribute(attr,display(node.getAttribute(attr)));
    }
    for(const child of node.childNodes)localizeRichName(child);
  }
  const profile=(key)=>value(site.profile,key,'profile')??'';
  const categoryText=(category,key)=>value(category,key,'categories/'+category?.id)??'';
  const pageText=(page,key)=>value(page,key,'pages/'+page?.id)??'';
  const url=id=>`#/${id}?lang=${lang}`;
  function internalUrl(href){
    const [path,query]=href.split('?');
    const params=new URLSearchParams(query);
    params.set('lang',lang);
    return path+'?'+params;
  }
  const pageUrl=id=>url(id==='about'?'about':'page/'+id);
  const sort=list=>[...list].sort((a,b)=>(a.order||0)-(b.order||0));
  const labels={en:{about:'About me',language:'Language',view:'View Mode',light:'Light',dark:'Dark',back:'Back',missing:'Page not found',preview:'Draft preview — saved content is publicly accessible',children:'Explore further'},ko:{about:'소개',language:'언어',view:'화면 모드',light:'밝음',dark:'어두움',back:'돌아가기',missing:'페이지를 찾을 수 없습니다',preview:'저장된 초안 미리보기 — 파일 자체는 공개됩니다',children:'더 둘러보기'},ja:{about:'私について',language:'言語',view:'表示モード',light:'ライト',dark:'ダーク',back:'戻る',missing:'ページが見つかりません',preview:'保存済み下書きのプレビュー（ファイル自体は公開）',children:'さらに見る'},'zh-Hans':{about:aboutLabels['zh-Hans'],language:'语言',view:'显示模式',light:'浅色',dark:'深色',back:'返回',missing:'找不到页面',preview:'草稿预览。已保存的草稿文件可公开访问。',children:'继续探索'}};
  function video(block){
    const source=block.file||block.url;if(!source)return '';
    let parsed;try{parsed=new URL(safe(source));}catch{return '';}
    let embed='';
    if(['youtube.com','www.youtube.com','m.youtube.com','youtu.be'].includes(parsed.hostname)){
      const id=parsed.hostname==='youtu.be'?parsed.pathname.slice(1):parsed.searchParams.get('v')||parsed.pathname.split('/').pop();
      if(/^[\w-]{11}$/.test(id||''))embed='https://www.youtube-nocookie.com/embed/'+id;
    }else if(['vimeo.com','www.vimeo.com'].includes(parsed.hostname)&&/^\/\d+$/.test(parsed.pathname))embed='https://player.vimeo.com/video'+parsed.pathname;
    const media=embed?`<iframe class="cms-video" src="${embed}" title="${esc(display(block.caption)||ui[lang].video)}" loading="lazy" allow="fullscreen; picture-in-picture" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe>`:`<video controls preload="metadata" src="${esc(safe(source))}"></video>`;
    return media+(block.caption?`<p class="caption">${esc(display(block.caption))}</p>`:'');
  }
  function blocks(items=[]){return items.map((b,index)=>{const html=(()=>{
    switch(b.type){
      case 'richtext':return '<div class="rich-content">'+window.BruceRich.renderRich(b.html||'')+'</div>';
      case 'heading':{const tag=['h2','h3','h4'].includes(b.level)?b.level:'h2';return `<${tag}>${esc(display(b.text))}</${tag}>`;}
      case 'intro':return `<p class="intro">${esc(display(b.text))}</p>`;
      case 'eyebrow':return `<p class="eyebrow">${esc(display(b.text))}</p>`;
      case 'paragraph':return `<p class="body-copy cms-paragraph">${esc(display(b.text))}</p>`;
      case 'image':return b.src?`<figure class="cms-image cms-align-${['left','right'].includes(b.align)?b.align:'center'}"><img src="${esc(safe(b.src))}" alt="${esc(display(b.alt||b.caption||''))}" loading="lazy">${b.caption?`<figcaption class="caption">${esc(display(b.caption))}</figcaption>`:''}</figure>`:'';
      case 'video':return video(b);
      case 'button':return `<p><a class="cms-button" href="${esc(b.page?pageUrl(b.page):(b.url?.startsWith('#/')?internalUrl(b.url):safe(b.url||'#')))}"${b.newTab?' target="_blank" rel="noopener noreferrer"':''}>${esc(display(b.text))}</a></p>`;
      case 'divider':return '<hr class="cms-divider">';default:return '';
    }
  })();return `<section data-block-index="${index}">${html}</section>`;}).join('');}
  const isPost=page=>page.id.startsWith('post-')||Boolean(page.publishedAt);
  const keywordChildren=p=>sort(site.pages.filter(child=>child.parent===p.id&&child.published!==false&&!isPost(child)));
  const keywordSummary=p=>keywordChildren(p).length?keywordChildren(p).map(child=>pageText(child,'title')).join(['ja','zh-Hans'].includes(lang)?'、':', '):pageText(p,'summary');
  const seoulClock=new Intl.DateTimeFormat('en-US',{
    timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit',
    hour:'2-digit',minute:'2-digit',hourCycle:'h12'
  });
  function publicationTime(page){
    if(!page.publishedAt||page.published===false)return '';
    const instant=new Date(page.publishedAt);
    if(!Number.isFinite(instant.getTime()))return '';
    const parts=Object.fromEntries(seoulClock.formatToParts(instant).map(part=>[part.type,part.value]));
    const date=parts.year+'/'+parts.month+'/'+parts.day;
    const meridiem={en:{AM:'AM',PM:'PM'},ko:{AM:'오전',PM:'오후'},ja:{AM:'午前',PM:'午後'},'zh-Hans':{AM:'上午',PM:'下午'}}[lang][parts.dayPeriod];
    const clock=parts.hour+':'+parts.minute;
    const label={en:'Uploaded on '+date+' '+clock+' '+meridiem,ko:date+' '+meridiem+' '+clock+' 게시',ja:date+' '+meridiem+' '+clock+' 公開','zh-Hans':'发布于 '+date+' '+meridiem+clock}[lang];
    return '<time class="post-published" datetime="'+instant.toISOString()+'">'+label+' (KST)</time>';
  }
  function cards(pages){return `<div class="cards topic-cards">${sort(pages).map(p=>`<a class="card" href="${pageUrl(p.id)}">${p.image?`<div class="card-image"><img src="${esc(safe(p.image))}" alt="" loading="lazy"></div>`:''}<div><h3>${esc(pageText(p,'title'))}</h3>${publicationTime(p)}<p>${esc(keywordSummary(p))}</p></div></a>`).join('')}</div>`;}
  const softRoboticsId='bio-engineering-coming-soon-1';
  const isSoftRoboticsSection=page=>page?.parent===softRoboticsId&&page.id.startsWith('soft-robotics-');
  function softRoboticsNav(page,published){
    if(page.id!==softRoboticsId&&!isSoftRoboticsSection(page))return '';
    const sections=sort(published.filter(isSoftRoboticsSection));
    if(!sections.length)return '';
    const label=pageText(site.pages.find(p=>p.id===softRoboticsId),'title');
    return `<nav class="soft-robotics-nav" aria-label="${esc(label)}">${sections.map(section=>`<a class="cms-button" href="${pageUrl(section.id)}"${section.id===page.id?' aria-current="page"':''}>${esc(pageText(section,'title'))}</a>`).join('')}</nav>`;
  }
  const emptyPosts={en:'No posts yet.',ko:'아직 게시물이 없습니다.',ja:'投稿はまだありません。','zh-Hans':'暂无文章。'};
  function listing(pages,parent){
    const topics=sort(pages.filter(page=>!isPost(page)));
    const posts=pages.filter(isPost);
    const instant=page=>Date.parse(page.publishedAt)||Date.parse(page.createdAt)||0;
    posts.sort((a,b)=>instant(b)-instant(a)||(b.order||0)-(a.order||0)||a.id.localeCompare(b.id));
    const topicLinks=topics.map(page=>'<a class="cms-button" href="'+pageUrl(page.id)+'">'+esc(pageText(page,'title'))+'</a>').join('');
    const topicClass=parent?.id==='investing-coming-soon-2'?'cards topic-cards crypto-topics':'cards topic-cards';
    const topicSection=!topics.length?'':parent?'<div class="'+topicClass+'" aria-label="'+esc(labels[lang].children)+'">'+topicLinks+'</div>':cards(topics);
    if(!posts.length){
      return topicSection+((parent?.parent==='investing-coming-soon-2'||isSoftRoboticsSection(parent))?'<p class="body-copy">'+emptyPosts[lang]+'</p>':'');
    }
    const rows=posts.map(page=>'<a class="cms-button post-row" href="'+pageUrl(page.id)+'"><span>'+esc(pageText(page,'title'))+'</span>'+publicationTime(page)+'</a>');
    return topicSection+'<div class="cards post-list">'+rows.join('')+'</div>';
  }
  function render(){
    const [raw='']=location.hash.replace(/^#\/?/,'').split('?');
    lang=routeLanguage();
    try{localStorage.setItem('site-language',lang);}catch{}
    const l=labels[lang],p=site.profile;const cats=sort(site.categories||[]);const published=site.pages.filter(p=>p.published!==false||window.BruceEditorActive);
    const path=raw||'about';const id=path==='about'?'about':path.split('/').pop();
    const category=cats.find(c=>c.id===id&&!path.startsWith('page/')&&!path.startsWith('interests/topic/'));
    const page=site.pages.find(p=>p.id===id&&(p.published!==false||window.BruceEditorActive||path.startsWith('preview/')));
    const active=category?.id||page?.category||'about';
    localizeShell(lang);document.documentElement.setAttribute('data-theme',mode);
    document.querySelector('.wordmark').href=url('about');
    document.querySelector('.language-control label').textContent=l.language;document.getElementById('language').value=lang;document.getElementById('language').setAttribute('aria-label',l.language);
    document.getElementById('view-label').textContent=l.view;const view=document.getElementById('view-mode');view.setAttribute('aria-label',l.view);view.innerHTML=`<option value="light">${l.light}</option><option value="dark">${l.dark}</option>`;view.value=mode;
    document.getElementById('profile').innerHTML=`<div class="portrait-wrap"><img class="portrait" src="${esc(safe(p.image))}" alt="${esc(profile('imageAlt'))}" width="200" height="244"></div><h2>${esc(profile('name'))}</h2><p class="profile-description">${esc(profile('description'))}</p>${profile('location')?`<p class="location">⌖ ${esc(profile('location'))}</p>`:''}<ul class="social-links">${['youtube','linkedin','email','cv'].map((key,i)=>`<li><a href="${esc(safe(p.links[key]))}"${i<2?' target="_blank" rel="noopener noreferrer"':''}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${['M3 6h18v12H3zM10 9l5 3-5 3z','M4 4h16v16H4zM8 10v7M12 17v-7m0 3c0-4 5-4 5 0v4','M2 4h20v16H2zM2 5l10 8L22 5','M5 2h9l5 5v15H5zM14 2v6h5M8 13h8M8 17h6'][i]}"/></svg>${esc(ui[lang][key])}</a></li>`).join('')}</ul>`;
    document.getElementById('navigation').innerHTML=`<a href="${url('about')}" class="${page?.id==='about'?'active':''}">${esc(value(site.ui,'about','ui')||l.about)}</a>`+cats.filter(c=>c.nav).map(c=>`<a href="${url(c.id)}" class="${active===c.id?'active':''}">${esc(categoryText(c,'title'))}</a>`).join('');
    let html='',title=l.missing;
    if(category){title=categoryText(category,'title');html=`${category.parent?`<a class="back-link" href="${url(category.parent)}">${l.back}</a>`:''}<h1>${esc(title)}</h1><p class="body-copy">${esc(categoryText(category,'description'))}</p>${listing(published.filter(p=>p.category===category.id&&!p.parent))}`;const children=cats.filter(c=>c.parent===category.id);if(children.length)html+=`<div class="category-cards">${children.map(c=>`<a class="cms-button" href="${url(c.id)}">${esc(categoryText(c,'title'))}</a>`).join('')}</div>`;
    }else if(page){title=pageText(page,'title');const parent=page.parent?site.pages.find(p=>p.id===page.parent):null;html=page.id==='about'?'':`<a class="back-link" href="${parent?pageUrl(parent.id):url(page.category||'about')}">${esc(parent?pageText(parent,'title'):categoryText(cats.find(c=>c.id===page.category),'title')||l.back)}</a><h1>${esc(title)}</h1>${softRoboticsNav(page,published)}${publicationTime(page)}`;if(page.published===false)html+=`<p role="status">${l.preview}</p>`;let content=pageText(page,'blocks')||[];if(keywordChildren(page).length){let replaced=false;content=content.map(block=>{if(block.type==='intro'&&!replaced){replaced=true;return {...block,text:keywordSummary(page)};}return block;});}html+=`<article class="cms-blocks">${blocks(content)}</article>`;const children=sort(published.filter(p=>p.parent===page.id&&!isSoftRoboticsSection(p)));if(children.length||parent?.id==='investing-coming-soon-2'||isSoftRoboticsSection(page)){const buttons=listing(children,page);const start=html.indexOf('<article class="cms-blocks">');html=html.slice(0,start)+buttons+html.slice(start);}
    }else html=`<h1>${l.missing}</h1><a href="${url('about')}">${l.about}</a>`;
    document.title=`${profile('name')} — ${title} · justdobruce`;const main=document.getElementById('main');main.innerHTML=html;
    if(lang==='zh-Hans'&&html.includes('Bruce'))main.querySelectorAll('.rich-content').forEach(localizeRichName);
    document.getElementById('footer').innerHTML='<span>justdobruce</span><span>justdobruce@gmail.com</span>';document.dispatchEvent(new CustomEvent('bruce:render'));
  }
  document.querySelector('.skip-link').addEventListener('click',event=>{
    event.preventDefault();
    document.getElementById('main').focus();
  });
  document.getElementById('language').addEventListener('change',e=>{const path=location.hash.replace(/^#\/?/,'').split('?')[0]||'about';history.replaceState(null,'',`#/${path}?lang=${e.target.value}`);render();});
  document.getElementById('view-mode').addEventListener('change',e=>{mode=e.target.value==='dark'?'dark':'light';try{localStorage.setItem('view-mode',mode);}catch{}render();});
  window.BruceSite={get:()=>site,set:value=>{site=value;},render,language:()=>lang};document.dispatchEvent(new CustomEvent('bruce:ready'));
  window.addEventListener('hashchange',()=>{render();document.getElementById('main').focus({preventScroll:true});window.scrollTo(0,0);});render();
})();
