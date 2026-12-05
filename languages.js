export const languageNames = {en:'English', ko:'한국어', ja:'日本語', 'zh-Hans':'简体中文'};
export const LANGS = Object.keys(languageNames);
export const TARGET_LANGS = LANGS.filter(lang => lang !== 'en');
export const aboutLabels = {en:'About me', ko:'소개', ja:'私について', 'zh-Hans':'关于我'};
export const hasTranslation = value => Array.isArray(value) ? value.length > 0 : typeof value === 'string' && Boolean(value.trim());

// Keep names in prose distinct from URLs, email addresses and handles.
export const displayIdentifiers = /(?:[A-Za-z][A-Za-z0-9+.-]*:\/\/|mailto:|www\.)[^\s<>"，。！？；]+|[\w.!#$%&'*+/=?^`{|}~-]+@[\w.-]+|[@#][\w.-]+/;
export const bruceName = /(?<![A-Za-z0-9_@#.\/\\%+~-])Bruce(?![A-Za-z0-9_@#\/\\%+~-]|\.[A-Za-z0-9])/;
const nameOrIdentifier = new RegExp(displayIdentifiers.source+'|'+bruceName.source,'g');

export function localizeName(value, lang) {
  return lang === 'zh-Hans' && typeof value === 'string'
    ? value.replace(nameOrIdentifier, match => match === 'Bruce' ? '布鲁斯' : match)
    : value;
}

export function translationFields(site) {
  const fields = [];
  const add = (object, keys, prefix) => {
    for (const key of keys) {
      if (object[key] && typeof object[key] === 'object') fields.push({object, key, path:prefix+'/'+key});
    }
  };
  add(site.profile, ['name','description','location','imageAlt'], 'profile');
  for (const category of site.categories) add(category, ['title','description'], 'categories/'+category.id);
  for (const page of site.pages) add(page, ['title','summary','blocks'], 'pages/'+page.id);
  if (site.ui) add(site.ui, Object.keys(site.ui), 'ui');
  return fields;
}

export function fingerprint(value) {
  let hash = 2166136261;
  for (const character of JSON.stringify(value ?? '')) {
    hash ^= character.codePointAt(0);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16);
}

// These labels are reviewed as complete text units, including the existing URL title.
const studyWebsite = {en:'Study Website',ko:'학습 웹사이트',ja:'学習サイト','zh-Hans':'学习网站'};
export function translatedLabel(source, lang) {
  const match = typeof source === 'string' && source.match(/^Study Website( URL)?$/);
  return match && studyWebsite[lang] ? studyWebsite[lang]+(match[1]||'') : undefined;
}

export const alternativeConnector = {ko:'또는',ja:'または','zh-Hans':'或'};
const alternatives = {ko:/^(?:또는|혹은)$/,ja:/^(?:または|あるいは|か)$/, 'zh-Hans':/^(?:或|或者)$/};
const specialToken = /(?:<|&(?:amp;)*lt;|&#(?:0*60|x0*3c);)\/?(?:unk|pad|s|bos|eos|mask|sep|cls)(?:>|&(?:amp;)*gt;|&#(?:0*62|x0*3e);)|>>[\w-]+<<|\uFFFD|[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F]|(?:[ÃÂ][\u00A0-\u00BF]){2,}/iu;
const repeatedPhrase = /([\p{L}\p{N}]{2,}(?: +[\p{L}\p{N}]{2,}){0,5})(?:\s*[,、，;；|]\s*|\s+)\1(?:\s*[,、，;；|]\s*|\s+)\1(?![\p{L}\p{N}])/iu;
const repeatedAlternatives = /^(または|あるいは|か|또는|혹은|或|或者)\s*[,、，;；|]\s*(?:または|あるいは|か|또는|혹은|或|或者)(?:\s*[,、，;；|]|$)/u;
const scripts = {
  ko:/\p{Script=Hangul}/u,
  ja:/[\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Han}]/u,
  'zh-Hans':/\p{Script=Han}/u
};

export function validTranslation(text, source, lang, {generated=false}={}) {
  if (typeof text !== 'string' || !text.trim()) return false;
  if (specialToken.test(text) && (generated || text.trim() !== source.trim())) return false;
  if (repeatedPhrase.test(text.trim()) && !repeatedPhrase.test(source)) return false;
  if (repeatedAlternatives.test(text.trim()) && !repeatedAlternatives.test(source)) return false;
  if (/^(?:or|Or)$/.test(source.trim())) return Boolean(alternatives[lang]?.test(text.trim()));
  if (generated && /[a-z]{2}/i.test(source) && !scripts[lang]?.test(text)) return false;
  if (lang === 'ja') {
    const gaps = text.match(/(?<=[\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Han}]) +(?=[\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Han}])/gu);
    if (gaps?.length >= 4 && gaps.length * 6 > text.length) return false;
  }
  return true;
}

function usableTranslation(value, source, lang) {
  if (typeof value === 'string') {
    const label = translatedLabel(source,lang);
    return label ? value === label : validTranslation(value,typeof source === 'string' ? source : '',lang);
  }
  if (!Array.isArray(value)) return false;
  return value.every((block,index) => ['html','text','caption','alt'].every(key => {
    const text = block[key];
    if (typeof text !== 'string' || !text.trim() || ['code','math'].includes(block.type)) return true;
    const original = source?.[index]?.[key] || '';
    if (key !== 'html') return validTranslation(text,original,lang);
    // Check text runs independently so markup does not hide leaked tokens or repeated candidates.
    const visible = html => String(html).replace(/<(pre|code)\b[^>]*>[\s\S]*?<\/\1>/gi,'')
      .replace(/<(?!\/?(?:unk|pad|bos|eos|mask|sep|cls)\b)[^>]+>/gi,'\n');
    return visible(text).split('\n').every(run => !run.trim() || validTranslation(run,visible(original),lang));
  }));
}

export function translationIsCurrent(values, lang, state) {
  if (!hasTranslation(values[lang]) || !usableTranslation(values[lang],values.en,lang)) return false;
  if (state?.locked?.[lang] || !Object.hasOwn(values, 'en')) return true;
  const target = state?.targets?.[lang];
  // Keep pre-migration translations usable, including imported drafts without metadata.
  const hash = target?.hash ?? (state?.source === 'en' ? state.hash : undefined);
  return !hash || (hash === fingerprint(values.en) && (!target || target.status === 'complete'));
}

export function localized(values, lang, state) {
  if (typeof values === 'string') return values;
  if (!values || lang === 'en') return values?.en;
  return translatedLabel(values.en,lang) ?? (translationIsCurrent(values, lang, state) ? values[lang] : values.en);
}
