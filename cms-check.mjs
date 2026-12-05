import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import {addPage, deletePage} from './editor-core.js';
import {LANGS, TARGET_LANGS, aboutLabels, localized, localizeName, translationFields, translationIsCurrent, hasTranslation} from './languages.js';

const read = path => fs.readFileSync(new URL(path,import.meta.url),'utf8');
const data = JSON.parse(read('site.json'));
const config = JSON.parse(read('.pages.yml'));
assert.equal(config.content[0].path,'site.json');
assert.deepEqual(config.components.translated.fields.map(f=>f.name),LANGS);
assert.deepEqual(config.content[0].fields.find(f=>f.name==='pages').fields.find(f=>f.name==='blocks').fields.map(f=>f.name),LANGS);
const ids = new Set(data.categories.map(c=>c.id));
for (const page of data.pages) {
  assert.ok(!ids.has(page.id) && /^[a-z0-9-]+$/.test(page.id),page.id);
  ids.add(page.id);
  if (page.category) assert.ok(data.categories.some(c=>c.id===page.category),page.category);
}
for (const {object,key,path} of translationFields(data)) {
  if (hasTranslation(object[key].en)) for (const lang of TARGET_LANGS) {
    assert.ok(translationIsCurrent(object[key],lang,data.translationState?.[path]),path+' '+lang);
  }
}

const source = read('cms.js').replace(/^import .*\n/,'');
async function render(route,lang,site=data) {
  const nodes = new Map();
  function get(id) {
    if (!nodes.has(id)) nodes.set(id,{innerHTML:'',querySelectorAll(){return [];},setAttribute(){},addEventListener(type,listener){this[type]=listener;}});
    return nodes.get(id);
  }
  const ctx = {
    LANGS,aboutLabels,localized,localizeName,URL,URLSearchParams,CustomEvent:class {},
    location:{href:'https://justdobruce.github.io/',hash:'#/'+route+'?lang='+lang},
    document:{documentElement:{setAttribute(){}},getElementById:get,querySelector:get,dispatchEvent(){}},
    fetch:async()=>({ok:true,json:async()=>site}),
    history:{replaceState(_a,_b,url){ctx.location.hash=url;}},
    BruceRich:{renderRich:html=>html},addEventListener(){}
  };
  ctx.window = ctx;
  await vm.runInNewContext(source,ctx);
  assert.equal(ctx.document.documentElement.lang,lang);
  const html = get('main').innerHTML;
  assert.ok(html.length,route);
  assert.doesNotMatch(html,/undefined/);
  get('language').change({target:{value:'zh-Hans'}});
  assert.equal(ctx.location.hash,'#/'+route+'?lang=zh-Hans');
  return html;
}
const routes = ['about',...data.categories.map(c=>c.id),...data.pages.filter(p=>p.id!=='about'&&p.published!==false).map(p=>'page/'+p.id)];
for (const lang of LANGS) for (const route of routes) await render(route,lang);
const draft = structuredClone(data);
draft.pages.push({id:'study',category:'explorations',parent:'artificial-intelligence',published:true,title:{en:'What I Want to Study'},blocks:{en:[
  {type:'heading',text:'New heading'},{type:'paragraph',text:'<script>bad</script>'},{type:'button',text:'Read',page:'reading'},
  {type:'image',src:'Photo_Bruce.jpg',alt:'Bruce'},{type:'video',url:'https://youtu.be/dQw4w9WgXcQ'},{type:'divider'}
]}});
const html = await render('page/study','zh-Hans',draft);
for (const pattern of [/New heading/,/&lt;script&gt;/,/#\/page\/reading\?lang=zh-Hans/,/youtube-nocookie/,/<hr/]) assert.match(html,pattern);
assert.match(await render('page/artificial-intelligence','zh-Hans',draft),/What I Want to Study/);
const cryptoId = 'investing-coming-soon-2';
// Give the post-list scenario empty topics independently of published content.
draft.pages = draft.pages.filter(page => !page.parent?.startsWith('crypto-'));
const coinIds = ['bitcoin','ethereum','solana','xrp','ada','chainlink'].map(id=>'crypto-'+id);
const coins = data.pages.filter(page=>page.parent===cryptoId);
assert.deepEqual(coins.map(page=>page.id),coinIds);
const stocks = data.pages.find(page=>page.title.en==='Expectations');
for (const lang of LANGS) {
  const crypto = await render('page/'+cryptoId,lang);
  assert.equal((crypto.match(/class="cms-button"/g)||[]).length,6);
  for (const coin of coins) {
    assert.ok(crypto.includes('href="#/page/'+coin.id+'?lang='+lang+'">'+coin.title[lang]+'</a>'));
    const empty = await render('page/'+coin.id,lang,draft);
    assert.ok(empty.includes('<h1>'+coin.title[lang]+'</h1>'));
    assert.ok(empty.includes('href="#/page/'+cryptoId+'?lang='+lang+'"'));
    assert.doesNotMatch(empty,/post-row/);
  }
  assert.match(await render('page/'+stocks.id,lang),/rich-content/);
}
for (const coin of coins) {
  const post = addPage(draft,{id:'post-test-'+coin.id,category:coin.category,parent:coin.id});
  for (const lang of LANGS) {
    post.title[lang] = coin.id+' '+lang;
    post.blocks[lang].push({type:'paragraph',text:'Body '+coin.id+' '+lang});
  }
}
for (const coin of coins) {
  const post = draft.pages.find(page=>page.parent===coin.id);
  for (const lang of LANGS) {
    const list = await render('page/'+coin.id,lang,draft);
    assert.equal((list.match(/class="cms-button post-row"/g)||[]).length,1);
    assert.ok(list.includes('href="#/page/'+post.id+'?lang='+lang+'"'));
    assert.ok((await render('page/'+post.id,lang,draft)).includes('Body '+coin.id+' '+lang));
  }
  post.title.en = 'Edited '+coin.id;
  assert.ok((await render('page/'+coin.id,'en',draft)).includes(post.title.en));
  post.published = false;
  assert.doesNotMatch(await render('page/'+coin.id,'en',draft),/post-row/);
  deletePage(draft,post.id);
  assert.ok(!draft.pages.some(page=>page.id===post.id));
}
console.log('Crypto topic links, isolated post lists, localized article bodies, draft visibility and Stocks article passed.');
const softRobotics = 'bio-engineering-coming-soon-1';
const sectionIds = ['study','papers','news'].map(name=>'soft-robotics-'+name);
const sections = sectionIds.map(id=>data.pages.find(page=>page.id===id));
const originalPost = data.pages.find(page=>page.id==='post-125a00aa-1cf6-4531-9c8a-7d9782a57b2c');
const sectionDraft = structuredClone(data);
sectionDraft.pages = sectionDraft.pages.filter(page=>page.id===originalPost.id || !sectionIds.includes(page.parent));
const posts = sections.map(section=>addPage(sectionDraft,{
  id:'post-test-'+section.id,category:section.category,parent:section.id,title:'Test '+section.title.en
}));
for (const lang of LANGS) {
  const home = await render('page/'+softRobotics,lang,sectionDraft);
  assert.match(home,/class="soft-robotics-nav"/);
  if (originalPost.parent===softRobotics) assert.ok(home.includes('/'+originalPost.id+'?lang='+lang));
  for (const [index,section] of sections.entries()) {
    assert.ok(home.includes('/'+section.id+'?lang='+lang+'">'+section.title[lang]+'</a>'));
    const list = await render('page/'+section.id,lang,sectionDraft);
    assert.ok(list.includes('/'+section.id+'?lang='+lang+'" aria-current="page"'));
    for (const post of [originalPost,...posts]) {
      assert.equal(list.includes('/'+post.id+'?lang='+lang),post===posts[index]||post.parent===section.id);
    }
    assert.doesNotMatch(await render('page/'+section.id,lang,{...sectionDraft,pages:sectionDraft.pages.filter(page=>page.parent!==section.id)}),/post-row/);
  }
}
posts[0].title.en = 'Edited Study post';
assert.match(await render('page/'+sectionIds[0],'en',sectionDraft),/Edited Study post/);
posts[0].published = false;
assert.ok(!(await render('page/'+sectionIds[0],'en',sectionDraft)).includes(posts[0].id));
deletePage(sectionDraft,posts[0].id);
assert.ok(!(await render('page/'+sectionIds[0],'en',sectionDraft)).includes(posts[0].id));
assert.match(await render('page/'+sectionIds[1],'en',sectionDraft),/Test Papers/);
assert.match(await render('page/'+sectionIds[2],'en',sectionDraft),/Test News/);
console.log('Soft Robotics navigation, original post, and independent post lists passed in all four languages.');
console.log(LANGS.length*routes.length+' route/language checks passed, plus English fallback and block rendering.');
