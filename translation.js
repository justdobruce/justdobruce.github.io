// Translation runs on the owner's device.
import {TARGET_LANGS, fingerprint, hasTranslation, translationFields, translationIsCurrent, displayIdentifiers, bruceName, localizeName, translatedLabel, alternativeConnector, validTranslation} from './languages.js?v=translation-quality-1';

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
    this.segments = new Map();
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

  fallback(target) {
    const worker = new Worker(new URL('./translation-worker.js?v=translation-quality-1', import.meta.url), {type:'module'});
    let failure;
    return {
      close: () => worker.terminate(),
      translate: (text, retry=false) => {
        if (failure) throw failure;
        return new Promise((resolve,reject) => {
          const finish = (error,value,fatal=false) => {
            clearTimeout(timer);
            if (error) {
              if (fatal) {
                failure = error;
                worker.terminate();
              }
              reject(error);
            } else resolve(value);
          };
          const timer = setTimeout(() => finish(Error('On-device translation timed out'),null,true), 120000);
          worker.onmessage = ({data}) => finish(data.error ? Error(data.error) : null,data.text);
          worker.onerror = () => finish(Error('Could not load the on-device translation model'),null,true);
          worker.postMessage({target,text,retry});
        });
      }
    };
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

  async text(text, translate, terms, target) {
    if (!text.trim()) return text;
    const chinese = target === 'zh-Hans';
    const label = translatedLabel(text.trim(),target);
    if (label) return text.replace(text.trim(),label);
    const escaped = [...new Set(terms.filter(term => term && (!chinese || term !== 'Bruce')))].sort((a,b)=>b.length-a.length)
      .map(term => term.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'));
    const math = /\\\([\s\S]*?\\\)|\\\[[\s\S]*?\\\]|\$\$[\s\S]*?\$\$|\$[^$\s\r\n][^$\r\n]*?\$/;
    const namedIdentifier = /[\w./\\%+~-]*Bruce[\w./\\%+~-]*/;
    const protectedPatterns = [math.source,displayIdentifiers.source];
    if (chinese) protectedPatterns.push(bruceName.source,namedIdentifier.source);
    if (escaped.length) protectedPatterns.push('(?<![\\p{L}\\p{N}_])(?:'+escaped.join('|')+')(?![\\p{L}\\p{N}_])');
    const protectedText = new RegExp(protectedPatterns.join('|'),'gu');
    const localizeLiteral = literal => literal === 'Bruce' ? localizeName(literal,target) : literal;
    const normalize = result => result.replace(protectedText,localizeLiteral);
    const parts = text.match(new RegExp('(?:'+math.source+'|[^\\r\\n])+|\\r\\n|[\\r\\n]','g'));
    for (const [index,part] of parts.entries()) {
      if (!part.trim()) continue;
      const [,before,body,after] = part.match(/^(\s*)([\s\S]*?)(\s*)$/);
      const literals = [...body.matchAll(protectedText)].map(match => match[0]);
      const prose = body.replace(protectedText,'');
      if (!/\p{L}/u.test(prose)) {
        parts[index] = normalize(part);
        continue;
      }
      const expected = literals.map(localizeLiteral);
      const accept = result => {
        let remaining = result;
        for (const literal of expected) {
          if (!remaining.includes(literal)) return false;
          remaining = remaining.replace(literal,'');
        }
        return validTranslation(result,body,target) && validTranslation(remaining,prose,target,{generated:true});
      };
      const markers = literals.map((_,i) => '[['+(i+1)+']]');
      let markerIndex = 0;
      const masked = literals.length && !body.includes('[[') ? body.replace(protectedText,() => markers[markerIndex++]) : '';
      const restore = candidate => {
        for (const [index,marker] of markers.entries()) {
          if (candidate.split(marker).length !== 2) return '';
          candidate = candidate.replace(marker,expected[index]);
        }
        return candidate;
      };
      const result = await translate(body,{accept,masked,restore,normalize});
      parts[index] = before+result+after;
    }
    return parts.join('');
  }

  async html(html, translate, terms, target) {
    const doc = this.document.implementation.createHTMLDocument('');
    doc.body.innerHTML = html;
    const visit = async node => {
      if (node.nodeType === 3) {
        const paragraph = node.parentElement;
        const adjacentLink = direction => {
          let sibling = paragraph[direction];
          while (sibling && !sibling.textContent.trim() && !sibling.querySelector('a[href]')) sibling = sibling[direction];
          return sibling?.querySelector('a[href]');
        };
        if (/^or$/i.test(node.textContent.trim()) && paragraph.matches('p') &&
            paragraph.childNodes.length === 1 && adjacentLink('previousElementSibling') && adjacentLink('nextElementSibling')) {
          node.textContent = node.textContent.replace(/or/i,alternativeConnector[target]);
          return;
        }
        node.textContent = await this.text(node.textContent,translate,terms,target);
        return;
      }
      if (node.nodeType !== 1 || node.matches('pre,code,[data-latex],[data-type="inline-math"],[data-type="block-math"],[translate="no"]')) return;
      for (const child of [...node.childNodes]) await visit(child);
      for (const attr of ['alt','title','aria-label']) {
        if (node.hasAttribute(attr)) node.setAttribute(attr, await this.text(node.getAttribute(attr),translate,terms,target));
      }
    };
    await visit(doc.body);
    return doc.body.innerHTML;
  }

  async value(source, translate, terms, target) {
    if (typeof source === 'string') return this.text(source,translate,terms,target);
    const blocks = clone(source);
    for (const block of blocks) {
      if (block.type === 'richtext') block.html = await this.html(block.html||'',translate,terms,target);
      else if (!['code','math','divider'].includes(block.type)) {
        for (const key of ['text','caption','alt']) {
          if (typeof block[key] === 'string') block[key] = await this.text(block[key],translate,terms,target);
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

  async sync(site,{terms=site.translationGlossary||defaultTerms,pageId,onlyTarget,useFallback=true}={}) {
    let complete=0, failed=0, updated=false;
    const fields = translationFields(site)
      .filter(({path}) => !pageId || path.startsWith('pages/'+pageId+'/'))
      .map(field => ({...field, hash:fingerprint(field.object[field.key].en)}));

    for (const target of onlyTarget ? [onlyTarget] : TARGET_LANGS) {
      let model, worker;
      const translate = async (text,{accept,masked,restore,normalize}) => {
        const cacheKey = JSON.stringify([target,text]);
        const cached = this.segments.get(cacheKey);
        if (cached && accept(cached)) return cached;
        const attempts = [
          async () => this.translate ? this.translate(text,'en',target) : (await (model ??= this.model(target))).translate(text)
        ];
        if (useFallback) {
          attempts.push(
            () => (worker ??= this.fallback(target)).translate(text),
            async () => {
              const candidate = await (worker ??= this.fallback(target)).translate(masked||text,true);
              return masked && typeof candidate === 'string' ? restore(candidate) : candidate;
            }
          );
        }
        let error;
        for (const attempt of attempts) {
          try {
            const candidate = await attempt();
            const result = typeof candidate === 'string' ? normalize(candidate.trim()) : '';
            if (!accept(result)) throw Error('The translation failed validation');
            if (this.segments.size >= 500) this.segments.delete(this.segments.keys().next().value);
            this.segments.set(cacheKey,result);
            return result;
          } catch (failure) {
            error = failure;
          }
        }
        throw error;
      };
      try {
        for (const {object,key,path,hash} of fields) {
          const values = object[key], source = values.en;
          if (typeof source !== 'string' && !Array.isArray(source)) continue;
          if (fingerprint(source) !== hash) continue;
          const prior = this.snapshot.get(path);
          const existing = site.translationState?.[path];
          const previous = existing?.targets?.[target];
          if (!hasTranslation(source) && previous?.status === 'complete' && previous.hash === hash && !hasTranslation(values[target])) continue;
          const sourceChanged = prior && fingerprint(prior.en) !== hash;
          if (existing?.locked?.[target]) continue;
          if (!sourceChanged && translationIsCurrent(values,target,existing)) continue;
          if (!hasTranslation(source) && !hasTranslation(values[target])) continue;

          const state = this.state(site,path);
          const before = fingerprint(values[target]);
          const unchanged = () => object[key] === values && fingerprint(values.en) === hash &&
            fingerprint(values[target]) === before && state.targets[target] === previous && !state.locked[target];
          let next;
          try {
            if (hasTranslation(source)) this.onStatus(path,target,'translating');
            const result = await this.value(source,translate,terms,target);
            if (!unchanged()) continue;
            values[target] = result;
            next = {status:'complete',hash};
            if (onlyTarget && prior) prior[target] = clone(result);
            complete++;
          } catch (error) {
            if (!unchanged()) continue;
            next = {status:'failed',hash,error:error.message};
            failed++;
          }
          if (JSON.stringify(previous) !== JSON.stringify(next)) updated = true;
          state.targets[target] = next;
        }
      } finally {
        worker?.close();
      }
    }
    if (!onlyTarget) {
      for (const {object,key,path,hash} of fields) {
        if (fingerprint(object[key].en) === hash) this.snapshot.set(path,clone(object[key]));
      }
    }
    return {complete,failed,updated};
  }
}
