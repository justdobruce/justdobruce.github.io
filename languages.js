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

export function translationIsCurrent(values, lang, state) {
  if (!hasTranslation(values[lang])) return false;
  if (state?.locked?.[lang] || !Object.hasOwn(values, 'en')) return true;
  const target = state?.targets?.[lang];
  // Keep pre-migration translations usable, including imported drafts without metadata.
  const hash = target?.hash ?? (state?.source === 'en' ? state.hash : undefined);
  return !hash || (hash === fingerprint(values.en) && (!target || target.status === 'complete'));
}

export function localized(values, lang, state) {
  if (typeof values === 'string') return values;
  if (!values || lang === 'en') return values?.en;
  return translationIsCurrent(values, lang, state) ? values[lang] : values.en;
}
