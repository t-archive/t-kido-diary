(()=>{'use strict';
 const select=document.querySelector('#kido-view-mode');
 // All historical pair layouts, including early Bunsho volumes.
 const pairs=[...document.querySelectorAll('.continuous-pair,main .pair')];
 const panes=[...document.querySelectorAll('.panes')];
 const single=panes.length===1 && (panes[0].classList.contains('original')?'original':panes[0].classList.contains('translation')?'translation':'');
 function apply(mode, navigate=false){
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
 if(select){select.addEventListener('change',()=>apply(select.value,true));apply(select.value||'both');}
 document.querySelectorAll('[data-view-mode]').forEach(b=>b.addEventListener('click',()=>apply(b.dataset.viewMode,true)));
 const local=document.querySelector('#kido-local-search');
 if(local){local.addEventListener('keydown',e=>{if(e.key==='Enter'){const q=local.value.trim();if(q){const f=local.form;if(f)f.requestSubmit();}}});}
})();
