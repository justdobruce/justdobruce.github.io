/* English is authoritative. _source records the English text last reviewed. */
window.SITE_I18N = (() => {
  let pending = 0;
  return {
    reset() { pending = 0; },
    get pending() { return pending; },
    text(value, language) {
      if (typeof value === 'string') return value;
      if (!value || typeof value.en !== 'string') return '';
      if (language === 'en' || value.en === '') return value.en;
      if (value._source !== value.en || typeof value[language] !== 'string' || !value[language].trim()) {
        pending++;
        return value.en;
      }
      return value[language];
    },
    audit(value, path = '') {
      const issues = [];
      function walk(node, key) {
        if (!node || typeof node !== 'object') return;
        if (typeof node.en === 'string') {
          for (const language of ['ko', 'ja']) {
            if (node.en && (node._source !== node.en || typeof node[language] !== 'string' || !node[language].trim())) issues.push(`${key}.${language}`);
            if (!node.en && node[language]) issues.push(`${key}.${language}: deleted English text`);
          }
          return;
        }
        for (const [name, child] of Object.entries(node)) walk(child, key ? `${key}.${name}` : name);
      }
      walk(value, path);
      return issues;
    }
  };
})();
