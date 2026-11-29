import {Editor,Node,Extension,mergeAttributes} from '@tiptap/core';
import StarterKit from '@tiptap/starter-kit';
import {TextStyleKit} from '@tiptap/extension-text-style';
import TextAlign from '@tiptap/extension-text-align';
import Image from '@tiptap/extension-image';
import {TableKit} from '@tiptap/extension-table';
import Mathematics from '@tiptap/extension-mathematics';
import Highlight from '@tiptap/extension-highlight';
export {Editor};
// Node view resolves local previews without writing blob URLs into the document.
const PreviewImage=Image.extend({addNodeView(){const factory=this.parent();if(!factory)return null;return props=>{const view=factory(props);const patch=node=>{const image=view.dom.matches('img')?view.dom:view.dom.querySelector('img');const src=globalThis.BruceEditorMedia?.get(node.attrs.src);if(image&&src)image.src=src;};patch(props.node);const update=view.update?.bind(view);if(update)view.update=(node,...args)=>{const result=update(node,...args);patch(node);return result;};return view;};}});
const Video=Node.create({name:'videoEmbed',group:'block',atom:true,addAttributes(){return {url:{default:'',parseHTML:e=>e.getAttribute('data-video')}};},parseHTML(){return [{tag:'div[data-video]'}];},renderHTML({HTMLAttributes}){return ['div',{'data-video':HTMLAttributes.url,class:'rich-video-placeholder'},'▶ '+HTMLAttributes.url];}});
const Indent=Extension.create({name:'indent',addGlobalAttributes(){return [{types:['paragraph','heading'],attributes:{indent:{default:0,parseHTML:e=>Number(e.getAttribute('data-indent'))||0,renderHTML:a=>a.indent?{'data-indent':a.indent,style:`margin-left:${Math.min(8,a.indent)*2}em`}:{}}}}];}});
const ButtonStyle=Extension.create({name:'buttonStyle',addGlobalAttributes(){return [{types:['link'],attributes:{class:{default:null,parseHTML:e=>e.classList.contains('cms-button')?'cms-button':null,renderHTML:a=>a.class==='cms-button'?{class:'cms-button'}:{}}}}];}});
export function createEditor(element,html,onUpdate,upload,onError){
 const insert=async files=>{for(const file of files){if(!file.type.startsWith('image/'))continue;try{const src=await upload(file);editor.chain().focus().setImage({src,alt:file.name}).run();}catch(e){onError(e.message);}}};
 const editor=new Editor({element,extensions:[StarterKit.configure({link:{openOnClick:false}}),TextStyleKit,TextAlign.configure({types:['heading','paragraph']}),PreviewImage.configure({resize:{enabled:true,directions:['top-left','top-right','bottom-left','bottom-right'],alwaysPreserveAspectRatio:true}}),TableKit.configure({table:{resizable:true}}),Mathematics.configure({katexOptions:{throwOnError:false,trust:false}}),Highlight.configure({multicolor:true}),Video,Indent,ButtonStyle],content:html,editorProps:{attributes:{'aria-label':'Article content / 본문 / 本文',role:'textbox','aria-multiline':'true'},handlePaste:(view,event)=>{const files=[...(event.clipboardData?.files||[])];if(files.length){event.preventDefault();void insert(files);return true;}return false;},handleDrop:(view,event,slice,moved)=>{const files=[...(event.dataTransfer?.files||[])];if(files.length){event.preventDefault();const pos=view.posAtCoords({left:event.clientX,top:event.clientY});if(pos)editor.commands.setTextSelection(pos.pos);void insert(files);return true;}return false;}},onUpdate:()=>onUpdate(editor.getHTML())});return editor;
}
