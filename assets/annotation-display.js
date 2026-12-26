/* R06: Display only, preserve source data and annotations' content. */
(()=>{'use strict';
const labels = ["小字注（前頁より）", "割注（前頁より）", "割注・前頁続き", "原割注訳・続き", "割注・続き", "原傍注訳", "原刊傍注", "原刊割書", "原刊割注", "原割注訳", "原小字注", "原本割注", "原頭注訳", "右傍小字", "左傍小字", "行間小字", "下小字", "中小字", "割注続", "割注訳", "原傍注", "原刊注", "原割注", "原本注", "原注訳", "原頭注", "右小字", "小字注", "左小字", "底本注", "欄外注", "細字注", "編者注", "著者注", "傍注", "傍記", "割書", "割注", "原注", "小字", "小注"];
const keep = new Set(["下小字", "中小字", "傍記", "割注・前頁続き", "割注・続き", "割注続", "割注（前頁より）", "原割注訳・続き", "原頭注", "原頭注訳", "右傍小字", "右小字", "小字", "小字注（前頁より）", "左傍小字", "左小字", "欄外注", "行間小字"]);
const pattern = new RegExp('〔('+labels.join('|')+')[：:]','g');
function originalNotes(value){
 const s=String(value??'');let result='',pos=0;
 while(true){
  pattern.lastIndex=pos;const m=pattern.exec(s);if(!m)break;
  let end=pattern.lastIndex,depth=1;
  for(;end<s.length;end++){if(s[end]==='〔')depth++;else if(s[end]==='〕'&&--depth===0)break;}
  if(end===s.length){result+=s.slice(pos,pattern.lastIndex);pos=pattern.lastIndex;continue;}
  const start=m.index+m[0].length;
  result+=s.slice(pos,m.index)+'（'+(keep.has(m[1])?m[1]+'：':'')+originalNotes(s.slice(start,end))+'）';pos=end+1;
 }
 return result+s.slice(pos);
}
window.kidoOriginalAnnotationDisplay=originalNotes;
const normalizeSpelling=text=>text.replace(/マヽ／ママ|ママ／マヽ|マヽ/g,'ママ');
function scan(root){
 const change=node=>{const parent=node.parentElement;if(!parent||parent.closest('script,style,textarea,code'))return;
  let value=originalNotes(node.nodeValue);if(!parent.closest('pre'))value=normalizeSpelling(value);
  if(value!==node.nodeValue)node.nodeValue=value;};
 if(root.nodeType===3){change(root);return;}
 const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);while(walker.nextNode())change(walker.currentNode);
}
function start(){scan(document.body);new MutationObserver(changes=>{for(const change of changes){if(change.type==='characterData')scan(change.target);else for(const node of change.addedNodes)scan(node);}}).observe(document.body,{subtree:true,childList:true,characterData:true});}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
})();
