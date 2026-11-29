(async()=>{
  'use strict';
  const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const safe=v=>{const pending=window.BruceEditorMedia?.get(v);if(pending)return pending;try{const u=new URL(v,location.href);return ['https:','http:','mailto:'].includes(u.protocol)?u.href:'#';}catch{return '#';}};
  let site;
  try{const res=await fetch('site.json',{cache:'no-store'});if(!res.ok)throw Error();site=await res.json();}catch{document.getElementById('main').innerHTML='<p>Content could not be loaded. Please refresh. / 새로고침해 주세요。</p>';return;}
  let lang='en',mode='light';try{mode=localStorage.getItem('view-mode')==='dark'?'dark':'light';}catch{}
  const t=v=>typeof v==='string'?v:v?.[lang]||v?.en||'';
  const url=id=>`#/${id}?lang=${lang}`;
  const pageUrl=id=>url(id==='about'?'about':'page/'+id);
  const sort=list=>[...list].sort((a,b)=>(a.order||0)-(b.order||0));
  const labels={en:{about:'About me',language:'Language',view:'View Mode',light:'Light',dark:'Dark',back:'Back',missing:'Page not found',preview:'Draft preview — saved content is publicly accessible',children:'Explore further'},ko:{about:'소개',language:'언어',view:'화면 모드',light:'밝음',dark:'어두움',back:'돌아가기',missing:'페이지를 찾을 수 없습니다',preview:'저장된 초안 미리보기 — 파일 자체는 공개됩니다',children:'더 둘러보기'},ja:{about:'私について',language:'言語',view:'表示モード',light:'ライト',dark:'ダーク',back:'戻る',missing:'ページが見つかりません',preview:'保存済み下書きのプレビュー（ファイル自体は公開）',children:'さらに見る'}};
  function video(block){
    const source=block.file||block.url;if(!source)return '';
    let parsed;try{parsed=new URL(safe(source));}catch{return '';}
    let embed='';
    if(['youtube.com','www.youtube.com','m.youtube.com','youtu.be'].includes(parsed.hostname)){
      const id=parsed.hostname==='youtu.be'?parsed.pathname.slice(1):parsed.searchParams.get('v')||parsed.pathname.split('/').pop();
      if(/^[\w-]{11}$/.test(id||''))embed='https://www.youtube-nocookie.com/embed/'+id;
    }else if(['vimeo.com','www.vimeo.com'].includes(parsed.hostname)&&/^\/\d+$/.test(parsed.pathname))embed='https://player.vimeo.com/video'+parsed.pathname;
    const media=embed?`<iframe class="cms-video" src="${embed}" title="${esc(block.caption||'Video')}" loading="lazy" allow="fullscreen; picture-in-picture" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe>`:`<video controls preload="metadata" src="${esc(safe(source))}"></video>`;
    return media+(block.caption?`<p class="caption">${esc(block.caption)}</p>`:'');
  }
  function blocks(items=[]){return items.map((b,index)=>{const html=(()=>{
    switch(b.type){
      case 'richtext':return '<div class="rich-content">'+window.BruceRich.renderRich(b.html||'')+'</div>';
      case 'heading':{const tag=['h2','h3','h4'].includes(b.level)?b.level:'h2';return `<${tag}>${esc(b.text)}</${tag}>`;}
      case 'intro':return `<p class="intro">${esc(b.text)}</p>`;
      case 'eyebrow':return `<p class="eyebrow">${esc(b.text)}</p>`;
      case 'paragraph':return `<p class="body-copy cms-paragraph">${esc(b.text)}</p>`;
      case 'image':return b.src?`<figure class="cms-image cms-align-${['left','right'].includes(b.align)?b.align:'center'}"><img src="${esc(safe(b.src))}" alt="${esc(b.alt||b.caption||'')}" loading="lazy">${b.caption?`<figcaption class="caption">${esc(b.caption)}</figcaption>`:''}</figure>`:'';
      case 'video':return video(b);
      case 'button':return `<p><a class="cms-button" href="${esc(b.page?pageUrl(b.page):safe(b.url||'#'))}"${b.newTab?' target="_blank" rel="noopener noreferrer"':''}>${esc(b.text)}</a></p>`;
      case 'divider':return '<hr class="cms-divider">';default:return '';
    }
  })();return `<section data-block-index="${index}">${html}</section>`;}).join('');}
  const isPost=page=>page.id.startsWith('post-')||Boolean(page.publishedAt);
  const keywordChildren=p=>sort(site.pages.filter(child=>child.parent===p.id&&child.published!==false&&!isPost(child)));
  const keywordSummary=p=>keywordChildren(p).length?keywordChildren(p).map(child=>t(child.title)).join(lang==='ja'?'、':', '):t(p.summary);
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
    const meridiem={en:{AM:'AM',PM:'PM'},ko:{AM:'오전',PM:'오후'},ja:{AM:'午前',PM:'午後'}}[lang][parts.dayPeriod];
    const clock=parts.hour+':'+parts.minute;
    const label={en:'Uploaded on '+date+' '+clock+' '+meridiem,ko:date+' '+meridiem+' '+clock+' 게시',ja:date+' '+meridiem+' '+clock+' 公開'}[lang];
    return '<time class="post-published" datetime="'+instant.toISOString()+'">'+label+' (KST)</time>';
  }
  function cards(pages){return `<div class="cards topic-cards">${sort(pages).map(p=>`<a class="card" href="${pageUrl(p.id)}">${p.image?`<div class="card-image"><img src="${esc(safe(p.image))}" alt="" loading="lazy"></div>`:''}<div><h3>${esc(t(p.title))}</h3>${publicationTime(p)}<p>${esc(keywordSummary(p))}</p></div></a>`).join('')}</div>`;}
  function listing(pages,children=false){
    const topics=sort(pages.filter(page=>!isPost(page)));
    const posts=pages.filter(isPost);
    const instant=page=>Date.parse(page.publishedAt)||Date.parse(page.createdAt)||0;
    posts.sort((a,b)=>instant(b)-instant(a)||(b.order||0)-(a.order||0)||a.id.localeCompare(b.id));
    const topicLinks=topics.map(page=>'<a class="cms-button" href="'+pageUrl(page.id)+'">'+esc(t(page.title))+'</a>').join('');
    const topicSection=!topics.length?'':children?'<div class="cards topic-cards" aria-label="'+esc(labels[lang].children)+'">'+topicLinks+'</div>':cards(topics);
    if(!posts.length)return topicSection;
    const rows=posts.map(page=>'<a class="cms-button post-row" href="'+pageUrl(page.id)+'"><span>'+esc(t(page.title))+'</span>'+publicationTime(page)+'</a>');
    return topicSection+'<div class="cards post-list">'+rows.join('')+'</div>';
  }
  function render(){
    const [raw='',query='']=location.hash.replace(/^#\/?/,'').split('?');
    const params=new URLSearchParams(query);lang=['en','ko','ja'].includes(params.get('lang'))?params.get('lang'):'en';
    const l=labels[lang],p=site.profile;const cats=sort(site.categories||[]);const published=site.pages.filter(p=>p.published!==false||window.BruceEditorActive);
    const path=raw||'about';const id=path==='about'?'about':path.split('/').pop();
    const category=cats.find(c=>c.id===id&&!path.startsWith('page/')&&!path.startsWith('interests/topic/'));
    const page=site.pages.find(p=>p.id===id&&(p.published!==false||window.BruceEditorActive||path.startsWith('preview/')));
    const active=category?.id||page?.category||'about';
    document.documentElement.lang=lang;document.documentElement.setAttribute('data-theme',mode);
    document.querySelector('.wordmark').href=url('about');
    document.querySelector('.language-control label').textContent=l.language;document.getElementById('language').value=lang;document.getElementById('language').setAttribute('aria-label',l.language);
    document.getElementById('view-label').textContent=l.view;const view=document.getElementById('view-mode');view.setAttribute('aria-label',l.view);view.innerHTML=`<option value="light">${l.light}</option><option value="dark">${l.dark}</option>`;view.value=mode;
    document.getElementById('profile').innerHTML=`<div class="portrait-wrap"><img class="portrait" src="${esc(safe(p.image))}" alt="${esc(t(p.imageAlt))}" width="200" height="244"></div><h2>${esc(t(p.name))}</h2><p class="profile-description">${esc(t(p.description))}</p>${t(p.location)?`<p class="location">⌖ ${esc(t(p.location))}</p>`:''}<ul class="social-links">${['youtube','linkedin','email','cv'].map((key,i)=>`<li><a href="${esc(safe(p.links[key]))}"${i<2?' target="_blank" rel="noopener noreferrer"':''}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${['M3 6h18v12H3zM10 9l5 3-5 3z','M4 4h16v16H4zM8 10v7M12 17v-7m0 3c0-4 5-4 5 0v4','M2 4h20v16H2zM2 5l10 8L22 5','M5 2h9l5 5v15H5zM14 2v6h5M8 13h8M8 17h6'][i]}"/></svg>${['YouTube','LinkedIn','Email','CV'][i]}</a></li>`).join('')}</ul>`;
    document.getElementById('navigation').innerHTML=`<a href="${url('about')}" class="${page?.id==='about'?'active':''}">${esc(t(site.ui?.about)||l.about)}</a>`+cats.filter(c=>c.nav).map(c=>`<a href="${url(c.id)}" class="${active===c.id?'active':''}">${esc(t(c.title))}</a>`).join('');
    let html='',title=l.missing;
    if(category){title=t(category.title);html=`${category.parent?`<a class="back-link" href="${url(category.parent)}">${l.back}</a>`:''}<h1>${esc(title)}</h1><p class="body-copy">${esc(t(category.description))}</p>${listing(published.filter(p=>p.category===category.id&&!p.parent))}`;const children=cats.filter(c=>c.parent===category.id);if(children.length)html+=`<div class="category-cards">${children.map(c=>`<a class="cms-button" href="${url(c.id)}">${esc(t(c.title))}</a>`).join('')}</div>`;
    }else if(page){title=t(page.title);const parent=page.parent?site.pages.find(p=>p.id===page.parent):null;html=page.id==='about'?'':`<a class="back-link" href="${parent?pageUrl(parent.id):url(page.category||'about')}">${esc(parent?t(parent.title):t(cats.find(c=>c.id===page.category)?.title)||l.back)}</a><h1>${esc(title)}</h1>${publicationTime(page)}`;if(page.published===false)html+=`<p role="status">${l.preview}</p>`;let content=page.blocks?.[lang]?.length?page.blocks[lang]:page.blocks?.en||[];if(keywordChildren(page).length){let replaced=false;content=content.map(block=>{if(block.type==='intro'&&!replaced){replaced=true;return {...block,text:keywordSummary(page)};}return block;});}html+=`<article class="cms-blocks">${blocks(content)}</article>`;const children=sort(published.filter(p=>p.parent===page.id));if(children.length){const buttons=listing(children,true);const start=html.indexOf('<article class="cms-blocks">');html=html.slice(0,start)+buttons+html.slice(start);}
    }else html=`<h1>${l.missing}</h1><a href="${url('about')}">${l.about}</a>`;
    document.title=`${t(p.name)} — ${title} · justdobruce`;document.getElementById('main').innerHTML=html;document.getElementById('footer').innerHTML='<span>justdobruce</span><span>justdobruce@gmail.com</span>';document.dispatchEvent(new CustomEvent('bruce:render'));
  }
  document.getElementById('language').addEventListener('change',e=>{const path=location.hash.replace(/^#\/?/,'').split('?')[0]||'about';history.replaceState(null,'',`#/${path}?lang=${e.target.value}`);render();});
  document.getElementById('view-mode').addEventListener('change',e=>{mode=e.target.value==='dark'?'dark':'light';try{localStorage.setItem('view-mode',mode);}catch{}render();});
  window.BruceSite={get:()=>site,set:value=>{site=value;},render,language:()=>lang};document.dispatchEvent(new CustomEvent('bruce:ready'));
  window.addEventListener('hashchange',()=>{render();document.getElementById('main').focus({preventScroll:true});window.scrollTo(0,0);});render();
})();
