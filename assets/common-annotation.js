'use strict';
document.addEventListener('click',e=>{const b=e.target.closest('.kido-common-note__button');if(!b)return;const p=b.nextElementSibling;if(!p||!p.classList.contains('kido-common-note__panel'))return;const open=p.hidden;p.hidden=!open;b.setAttribute('aria-expanded',String(open));b.setAttribute('aria-label',open?'作業者注を閉じる':'作業者注を表示');});
