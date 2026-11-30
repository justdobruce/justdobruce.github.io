// Runs on the owner's device. No translation server, API key, or billing.
import {TARGET_LANGS, fingerprint, hasTranslation, translationFields, translationIsCurrent} from './languages.js';

const chromeLanguage = lang => lang === 'zh-Hans' ? 'zh' : lang;
const optionsFor = target => ({sourceLanguage:'en', targetLanguage:chromeLanguage(target)});
const activationRequired = 'Enable the on-device language pack in desktop Chrome. / 데스크톱 Chrome에서 언어팩을 활성화하세요. / 请在桌面版 Chrome 中启用语言包。';
const defaultTerms = ['Bruce','justdobruce','GitHub','SKKU','KAI','AI','AGI'];
const clone = value => value === undefined ? undefined : structuredClone(value);

export class TranslationSync {
  constructor({translate, onStatus=()=>{}, document=globalThis.document}={}) {
    this.translate = translate;
    this.onStatus = onStatus;
    this.document = document;
    this.snapshot = new Map();
    this.translators = new Map();
  }

  reset(site) {
    this.snapshot = new Map(translationFields(site).map(({path,object,key}) => [path, clone(object[key])]));
  }

  enable(target, progress=()=>{}) {
    if (!globalThis.Translator || !TARGET_LANGS.includes(target)) throw Error(activationRequired);
    if (this.translators.has(target)) return this.translators.get(target);
    // Start creation in the click handler so Chrome can authorize the download.
    const job = globalThis.Translator.create({
      ...optionsFor(target),
      monitor: monitor => monitor.addEventListener('downloadprogress', event => progress(Math.round(event.loaded*100)))
    }).catch(error => {
      this.translators.delete(target);
      throw error;
    });
    this.translators.set(target, job);
    return job;
  }

  async model(target) {
    if (!this.translators.has(target)) {
      if (await globalThis.Translator?.availability(optionsFor(target)) !== 'available') throw Error(activationRequired);
      return this.enable(target);
    }
    return this.translators.get(target);
  }

  recordManualEdit(site, lang, protect) {
    if (!TARGET_LANGS.includes(lang)) return;
    for (const {object,key,path} of translationFields(site)) {
      const values = object[key], prior = this.snapshot.get(path) || {};
      if (fingerprint(values[lang]) === fingerprint(prior[lang])) continue;
      const state = this.state(site,path);
      const hash = fingerprint(values.en);
      state.targets[lang] = {status:'complete',hash};
      if (protect) state.locked[lang] = true;
      this.snapshot.set(path,{...prior,[lang]:clone(values[lang])});
    }
  }

  state(site,path) {
    site.translationState ??= {};
    const state = site.translationState[path] ??= {};
    state.targets ??= {};
    state.locked ??= {};
    return state;
  }

  async text(text, translate, terms) {
    if (!text.trim()) return text;
    const escaped = [...new Set(terms.filter(Boolean))].sort((a,b)=>b.length-a.length)
      .map(term => term.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'));
    const chunks = text.split(new RegExp('(https?://[^\\s<>]+'+(escaped.length?'|'+escaped.join('|'):'')+')','g'));
    let result = '';
    for (const [index,chunk] of chunks.entries()) {
      if (index%2 || !chunk.trim()) {
        result += chunk;
      } else {
        const [,before,body,after] = chunk.match(/^(\s*)([\s\S]*?)(\s*)$/);
        const translated = await translate(body);
        if (typeof translated !== 'string' || !translated.trim()) throw Error('Empty translation / 번역 결과가 비어 있습니다 / 译文为空');
        result += before+translated.trim()+after;
      }
    }
    return result;
  }

  async html(html, translate, terms) {
    const doc = this.document.implementation.createHTMLDocument('');
    doc.body.innerHTML = html;
    const visit = async node => {
      if (node.nodeType === 3) {
        node.textContent = await this.text(node.textContent,translate,terms);
        return;
      }
      if (node.nodeType !== 1 || node.matches('pre,code,[data-latex],[data-type="inline-math"],[data-type="block-math"],[translate="no"]')) return;
      for (const child of [...node.childNodes]) await visit(child);
      for (const attr of ['alt','title','aria-label']) {
        if (node.hasAttribute(attr)) node.setAttribute(attr, await this.text(node.getAttribute(attr),translate,terms));
      }
    };
    await visit(doc.body);
    return doc.body.innerHTML;
  }

  async value(source, translate, terms) {
    if (typeof source === 'string') return this.text(source,translate,terms);
    const blocks = clone(source);
    for (const block of blocks) {
      if (block.type === 'richtext') block.html = await this.html(block.html||'',translate,terms);
      else if (!['code','math','divider'].includes(block.type)) {
        for (const key of ['text','caption','alt']) {
          if (typeof block[key] === 'string') block[key] = await this.text(block[key],translate,terms);
        }
      }
    }
    return blocks;
  }

  audit(site) {
    return translationFields(site).map(({object,key,path}) => {
      const values = object[key], state = site.translationState?.[path];
      return {
        path,...state,
        missing: TARGET_LANGS.filter(lang => hasTranslation(values.en) && !hasTranslation(values[lang])),
        stale: TARGET_LANGS.filter(lang => hasTranslation(values[lang]) && !translationIsCurrent(values,lang,state))
      };
    });
  }

  async sync(site,{terms=site.translationGlossary||defaultTerms,pageId,onlyTarget}={}) {
    let complete=0, failed=0, updated=false;
    const models = new Map();
    for (const {object,key,path} of translationFields(site)) {
      if (pageId && !path.startsWith('pages/'+pageId+'/')) continue;
      const values = object[key], source = values.en;
      if (typeof source !== 'string' && !Array.isArray(source)) continue;
      const prior = this.snapshot.get(path);
      const hash = fingerprint(source);
      const existing = site.translationState?.[path];
      const sourceChanged = prior && fingerprint(prior.en) !== hash;
      for (const target of onlyTarget ? [onlyTarget] : TARGET_LANGS) {
        const previous = site.translationState?.[path]?.targets?.[target];
        if (existing?.locked?.[target]) continue;
        if (previous?.status === 'complete' && previous.hash === hash && hasTranslation(values[target]) === hasTranslation(source)) continue;
        if (!sourceChanged && translationIsCurrent(values,target,existing)) continue;
        if (!hasTranslation(source) && !hasTranslation(values[target])) continue;
        const state = this.state(site,path);
        const before = fingerprint(values[target]);
        const unchanged = () => object[key] === values && fingerprint(values.en) === hash &&
          fingerprint(values[target]) === before && state.targets[target] === previous && !state.locked[target];
        let next;
        try {
          if (!hasTranslation(source)) {
            values[target] = typeof source === 'string' ? '' : [];
          } else {
            this.onStatus(path,target,'translating');
            if (!this.translate && !models.has(target)) models.set(target, this.model(target));
            const translate = this.translate
              ? text => this.translate(text,'en',target)
              : text => models.get(target).then(model => model.translate(text));
            if (!this.translate) await models.get(target);
            const result = await this.value(source,translate,terms);
            if (!unchanged()) continue;
            values[target] = result;
          }
          next = {status:'complete',hash};
          if (onlyTarget && prior) prior[target] = clone(values[target]);
          complete++;
        } catch (error) {
          if (!unchanged()) continue;
          next = {status:'failed',hash,error:error.message};
          failed++;
        }
        if (JSON.stringify(previous) !== JSON.stringify(next)) updated = true;
        state.targets[target] = next;
      }
      // Keep a changed English baseline until every target has been considered.
      if (!onlyTarget && fingerprint(values.en) === hash) this.snapshot.set(path,clone(values));
    }
    return {complete,failed,updated};
  }
}
