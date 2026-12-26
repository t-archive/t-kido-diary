// Public citation-candidate search; no client secrets or automatic search retries.
const RELEASE_ENABLED=true;
const SITE_ORIGIN='https://t-archive.github.io';
const ENDPOINT='https://kido-r16-r10-production-private.treecorner123.workers.dev/ai-search';
const SITEKEY='0x4AAAAAAG7dS8yy4FlDf5zM'; // public Turnstile sitekey, not secret
const el=id=>document.getElementById(id);
const add=(p,tag,t)=>{const x=document.createElement(tag);x.textContent=t;p.append(x);return x;};
function render(result){
 const box=el('kido-ai-results');box.replaceChildren();
 if(result?.publishable!==false||!['review_only','insufficient_evidence'].includes(result.status)||!Array.isArray(result.claims)||result.claims.length>60)throw Error('response');
 const frag=document.createDocumentFragment();
 for(const c of result.claims){
  const u=new URL(c.url);
  if(u.origin!==SITE_ORIGIN||!u.pathname.startsWith('/t-kido-diary/')||!u.pathname.endsWith('.html')||u.username||u.password||u.search||c.url.includes('\\')||/[\x00-\x20]/.test(c.url)||!['原文','現代語訳'].includes(c.kind)||!['claim','source','title'].every(k=>typeof c[k]==='string')||c.review_required!==true||c.speaker_status!=='unverified'||c.alignment!=='not_sentence_aligned')throw Error('citation');
  const a=add(frag,'article','');add(a,'h3',c.source+'｜'+c.kind);add(a,'p',c.title);add(a,'blockquote',c.claim);const link=add(a,'a','史料を開く');link.href=u.href;link.rel='noopener noreferrer';
 }
 add(box,'p',result.claims.length?'引用候補です。質問への結論、木戸本人の発言か、原文と現代語訳の文単位の対応は未確認です。':'引用できる根拠が不足しています。');
 box.append(frag);
}
function start(){
 const form=el('kido-ai-form');if(!form)return;
 const q=el('kido-ai-question'),btn=el('kido-ai-submit'),status=el('kido-ai-status');
 form.addEventListener('submit',e=>e.preventDefault());
 if(!RELEASE_ENABLED||location.origin!==SITE_ORIGIN||location.pathname!=='/t-kido-diary/search.html')return;
 let token='',busy=false,widget=null; const invalidate=()=>{token='';btn.disabled=true;};
 const script=document.createElement('script');script.src='https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';script.async=true;
 script.onerror=()=>{status.textContent='認証を読み込めません。通常検索をご利用ください。';};
 script.onload=()=>{try{widget=window.turnstile.render(el('kido-ai-challenge'),{sitekey:SITEKEY,action:'kido_search',retry:'never','refresh-expired':'never','refresh-timeout':'never',callback:t=>{if(!busy){token=t;btn.disabled=false;status.textContent='検索できます。';}},'expired-callback':invalidate,'error-callback':invalidate,'timeout-callback':invalidate});q.disabled=false;}catch{invalidate();}};
 form.addEventListener('submit',async e=>{
  e.preventDefault();if(busy||!token||!q.value.trim()||q.value.length>240||/[\p{Cf}\p{Cs}\x00-\x1f]/u.test(q.value))return;
  busy=true;const challenge=token;invalidate();q.disabled=true;status.textContent='史料を検索しています。';el('kido-ai-results').replaceChildren();
  const ac=new AbortController(),timer=setTimeout(()=>ac.abort(),90000);
  try{const r=await fetch(ENDPOINT,{method:'POST',credentials:'omit',redirect:'error',cache:'no-store',headers:{'Content-Type':'application/json'},body:JSON.stringify({question:q.value,challenge}),signal:ac.signal});
   if(r.status===429){status.textContent='利用上限に達しました。通常検索をご利用ください。';return;}
   if(!r.ok||!/^application\/json(?:;|$)/i.test(r.headers.get('Content-Type')||''))throw Error('response');
   const reader=r.body?.getReader();if(!reader)throw Error('body');const chunks=[];let size=0;
   try{for(;;){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>65536){void reader.cancel().catch(()=>{});throw Error('size');}chunks.push(value);}}finally{reader.releaseLock();}
   const data=new Uint8Array(size);let pos=0;for(const chunk of chunks){data.set(chunk,pos);pos+=chunk.length;}render(JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(data)));status.textContent='検索が完了しました。';
  }catch{status.textContent='検索できませんでした。自動再試行は行いません。通常検索をご利用ください。';}
  finally{clearTimeout(timer);busy=false;q.disabled=false;invalidate();}
 });
 // User must explicitly obtain a new challenge by page reload; no retry/reset.
 document.head.append(script);
}
start();
