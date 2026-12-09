(()=>{'use strict';
 const select=document.querySelector('#kido-view-mode');
 function apply(mode){
  document.querySelectorAll('.continuous-pair').forEach(pair=>{
   const o=pair.querySelector('.original'),t=pair.querySelector('.translation');
   if(o)o.hidden=(mode==='translation'); if(t)t.hidden=(mode==='original');
  });
  document.querySelectorAll('.panes').forEach(panes=>{
   const o=panes.querySelector('.pane.original'),t=panes.querySelector('.pane.translation');
   if(o)o.hidden=(mode==='translation');if(t)t.hidden=(mode==='original');
  });
  if(select)select.value=mode;
  document.querySelectorAll('[data-view-mode]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.viewMode===mode)));
 }
 if(select){select.addEventListener('change',()=>apply(select.value));apply(select.value||'both');}
 document.querySelectorAll('[data-view-mode]').forEach(b=>b.addEventListener('click',()=>apply(b.dataset.viewMode)));
 const local=document.querySelector('#kido-local-search');
 if(local){local.addEventListener('keydown',e=>{if(e.key==='Enter'){const q=local.value.trim();if(q){const f=local.form;if(f)f.requestSubmit();}}});}
})();
