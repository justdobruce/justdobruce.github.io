import test from 'node:test';
import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';
import {TranslationSync} from './translation.js';
import {localized, fingerprint} from './languages.js';
import {addPage} from './editor-core.js';

const zh = 'zh-Hans';
function fixture() {
  const title = {en:'Original',ko:'원문',ja:'原文',[zh]:'原文'};
  const site = {
    profile:{}, categories:[],
    pages:[{id:'example',title,blocks:{en:[]}}],
    translationState:{'pages/example/title':{source:'en',hash:fingerprint(title.en)}}
  };
  return {site,title};
}

test('CMS edits use the latest English fallback and only retry unfinished targets',async()=>{
  const {site,title} = fixture();
  title.en = 'Updated in Pages CMS';
  const calls = [];
  let chineseReady = false;
  const sync = new TranslationSync({translate:async(text,source,target)=>{
    calls.push(target);
    assert.equal(source,'en');
    if (target===zh && !chineseReady) throw Error('Model unavailable');
    return target+' '+text;
  }});
  sync.reset(site);
  assert.equal(localized(title,zh,site.translationState['pages/example/title']),title.en);
  assert.deepEqual(await sync.sync(site),{complete:2,failed:1,updated:true});
  assert.equal(title[zh],'原文');
  assert.equal(localized(title,zh,site.translationState['pages/example/title']),title.en);
  chineseReady = true;
  assert.deepEqual(await sync.sync(site),{complete:1,failed:0,updated:true});
  assert.equal(localized(title,zh,site.translationState['pages/example/title']),zh+' '+title.en);
  assert.deepEqual(await sync.sync(site),{complete:0,failed:0,updated:false});
  assert.deepEqual(calls,['ko','ja',zh,zh]);
});

test('new English rich text translates into all targets without changing media, URLs, math or code',async()=>{
  const {site} = fixture();
  const document = new JSDOM('').window.document;
  const sync = new TranslationSync({document,translate:async(text,_source,target)=>target+' '+text});
  sync.reset(site);
  const page = addPage(site,{id:'post-new',title:'New article'});
  page.blocks.en = [{type:'richtext',html:'<p>See Bruce: https://example.com/MixedCase</p><img src="/uploads/test.png" alt="Photo"><pre><code>Foo()</code></pre><span data-latex="x+y">x+y</span>'}];
  assert.equal((await sync.sync(site)).complete,6);
  assert.equal(page.title[zh],zh+' New article');
  assert.equal(page.blocks[zh][0].html,'<p>zh-Hans See Brucezh-Hans : https://example.com/MixedCase</p><img src="/uploads/test.png" alt="zh-Hans Photo"><pre><code>Foo()</code></pre><span data-latex="x+y">x+y</span>');
});

test('manual translation edits never become source and locks survive an English update',async()=>{
  const {site,title} = fixture();
  const calls = [];
  const sync = new TranslationSync({translate:async(text,_source,target)=>{calls.push(target);return target+' '+text;}});
  sync.reset(site);
  title[zh] = '人工审校的译文';
  sync.recordManualEdit(site,zh,true);
  await sync.sync(site);
  assert.deepEqual(calls,[]);
  assert.equal(title.en,'Original');
  title.en = 'Revised English';
  await sync.sync(site);
  assert.deepEqual(calls,['ko','ja']);
  assert.equal(localized(title,zh,site.translationState['pages/example/title']),'人工审校的译文');
});

test('a newer English edit cannot be overwritten by an in-flight translation',async()=>{
  const {site,title} = fixture();
  let resume;
  const paused = new Promise(resolve=>{resume=resolve;});
  const sync = new TranslationSync({translate:async(text,_source,target)=>{await paused;return target+' '+text;}});
  sync.reset(site);
  title.en = 'First edit';
  const pending = sync.sync(site);
  title.en = 'Second edit';
  resume();
  await pending;
  await sync.sync(site);
  for (const lang of ['ko','ja',zh]) assert.equal(title[lang],lang+' Second edit');
});
