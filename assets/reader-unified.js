(()=>{'use strict';
 const select=document.querySelector('select#kido-view-mode');
 // R399: site-wide display preference. Storage denial must not block reading.
const viewKey='kido-reader-view-v1',viewModes=['both','original','translation'];
function loadReaderView(){
 for(const storage of ['localStorage','sessionStorage']){
  try{const value=window[storage].getItem(viewKey);if(viewModes.includes(value))return value;}catch{}
 }
 return null;
}
function saveReaderView(value){
 if(!viewModes.includes(value))return;
 for(const storage of ['localStorage','sessionStorage']){
  try{window[storage].setItem(viewKey,value);}catch{}
 }
}

 // All historical pair layouts, including early Bunsho volumes.
 const pairs=[...document.querySelectorAll('.continuous-pair,main .pair')];
 const panes=[...document.querySelectorAll('.panes')];
 const single=panes.length===1 && (panes[0].classList.contains('original')?'original':panes[0].classList.contains('translation')?'translation':'');
 function apply(mode, navigate=false){
  if(!viewModes.includes(mode))mode='both';
  if(navigate)saveReaderView(mode);
  // Ibun single-text URLs contain only one text. Follow the existing equivalent page link.
  if(single&&navigate&&mode!==single){
   const directory=mode==='both'?'compare':mode;
   const link=[...document.querySelectorAll('article nav.modes a, nav.modes a')].find(a=>a.getAttribute('href')?.startsWith('../'+directory+'/'));
   if(link){location.href=link.href;return;}
  }
  document.documentElement.dataset.readerView=mode;
  pairs.forEach(pair=>{
   const o=pair.querySelector('.original'),t=pair.querySelector('.translation');
   if(o)o.hidden=(mode==='translation');if(t)t.hidden=(mode==='original');
  });
  document.querySelectorAll('.remaining-pair').forEach(pair=>{
   const o=pair.querySelector('.remaining-original'),t=pair.querySelector('.remaining-modern');
   if(o)o.hidden=(mode==='translation');if(t)t.hidden=(mode==='original');
  });
  panes.forEach(group=>{
   group.querySelectorAll(':scope > .pane').forEach(pane=>{
    const o=pane.classList.contains('original')||!!pane.querySelector('.text.original,[data-text="original"]');
    const t=pane.classList.contains('translation')||!!pane.querySelector('.text.translation,[data-text="translation"]');
    pane.hidden=(o&&!t&&mode==='translation')||(t&&!o&&mode==='original');
   });
  });
  if(select)select.value=mode;
  document.querySelectorAll('[data-view-mode]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.viewMode===mode)));
 }
 if(select){
  select.addEventListener('change',()=>apply(select.value,true));
  // A single-text Ibun URL is explicit: show its available text; do not redirect
  // merely because a stored preference differs. Compare URLs can show all modes.
  const restore=()=>apply(single||loadReaderView()||select.value||'both');
  restore();
  window.addEventListener('pageshow',restore);
  window.addEventListener('storage',e=>{if(e.key===viewKey&&!single)restore();});
 }
 // Explicit mode links on Ibun pages and its three mode-specific TOCs.
 document.querySelectorAll('nav[aria-label="表示形式"] a').forEach(a=>a.addEventListener('click',()=>{
  const h=a.getAttribute('href')||'';
  const m=h.match(/(?:^|\/)(original|translation|compare)(?:\/|\.html(?:#|$))/);
  if(m)saveReaderView(m[1]==='compare'?'both':m[1]);
 }));
 document.querySelectorAll('[data-view-mode]').forEach(b=>b.addEventListener('click',()=>apply(b.dataset.viewMode,true)));
 const local=document.querySelector('#kido-local-search');
 if(local){local.addEventListener('keydown',e=>{if(e.key==='Enter'){const q=local.value.trim();if(q){const f=local.form;if(f)f.requestSubmit();}}});}
})();
