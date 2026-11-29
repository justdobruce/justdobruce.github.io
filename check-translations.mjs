// Run with Node.js: node check-translations.mjs
import fs from 'node:fs';
import vm from 'node:vm';
const context={window:{}};
vm.createContext(context);
for(const file of ['content.js','interest-model.js','i18n.js']) vm.runInContext(fs.readFileSync(new URL(file,import.meta.url),'utf8'),context);
const issues=[...context.window.SITE_I18N.audit(context.window.SITE_CONTENT),...context.window.SITE_I18N.audit(context.window.INTEREST_CATEGORIES,'categories')];
if(issues.length){console.error('Translations need review:\n'+issues.join('\n'));process.exitCode=1;}
else console.log('All English-source translations are synchronized.');
