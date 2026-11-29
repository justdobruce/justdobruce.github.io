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
const photoAlignments=['left','center','right'];
const PreviewImage=Image.extend({
 addAttributes(){
  return {...this.parent(),photoAlign:{
   default:null,
   parseHTML:img=>photoAlignments.find(value=>img.classList.contains('photo-align-'+value))||null,
   renderHTML:attrs=>photoAlignments.includes(attrs.photoAlign)?{class:'photo-align-'+attrs.photoAlign}:{}
  }};
 },
 addNodeView(){
  const create=this.parent();
  if(!create)return null;
  return props=>{
   const view=create(props);
   const img=view.dom.querySelector('img');
   function sync(node){
    view.dom.style.justifyContent=({left:'flex-start',center:'center',right:'flex-end'})[node.attrs.photoAlign]||'';
    const preview=globalThis.BruceEditorMedia?.get(node.attrs.src);
    if(preview&&img.src!==preview)img.src=preview;
    img.style.width=node.attrs.width?Number(node.attrs.width)+'px':'';
    img.style.height='auto';
   }
   sync(props.node);
   const update=view.update.bind(view);
   view.update=(node,...args)=>{const ok=update(node,...args);if(ok)sync(node);return ok;};
   return view;
  };
 }
});
export function insertPhoto(editor,src,alt){
 if(editor.isDestroyed)return;
 editor.chain().focus().setImage({src,alt}).command(({tr,commands})=>{
  let pos;
  tr.doc.descendants((node,index)=>{if(node.type.name==='image'&&node.attrs.src===src)pos=index;});
  return pos!==undefined&&commands.setNodeSelection(pos);
 }).run();
}
const Video=Node.create({name:'videoEmbed',group:'block',atom:true,addAttributes(){return {url:{default:'',parseHTML:e=>e.getAttribute('data-video')}};},parseHTML(){return [{tag:'div[data-video]'}];},renderHTML({HTMLAttributes}){return ['div',{'data-video':HTMLAttributes.url,class:'rich-video-placeholder'},'▶ '+HTMLAttributes.url];}});
const Indent=Extension.create({name:'indent',addGlobalAttributes(){return [{types:['paragraph','heading'],attributes:{indent:{default:0,parseHTML:e=>Number(e.getAttribute('data-indent'))||0,renderHTML:a=>a.indent?{'data-indent':a.indent,style:`margin-left:${Math.min(8,a.indent)*2}em`}:{}}}}];}});
const ButtonStyle=Extension.create({name:'buttonStyle',addGlobalAttributes(){return [{types:['link'],attributes:{class:{default:null,parseHTML:e=>e.classList.contains('cms-button')?'cms-button':null,renderHTML:a=>a.class==='cms-button'?{class:'cms-button'}:{}}}}];}});
export function createEditor(element,html,onUpdate,upload,onError){
 const insert=async files=>{for(const file of files){if(!file.type.startsWith('image/'))continue;try{const src=await upload(file);insertPhoto(editor,src,file.name);}catch(e){onError(e.message);}}};
 const editor=new Editor({element,extensions:[StarterKit.configure({link:{openOnClick:false}}),TextStyleKit,TextAlign.configure({types:['heading','paragraph']}),PreviewImage.configure({resize:{enabled:true,directions:['top-left','top-right','bottom-left','bottom-right'],alwaysPreserveAspectRatio:true}}),TableKit.configure({table:{resizable:true}}),Mathematics.configure({katexOptions:{throwOnError:false,trust:false}}),Highlight.configure({multicolor:true}),Video,Indent,ButtonStyle],content:html,editorProps:{attributes:{'aria-label':'Article content / 본문 / 本文',role:'textbox','aria-multiline':'true'},handlePaste:(view,event)=>{const data=event.clipboardData;let files=Array.from(data?.files||[]).filter(file=>file.type.startsWith('image/'));if(!files.length)files=Array.from(data?.items||[]).filter(item=>item.kind==='file'&&item.type.startsWith('image/')).map(item=>item.getAsFile()).filter(Boolean);if(files.length){event.preventDefault();void insert(files);return true;}return false;},handleDrop:(view,event,slice,moved)=>{const files=[...(event.dataTransfer?.files||[])];if(files.length){event.preventDefault();const pos=view.posAtCoords({left:event.clientX,top:event.clientY});if(pos)editor.commands.setTextSelection(pos.pos);void insert(files);return true;}return false;}},onUpdate:()=>onUpdate(editor.getHTML())});return editor;
}
