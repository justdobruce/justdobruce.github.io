import test from 'node:test';
import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';
import {TranslationSync} from './translation.js';
import {localized, fingerprint, localizeName} from './languages.js';
import {addPage} from './editor-core.js';

const zh = 'zh-Hans';
const mockTranslation = (text,lang) => ({ko:'번역',ja:'翻訳',[zh]:'译文'})[lang]+' '+text;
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
    return mockTranslation(text,target);
  }});
  sync.reset(site);
  assert.equal(localized(title,zh,site.translationState['pages/example/title']),title.en);
  assert.deepEqual(await sync.sync(site),{complete:2,failed:1,updated:true});
  assert.equal(title[zh],'原文');
  assert.equal(localized(title,zh,site.translationState['pages/example/title']),title.en);
  chineseReady = true;
  assert.deepEqual(await sync.sync(site),{complete:1,failed:0,updated:true});
  assert.equal(localized(title,zh,site.translationState['pages/example/title']),mockTranslation(title.en,zh));
  assert.deepEqual(await sync.sync(site),{complete:0,failed:0,updated:false});
  assert.deepEqual(calls,['ko','ja',zh,zh]);
});

test('new English rich text translates into all targets without changing media, URLs, math or code',async()=>{
  const {site} = fixture();
  const document = new JSDOM('').window.document;
  const sync = new TranslationSync({document,translate:async(text,_source,target)=>mockTranslation(text,target)});
  sync.reset(site);
  const page = addPage(site,{id:'post-new',title:'New article'});
  page.blocks.en = [{type:'richtext',html:'<p>See Bruce: https://example.com/MixedCase</p><img src="/uploads/test.png" alt="Photo"><pre><code>Foo()</code></pre><span data-latex="x+y">x+y</span>'}];
  assert.equal((await sync.sync(site)).complete,6);
  assert.equal(page.title[zh],mockTranslation('New article',zh));
  assert.equal(page.blocks[zh][0].html,'<p>译文 See 布鲁斯: https://example.com/MixedCase</p><img src="/uploads/test.png" alt="译文 Photo"><pre><code>Foo()</code></pre><span data-latex="x+y">x+y</span>');
});

test('manual translation edits never become source and locks survive an English update',async()=>{
  const {site,title} = fixture();
  const calls = [];
  const sync = new TranslationSync({translate:async(text,_source,target)=>{calls.push(target);return mockTranslation(text,target);}});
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
  const sync = new TranslationSync({translate:async(text,_source,target)=>{await paused;return mockTranslation(text,target);}});
  sync.reset(site);
  title.en = 'First edit';
  const pending = sync.sync(site);
  title.en = 'Second edit';
  resume();
  await pending;
  await sync.sync(site);
  for (const lang of ['ko','ja',zh]) assert.equal(title[lang],mockTranslation('Second edit',lang));
});

test('publish fallback reuses repeated segments and preserves line breaks and inline math',async()=>{
  const {site} = fixture();
  const page = addPage(site,{id:'post-fallback',title:'Example'});
  page.blocks.en = [{type:'paragraph',text:'Example\r\n\n  Example \\(x^2\\) and $y=2$'}];
  const sync = new TranslationSync();
  sync.model = async()=>{throw Error('No native browser translator');};
  const calls = [], closed = [];
  sync.fallback = target => ({
    translate: async text => {
      calls.push([target,text]);
      return mockTranslation(text,target);
    },
    close: () => closed.push(target)
  });
  const result = await sync.sync(site);
  assert.equal(result.complete,6);
  assert.deepEqual(closed,['ko','ja',zh]);
  for (const lang of closed) {
    assert.deepEqual(calls.filter(([target])=>target===lang),[[lang,'Example'],[lang,'Example \\(x^2\\) and $y=2$']]);
    assert.equal(page.blocks[lang][0].text,mockTranslation('Example',lang)+'\r\n\n  '+mockTranslation('Example \\(x^2\\) and $y=2$',lang));
  }
  assert.deepEqual(await sync.sync(site,{useFallback:true}),{complete:0,failed:0,updated:false});
});

test('Simplified Chinese localizes the display name without changing identifiers',async()=>{
  const text = '我是Bruce。@Bruce Bruce_Dev Bruce@example.com Bruce.com https://example.com/?name=Bruce';
  const expected = text.replace('我是Bruce','我是布鲁斯');
  assert.equal(localizeName(text,zh),expected);
  for (const lang of ['en','ko','ja']) assert.equal(localizeName(text,lang),text);

  const {site} = fixture();
  const page = addPage(site,{id:'post-bruce',title:'Bruce'});
  page.blocks.en = [{type:'paragraph',text:'Bruce @Bruce Bruce_Dev Bruce@example.com Bruce.com https://example.com/?name=Bruce'}];
  const sync = new TranslationSync({translate:async()=>{throw Error('The name and identifiers do not need inference');}});
  assert.equal((await sync.sync(site,{terms:[],onlyTarget:zh})).complete,2);
  assert.equal(page.title[zh],'布鲁斯');
  assert.equal(page.blocks[zh][0].text,page.blocks.en[0].text.replace('Bruce','布鲁斯'));
});

test('discard invalid cached translations, retry with the worker, and cache only accepted results',async()=>{
  const {site,title} = fixture();
  title.en = 'Paper or video';
  title.ja = 'あるいは,か,あるいはそのことがらよか.';
  const state = site.translationState['pages/example/title'];
  state.hash = fingerprint(title.en);
  assert.equal(localized(title,'ja',state),title.en);

  const calls = [];
  const sync = new TranslationSync({translate:async(text)=>{
    calls.push(['native',text]);
    return '<unk> 論文';
  }});
  sync.fallback = () => ({
    close(){},
    async translate(text,retry){
      calls.push([retry?'retry':'worker',text]);
      return retry?'論文または動画':'動画 動画 動画';
    }
  });
  await sync.sync(site,{onlyTarget:'ja'});
  assert.equal(localized(title,'ja',state),'論文または動画');
  assert.deepEqual(calls.map(([provider])=>provider),['native','worker','retry']);
  assert.ok(calls.every(([,text])=>text==='Paper or video'));

  const second = addPage(site,{id:'post-same-title',title:title.en});
  await sync.sync(site,{onlyTarget:'ja'});
  assert.equal(second.title.ja,title.ja);
  assert.equal(calls.length,3);
});

test('invalid rich text falls back to the original while stored translations remain recoverable',async()=>{
  const {site} = fixture();
  const {blocks,id} = site.pages[0];
  blocks.en = [{type:'richtext',html:'<p>Technical paper</p>'}];
  blocks.ja = [{type:'richtext',html:'<p>&lt;unk&gt; 論文</p>'}];
  const document = new JSDOM('').window.document;
  const sync = new TranslationSync({document,translate:async()=> '論文�'});
  sync.fallback = () => ({close(){},translate:async()=> 'garbled text'});
  const result = await sync.sync(site,{onlyTarget:'ja'});
  assert.equal(result.failed,1);
  assert.match(blocks.ja[0].html,/unk/);
  assert.deepEqual(localized(blocks,'ja',site.translationState['pages/'+id+'/blocks']),blocks.en);
});

test('the approved label and the link separator translate without inference',async()=>{
  const {site} = fixture();
  const document = new JSDOM('').window.document;
  const sync = new TranslationSync({document,translate:async()=>{throw Error('Unexpected inference');}});
  const page = addPage(site,{id:'post-study-test',title:'Study Website'});
  page.blocks.en = [{type:'richtext',html:'<p><a href="/first">https://example.com/a</a></p><p></p><p><em></em></p><p data-indent="2">or</p><p><a href="/second">https://example.com/b</a></p>'}];
  assert.equal((await sync.sync(site,{useFallback:false})).complete,6);
  for(const [lang,label,separator] of [['ko','학습 웹사이트','또는'],['ja','学習サイト','または'],[zh,'学习网站','或']]){
    assert.equal(page.title[lang],label);
    assert.equal(page.blocks[lang][0].html,page.blocks.en[0].html.replace('>or<','>'+separator+'<'));
  }
});

test('masked retry preserves a technical term without splitting the surrounding sentence',async()=>{
  const {site,title} = fixture();
  title.en = 'Read the paper or see GitHub';
  const seen = [];
  const sync = new TranslationSync({translate:async()=> '論文かギットハブを参照'});
  sync.fallback = () => ({
    close(){},
    async translate(text){
      seen.push(text);
      return text.includes('[[1]]')?'論文を読むか、[[1]]を参照してください。':'論文かギットハブを参照';
    }
  });
  await sync.sync(site,{onlyTarget:'ja'});
  assert.equal(title.ja,'論文を読むか、GitHubを参照してください。');
  assert.deepEqual(seen,['Read the paper or see GitHub','Read the paper or see [[1]]']);
});

test('worker rejects unknown IDs from the Korean target vocabulary before decoding',async()=>{
  const {readFile} = await import('node:fs/promises');
  const {runInNewContext} = await import('node:vm');
  const worker = (await readFile(new URL('./translation-worker.js',import.meta.url),'utf8')).replace(/^import .*;$/m,'');
  const messages = [];
  const generations = [];
  const self = {postMessage: message=>messages.push(message)};
  const env = {backends:{onnx:{wasm:{}}}};
  const config = {decoder_start_token_id:9,pad_token_id:9,eos_token_id:0};
  const model = {
    config,
    async generate(options) {
      generations.push(options);
      return {tolist:()=>[[9n,options.no_repeat_ngram_size ? 3n : 2n,0n]]};
    }
  };
  class KoreanDecoder {
    model = {unk_token_id:2};
    decode(ids,options) {
      assert.equal(ids.join(','),'3');
      assert.equal(options.skip_special_tokens,false);
      return '논문';
    }
  }
  runInNewContext(worker,{
    self,env,PreTrainedTokenizer:KoreanDecoder,fetch:async()=>({ok:true,json:async()=>({})}),
    AutoTokenizer:{from_pretrained:async()=> text=>({input_ids:text})},
    AutoModelForSeq2SeqLM:{from_pretrained:async()=>model}
  });
  await self.onmessage({data:{target:'ko',text:'Paper'}});
  await self.onmessage({data:{target:'ko',text:'Paper',retry:true}});
  assert.match(messages[0].error,/unknown tokens/);
  assert.equal(messages[1].text,'논문');
  assert.equal(generations[1].input_ids,'Paper');
  assert.equal(generations[1].no_repeat_ngram_size,3);
});
