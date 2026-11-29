import DOMPurify from 'dompurify';
import katex from 'katex';
const allowedStyle=/^(color|background-color|font-family|font-size|text-align|margin-left|width|height)$/;
DOMPurify.addHook('uponSanitizeAttribute',(_,data)=>{if(data.attrName==='style')data.attrValue=data.attrValue.split(';').filter(s=>{const [k,v]=s.split(':');return allowedStyle.test(k.trim())&&v&&!/url|expression|var\(|[<>]/i.test(v);}).join(';');});
export function cleanHTML(html){return DOMPurify.sanitize(html,{FORBID_TAGS:['script','style','iframe','object','embed','form','input','button','svg','math'],ADD_ATTR:['data-latex','data-type','data-video','data-indent','data-language','data-width','data-height','target','rel'],ALLOW_DATA_ATTR:false});}
export function renderRich(html,document=globalThis.document){const host=document.createElement('div');host.innerHTML=cleanHTML(html);for(const a of host.querySelectorAll('a')){a.rel='noopener noreferrer';if(a.getAttribute('href')?.startsWith('http'))a.target='_blank';}
 for(const img of host.querySelectorAll('img')){const src=img.getAttribute('src');if(globalThis.BruceEditorMedia?.has(src))img.src=globalThis.BruceEditorMedia.get(src);img.loading='lazy';}
 for(const node of host.querySelectorAll('[data-latex]')){node.innerHTML=katex.renderToString(node.getAttribute('data-latex'),{displayMode:node.dataset.type==='block-math',throwOnError:false,trust:false});}
 for(const node of host.querySelectorAll('[data-video]')){try{const u=new URL(node.dataset.video);let src='';if(['www.youtube.com','youtube.com','youtu.be'].includes(u.hostname)){const id=u.hostname==='youtu.be'?u.pathname.slice(1):u.searchParams.get('v')||u.pathname.split('/').pop();if(/^[\w-]{11}$/.test(id))src='https://www.youtube-nocookie.com/embed/'+id;}else if(['vimeo.com','www.vimeo.com'].includes(u.hostname)&&/^\/\d+$/.test(u.pathname))src='https://player.vimeo.com/video'+u.pathname;if(src){const f=document.createElement('iframe');f.src=src;f.title='Video';f.loading='lazy';f.allowFullscreen=true;f.referrerPolicy='strict-origin-when-cross-origin';node.replaceChildren(f);}else if(u.protocol==='https:'&&/\.(mp4|webm)(\?|$)/i.test(u.href)){const v=document.createElement('video');v.src=u.href;v.controls=true;v.preload='metadata';node.replaceChildren(v);}else node.textContent=u.href;}catch{node.remove();}}
 return host.innerHTML;
}
globalThis.BruceRich={cleanHTML,renderRich};
