export const clone=value=>JSON.parse(JSON.stringify(value));
import {LANGS as languages} from './languages.js';
export {languages};
export const blockTypes=['heading','paragraph','intro','eyebrow','image','video','button','divider'];
export function translated(object,key,lang,value){if(!languages.includes(lang))throw Error('Invalid language');if(typeof object[key]==='string')object[key]={en:object[key]};object[key]??={};object[key][lang]=value;}
export function editableBlocks(page,lang){page.blocks??={};if(!page.blocks[lang]?.length)page.blocks[lang]=clone(page.blocks.en||[]);return page.blocks[lang];}
export function addPage(site,{id,category='',parent='',title='',lang='en'}){
  if(!/^[a-z0-9-]+$/.test(id)||site.pages.some(p=>p.id===id)||site.categories.some(c=>c.id===id))throw Error('Use a unique ID with lowercase letters, numbers and hyphens.');
  if(category&&!site.categories.some(c=>c.id===category))throw Error('Category not found');
  if(parent&&!site.pages.some(p=>p.id===parent))throw Error('Parent not found');
  const page={id,title:Object.fromEntries(languages.map(code=>[code,''])),summary:Object.fromEntries(languages.map(code=>[code,''])),category,parent,order:Math.max(0,...site.pages.filter(p=>p.category===category&&p.parent===parent).map(p=>p.order||0))+1,published:true,blocks:Object.fromEntries(languages.map(code=>[code,[]]))};page.title[lang]=title;site.pages.push(page);return page;
}
export function deletePage(site,id){if(id==='about')throw Error('About me cannot be deleted.');if(site.pages.some(p=>p.parent===id))throw Error('Move or remove child pages first.');if(site.pages.some(p=>languages.some(l=>(p.blocks?.[l]||[]).some(b=>b.type==='button'&&b.page===id))))throw Error('Remove buttons linking to this page first.');site.pages=site.pages.filter(p=>p.id!==id);}
export function deleteCategory(site,id){if(site.pages.some(p=>p.category===id)||site.categories.some(c=>c.parent===id))throw Error('Move child pages and categories first.');site.categories=site.categories.filter(c=>c.id!==id);}
export function moveBlock(page,lang,index,direction){const items=editableBlocks(page,lang),next=index+direction;if(next<0||next>=items.length)return;[items[index],items[next]]=[items[next],items[index]];}
export function safeUploadName(file){const ext=file.name.split('.').pop().toLowerCase();if(!['jpg','jpeg','png','webp','gif','pdf'].includes(ext))throw Error('Use JPG, PNG, WebP, GIF or PDF.');if(file.size>3*1024*1024)throw Error('Maximum 3 MB per file.');return 'uploads/inline-'+crypto.randomUUID()+'.'+ext;}
