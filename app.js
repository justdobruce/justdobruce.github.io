(() => {
  'use strict';
  const data = window.SITE_CONTENT;
  const categories = window.INTEREST_CATEGORIES;
  const languages = ['en', 'ko', 'ja'];
  let viewMode = 'light';
  try { if (localStorage.getItem('view-mode') === 'dark') viewMode = 'dark'; } catch {}
  function applyViewMode() {
    document.documentElement.setAttribute('data-theme', viewMode);
    document.getElementById('view-mode').value = viewMode;
  }
  const viewLabels = {
    en: ['View Mode', 'Light', 'Dark'],
    ko: ['화면 모드', '밝음', '어두움'],
    ja: ['表示モード', 'ライト', 'ダーク']
  };
  const labels = {
    en: { about:'About me', interests:'Interests', hello:'hello!', location:'Location', now:'A few things I’m into', all:'Explore my interests', current:'Current Interests', past:'Past Interests', collection:'A cabinet of curiosities.', collectionIntro:'Lifelong pursuits, new explorations, and things enjoyed along the way.', eyebrow:'FOLLOWING MY CURIOSITY', back:'All interests', experience:'My experience', motivation:'What draws me in', learning:'What I’m learning', media:'Video', empty:'Past interests will find a home here. Stories coming soon.', end:'Always room for something new.', footer:'One Bruce. An expanding universe.', prototype:'Prototype · Sample content & illustrations', missing:'Page not found', missingBody:'This page may have moved. Explore the interests collection to find something new.', skip:'Skip to content', language:'Language' },
    ko: { about:'소개', interests:'관심사', hello:'안녕!', location:'위치', now:'요즘 마음이 가는 것들', all:'관심사 둘러보기', current:'현재 관심사', past:'지난 관심사', collection:'호기심을 모아 둔 곳.', collectionIntro:'평생 이어갈 관심사, 새롭게 탐구할 분야, 그리고 즐거움을 주는 취미.', eyebrow:'호기심을 따라', back:'모든 관심사', experience:'나의 경험', motivation:'마음이 끌리는 이유', learning:'배우고 있는 것들', media:'영상', empty:'지난 관심사를 하나씩 기록해 둘 공간입니다. 이야기는 곧 채워집니다.', end:'새로운 것을 위한 자리는 언제나 있어요.', footer:'브루스의 우주는 계속 확장 중.', prototype:'프로토타입 · 예시 글과 일러스트', missing:'페이지를 찾을 수 없습니다', missingBody:'페이지가 이동했을 수 있습니다. 관심사 목록에서 새로운 이야기를 찾아보세요.', skip:'본문 바로가기', language:'언어' },
    ja: { about:'私について', interests:'興味・関心', hello:'こんにちは!', location:'拠点', now:'最近、気になっていること', all:'興味・関心を見る', current:'今の興味・関心', past:'これまでの興味・関心', collection:'好奇心のコレクション。', collectionIntro:'生涯の探求、新たな探究分野、そして日々を彩る趣味。', eyebrow:'好奇心の向くままに', back:'興味・関心の一覧', experience:'私の経験', motivation:'惹かれる理由', learning:'学んでいること', media:'動画', empty:'これまでの関心を少しずつ記録していく場所です。物語はこれから。', end:'新しいことのために、いつも余白を。', footer:'ブルースの宇宙は、まだまだ広がる。', prototype:'プロトタイプ · サンプル文章とイラスト', missing:'ページが見つかりません', missingBody:'ページが移動した可能性があります。興味・関心の一覧をご覧ください。', skip:'本文へ移動', language:'言語' }
  };
  const escape = value => String(value ?? '').replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
  let lang = 'en';
  const t = value => window.SITE_I18N.text(value, lang);
  const url = path => `#/${path}?lang=${lang}`;
  const icons = [
    '<rect x="2" y="5" width="20" height="14" rx="4"/><path d="m10 9 5 3-5 3z"/>',
    '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M7 10v7m0-10v.5M11 17v-7m0 3c0-4 6-4 6 0v4"/>',
    '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m3 6 9 7 9-7"/>',
    '<path d="M5 2h9l5 5v15H5zM14 2v6h5M8 13h8M8 17h6"/>'
  ];
  const image = item => `<img src="${escape(item.image)}" alt="${escape(t(item.caption))}" loading="lazy" width="600" height="400">`;
  function card(item, mini = false) {
    return `<a class="${mini ? 'mini-card' : 'card'}" href="${url(`interests/topic/${item.id}`)}">${mini ? image(item) : `<div class="card-image">${image(item)}</div>`}<div><h3>${escape(t(item.title))}</h3><p>${escape(t(mini ? item.tag : item.subtitle))}</p></div></a>`;
  }
  function render() {
    window.SITE_I18N.reset();
    const [rawPath, query = ''] = location.hash.replace(/^#\/?/, '').split('?');
    const aliases={explorations:'interests/category/explorations',hobbies:'interests/category/hobbies',interests:'interests/category/explorations','interests/category/lifelong':'interests/category/hobbies','interests/topic/robotics':'interests/topic/bio-robotics'};
    const path = aliases[rawPath] || rawPath || 'about';
    const requestedLang = new URLSearchParams(query).get('lang');
    lang = languages.includes(requestedLang) ? requestedLang : 'en';
    const l = labels[lang];
    document.documentElement.lang = lang;
    const [viewLabel, lightLabel, darkLabel] = viewLabels[lang];
    document.getElementById('view-label').textContent = viewLabel;
    document.getElementById('view-mode').setAttribute('aria-label', viewLabel);
    document.getElementById('view-mode').innerHTML = `<option value="light">${lightLabel}</option><option value="dark">${darkLabel}</option>`;
    applyViewMode();
    document.getElementById('language').value = lang;
    document.querySelector('.language-control label').textContent = l.language;
    document.getElementById('language').setAttribute('aria-label', l.language);
    document.querySelector('.skip-link').textContent = l.skip;
    document.querySelector('.wordmark').href = url('about');
    const p = data.profile;
    document.getElementById('profile').innerHTML = `<div class="portrait-wrap"><img class="portrait" src="${escape(p.image)}" alt="${escape(t(p.imageAlt))}" width="200" height="244"></div><h2>${escape(t(p.name))}</h2><p class="profile-description">${escape(t(p.description))}</p>${t(p.location) ? `<p class="location"><span aria-hidden="true">⌖</span>${escape(t(p.location))}</p>` : ""}<ul class="social-links">${['youtube','linkedin','email','cv'].map((key,i) => `<li><a href="${escape(p.links[key])}"${i < 2 ? ' target="_blank" rel="noopener noreferrer"' : ''}><svg viewBox="0 0 24 24" aria-hidden="true">${icons[i]}</svg>${['YouTube','LinkedIn','Email','CV'][i]}</a></li>`).join('')}</ul>`;
    const activeTopic=data.interests.find(i=>path==='interests/topic/'+i.id||path==='interests/'+i.id);
    const active=path==='about'?'about':activeTopic?.category || (path.includes('/hobbies')?'hobbies':'explorations');
    document.getElementById('navigation').innerHTML=['about',...categories.map(c=>c.id)].map(key=>`<a href="${url(key)}" class="${active===key?'active':''}"${active===key?' aria-current="page"':''}>${key==='about'?l.about:escape(t(categories.find(c=>c.id===key).title))}</a>`).join('');
    let html, title;
    if (path === 'about') {
      const a = data.about;
      title = l.about;
      html = `<p class="eyebrow">${escape(t(a.eyebrow))}</p><p class="intro">${t(a.greeting) ? escape(t(a.greeting))+"<br>" : ""}${escape(t(a.intro))}</p>${a.paragraphs.filter(text => t(text)).map(text => `<p class="body-copy">${escape(t(text))}</p>`).join('')}`;
    } else if (path === 'interests') {
      title = l.interests;
      html = `<p class="eyebrow">${l.eyebrow}</p><h1>${l.collection}</h1><p class="body-copy">${l.collectionIntro}</p><div class="category-cards">${categories.map(category=>`<a class="category-card" href="${url(category.id)}"><img src="${escape(category.image)}" alt="" width="600" height="400"><div><h2>${escape(t(category.title))}</h2><p>${escape(t(category.description))}</p><span class="category-count">${data.interests.filter(i=>i.category===category.id).length} ${({en:'topics',ko:'개 주제',ja:'テーマ'})[lang]}</span></div></a>`).join('')}</div>`;
    } else if (path.startsWith('interests/category/') && categories.some(c=>path==='interests/category/'+c.id)) {
      const category=categories.find(c=>path==='interests/category/'+c.id);
      title=t(category.title);
      const topics=data.interests.filter(i=>i.category===category.id);
      html=`<h1>${escape(title)}</h1><p class="body-copy">${escape(t(category.description))}</p><div class="cards topic-cards">${topics.map(i=>card(i)).join('')||'<p>'+({en:'No topics yet.',ko:'아직 주제가 없습니다.',ja:'まだテーマがありません。'})[lang]+'</p>'}</div>`;
    } else {
      const item = data.interests.find(i => path === `interests/topic/${i.id}` || path === `interests/${i.id}`);
      if (item) {
        title = t(item.title);
        const category=categories.find(c=>c.id===item.category);
        html = `<div class="topic-breadcrumb"><a class="back-link" href="${url(category.id)}">${escape(t(category.title))}</a></div><p class="eyebrow">${escape(t(category.title))}</p><h1>${escape(t(item.title))}</h1><p class="intro">${escape(t(item.subtitle))}</p><img class="detail-hero" src="${escape(item.image)}" alt="${escape(t(item.caption))}" width="900" height="500"><p class="caption">${escape(t(item.caption))}</p>${['experience','motivation','learning'].map(key=>`<section class="detail-section"><h2>${l[key]}</h2><p>${escape(t(item[key]))}</p></section>`).join('')}${(item.gallery || []).map(photo=>`<figure><img class="detail-hero" src="${escape(photo.src)}" alt="${escape(t(photo.caption))}" loading="lazy"><figcaption class="caption">${escape(t(photo.caption))}</figcaption></figure>`).join('')}${(item.links || []).length ? `<section class="detail-section"><h2>${({en:"Links & resources",ko:"링크와 자료",ja:"リンクと資料"})[lang]}</h2><ul class="resource-links">${item.links.map(link=>`<li><a href="${escape(link.url)}" target="_blank" rel="noopener noreferrer">${escape(t(link.label))}</a></li>`).join('')}</ul></section>` : ""}${item.video ? `<h2>${l.media}</h2><video controls preload="metadata" aria-label="${escape(t(item.title))}"><source src="${escape(item.video)}" type="video/mp4"><a href="${escape(item.video)}">${l.media}</a></video>` : ''}`;
      } else {
        title = l.missing;
        html = `<h1>${l.missing}</h1><p class="body-copy">${l.missingBody}</p><a class="text-link" href="${url('interests')}">${l.back}</a>`;
      }
    }
    document.title = `${t(p.name)} — ${title} · Bruceniverse`;
    const translationNotice = window.SITE_I18N.pending && lang !== 'en' ? '<p class="body-copy" role="status">'+({ko:'일부 번역을 갱신 중입니다. 해당 내용은 최신 영어 원문으로 표시합니다.',ja:'一部の翻訳は更新待ちのため、最新の英語原文を表示しています。'})[lang]+'</p>' : '';
    document.getElementById('main').innerHTML = translationNotice + html;
    document.getElementById('footer').innerHTML = `<span>justdobruce</span><span>justdobruce@gmail.com</span>`;
  }
  document.getElementById('language').addEventListener('change', event => {
    const path = location.hash.replace(/^#\/?/,'').split('?')[0] || 'about';
    const scrollPosition = window.scrollY;
    history.replaceState(null, '', `#/${path}?lang=${event.target.value}`);
    render();
    window.scrollTo(0, scrollPosition);
  });
  document.getElementById('view-mode').addEventListener('change', event => {
    viewMode = event.target.value === 'dark' ? 'dark' : 'light';
    applyViewMode();
    try { localStorage.setItem('view-mode', viewMode); } catch {}
  });
  window.addEventListener('hashchange', () => { render(); document.getElementById('main').focus({preventScroll:true}); window.scrollTo(0,0); });
  render();
  window.renderSite = render;
})();
