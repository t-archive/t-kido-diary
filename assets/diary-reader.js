/* 日記の旧暦カレンダーと全文検索。サーバー側の検索 API は不要。 */
(()=>{'use strict';
const script=document.currentScript;
const calURL=new URL('diary-calendar.json',script.src).href;
const indexURL=new URL('diary-search-index.json',script.src).href;
const monthCache=new Map();async function monthMarkup(year,file){if(!/^(?:meiji-\d{2}-\d{2}(?:-leap)?|other)\.html$/.test(file))throw Error('記事データが見つかりません');if(!monthCache.has(file)){const url=new URL('../data/diary-months/'+file.replace(/\.html$/,'.json'),script.src).href;const pending=fetch(url).then(res=>{if(!res.ok)throw Error('HTTP '+res.status);return res.json();}).then(markup=>{if(typeof markup!=='string')throw Error('記事データが見つかりません');return markup;}).catch(err=>{monthCache.delete(file);throw err;});monthCache.set(file,pending);}return monthCache.get(file);}
const $=(root,sel)=>root.querySelector(sel);
const root=document.querySelector('[data-diary-toolbar]');if(!root)return;
const hub=root.dataset.diaryToolbar==='hub',params=new URLSearchParams(location.search),main=document.querySelector('.diary-entries');
const modeEl=$(root,'#kido-view-mode');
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
if(modeEl&&main){
 const applyMode=()=>{main.dataset.viewMode=modeEl.value};
 const restoreMode=()=>{const v=loadReaderView();if(v)modeEl.value=v;applyMode();};
 modeEl.addEventListener('change',()=>{saveReaderView(modeEl.value);applyMode();});
 restoreMode();
 window.addEventListener('pageshow',restoreMode);
 window.addEventListener('storage',e=>{if(e.key===viewKey)restoreMode();});
}
const yearEl=$(root,'.diary-year'),monthEl=$(root,'.diary-month'),calendarEl=$(root,'.diary-calendar'),statusEl=$(root,'.diary-status');
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const n=s=>String(s).normalize('NFKC').toLowerCase().replace(/\s+/g,' ').trim();
let months=[],month=null,chosenDay=Number(params.get('day')||0),fullIndex=null,resultSet=[],resultCount=0;
function key(e){return [e.year,e.month,e.leap].join(':')}
function getMonth(){return months.find(x=>x.year===Number(yearEl.value)&&key(x)===monthEl.value)}
function setStatus(s){statusEl.textContent=s}
function populateYear(){const years=[...new Set(months.map(x=>x.year))];yearEl.innerHTML=years.map(y=>`<option value="${y}">明治${y===1?'元':y}年（${1867+y}年）</option>`).join('')}
function populateMonth(pref){const y=Number(yearEl.value),ms=months.filter(m=>m.year===y);monthEl.innerHTML=ms.map(m=>`<option value="${key(m)}">${m.leap?'閏':''}${m.month}月</option>`).join('');if(pref&&ms.some(m=>key(m)===pref))monthEl.value=pref}
function clearDiaryStructuredData(){document.getElementById('kido-structured-data')?.remove();}
function setDiaryStructuredData(m,kind){
 if(!hub)return;
 const base='https://t-archive.github.io/t-kido-diary/',url=document.querySelector('link[rel="canonical"]')?.href;
 if(!url)return;
 const expected=base+'reader.html'+(kind==='supplement'?'?supplement=1':key(m)===key(months[0])?'':`?year=${m.year}&month=${m.month}&leap=${m.leap}`);
 if(url!==expected||document.querySelector('meta[name="robots"]')?.content.includes('noindex'))return;
 clearDiaryStructuredData();
 const person={'@type':'Person',name:'木戸孝允',alternateName:'桂小五郎'};
 const book={'@type':'Book','@id':base+'reader.html#diary-work',name:'木戸孝允日記',inLanguage:'ja',author:person,editor:{'@type':'Person',name:'妻木忠太'}};
 const name=kind==='supplement'?'巻頭・補足資料':m.label;
 const work={'@type':'CreativeWork','@id':url+'#work',name:'木戸孝允日記｜'+name,inLanguage:'ja',isPartOf:{'@id':book['@id']}};
 if(kind==='month')work.author=person;
 const trail=[['トップページ',base],['木戸孝允日記',base+'reader.html']];
 if(url!==base+'reader.html')trail.push([name,url]);
 const bc={'@type':'BreadcrumbList','@id':url+'#breadcrumb',itemListElement:trail.map(([name,item],i)=>({'@type':'ListItem',position:i+1,name,item}))};
 const page={'@type':'WebPage','@id':url+'#webpage',url,name:document.title,description:document.querySelector('meta[name="description"]')?.content||'',inLanguage:'ja',isPartOf:{'@id':base+'#website'},mainEntity:{'@id':work['@id']},breadcrumb:{'@id':bc['@id']}};
 const node=document.createElement('script');node.id='kido-structured-data';node.type='application/ld+json';node.textContent=JSON.stringify({'@context':'https://schema.org','@graph':[page,book,work,bc]});document.head.append(node);
}
function applyDiarySEO(m,kind='month'){
 if(!hub)return;
 clearDiaryStructuredData();
 const base=new URL('https://t-archive.github.io/t-kido-diary/reader.html');
 let canonical=base.href,label='木戸孝允日記';
 if(kind==='supplement'){canonical+='?supplement=1';label+='｜巻頭・補足資料';}
 else if(kind==='month'&&m){if(key(m)!==key(months[0]))canonical+=`?year=${m.year}&month=${m.month}&leap=${m.leap}`;label+='｜'+m.label;}
 else if(kind==='search'){label+='｜本文検索';}
 let c=document.querySelector('link[rel="canonical"]');if(!c){c=document.createElement('link');c.rel='canonical';document.head.append(c);}c.href=canonical;
 let r=document.querySelector('meta[name="robots"]');if(kind==='search'){if(!r){r=document.createElement('meta');r.name='robots';document.head.append(r);}r.content='noindex,follow';}else if(r){r.remove();}
 document.title=label+'｜原文・現代語訳';
 const desc=document.querySelector('meta[name="description"]');if(desc){
  if(kind==='month'&&m)desc.content='木戸孝允日記 '+m.label+'の本文（'+m.count+'記事）。原文・現代語訳を対照し、日付を選んで閲覧できます。';
  else if(kind==='supplement')desc.content='木戸孝允日記全3巻の巻頭・例言・日付未確定の補足資料を原文・現代語訳で閲覧できます。';
  else if(kind==='search')desc.content='木戸孝允日記の原文・現代語訳を人名・地名・語句で検索できます。';
  else desc.content='木戸孝允日記全3巻の原文・現代語訳を閲覧できます。';
 }
 // R365: synchronize social metadata with the existing diary SEO state.
 const socialTitle=document.title,socialDescription=desc?.content||'';
 for(const [attr,name,value] of [['property','og:title',socialTitle],['property','og:description',socialDescription],['property','og:url',canonical],['name','twitter:title',socialTitle],['name','twitter:description',socialDescription]]){
  const tag=document.head.querySelector(`meta[${attr}="${name}"]`);if(tag)tag.content=value;
 }
}
function clearSearch(){const r=document.querySelector('.diary-results');if(r)r.hidden=true}
function makeHref(m,day,id){return (hub?'reader.html':'../reader.html')+`?year=${m.year}&month=${m.month}&leap=${m.leap}&day=${day}`+(id?'#'+encodeURIComponent(id):'')}
function drawCalendar(m){calendarEl.replaceChildren();for(let d=1;d<=Math.max(...m.days);d++){if(!m.days.includes(d)){const e=document.createElement('span');e.className='diary-calendar-empty';e.setAttribute('aria-hidden','true');e.textContent=d;calendarEl.append(e);continue}
const b=document.createElement('button');b.type='button';b.textContent=d;b.setAttribute('aria-label',m.label+d+'日');b.setAttribute('aria-pressed',String(chosenDay===d));b.addEventListener('click',()=>choose(m,d));calendarEl.append(b)} }
function choose(m,day){const url=makeHref(m,day);if(!hub){location.href=url;return}chosenDay=day;history.pushState(null,'',url);drawCalendar(m);showMonth(m,day)}
async function showMonth(m,day){if(!hub){showInlineDay(day);return}
if(!main)return;applyDiarySEO(m);setStatus('記事を読み込んでいます…');main.replaceChildren();
try{const markup=await monthMarkup(m.year,m.file);
const doc=new DOMParser().parseFromString(markup,'text/html');const arts=[...doc.querySelectorAll('article.month-article')];
const found=arts.filter(a=>!day||a.dataset.diaryDay===String(day));
const hash=decodeURIComponent(location.hash.slice(1));const filtered=hash&&found.some(a=>a.id===hash)?found.filter(a=>a.id===hash):found;
for(const art of filtered)main.append(document.importNode(art,true));
if(!day&&!hash&&filtered.length)setDiaryStructuredData(m,'month');
setStatus(m.label+(day?day+'日':'')+'　'+filtered.length+'記事');clearSearch();if(hash){const a=document.getElementById(hash);if(a)a.scrollIntoView({block:'start'})}
}catch(err){setStatus('記事を読み込めませんでした。'+err.message+'。');const a=document.createElement('button');a.type='button';a.textContent='再読み込み';a.addEventListener('click',()=>showMonth(m,day));main.append(a)} }
async function showSupplement(){applyDiarySEO(null,'supplement');try{const markup=await monthMarkup(1,'other.html');main.innerHTML=markup;setDiaryStructuredData(null,'supplement');clearSearch();setStatus('巻頭・例言・日付未確定の補足資料');const hash=decodeURIComponent(location.hash.slice(1));if(hash)document.getElementById(hash)?.scrollIntoView({block:'start'});}catch(e){setStatus('補足資料を読み込めませんでした。'+e.message)}}
function showInlineDay(day){const articles=[...document.querySelectorAll('main article.month-article')];for(const a of articles){const match=!day||a.dataset.diaryDay===String(day);a.hidden=!match}setStatus(month.label+(day?day+'日':'')+'　'+articles.filter(a=>!a.hidden).length+'記事')}
function updateMonth(user){month=getMonth();chosenDay=0;drawCalendar(month);if(user){const url=makeHref(month,0).replace('&day=0','');if(!hub){location.href=url;return}history.pushState(null,'',url);showMonth(month,0)}else if(!hub)showInlineDay(0)}
function setupNoteClicks(){document.addEventListener('click',e=>{const b=e.target.closest('.editorial-note__button');if(!b)return;const p=b.nextElementSibling;if(!p)return;const opening=p.hidden;document.querySelectorAll('.editorial-note__panel:not([hidden])').forEach(x=>{x.hidden=true;x.previousElementSibling?.setAttribute('aria-expanded','false')});p.hidden=!opening;b.setAttribute('aria-expanded',String(opening))});document.addEventListener('keydown',e=>{if(e.key==='Escape')document.querySelectorAll('.editorial-note__panel:not([hidden])').forEach(x=>{x.hidden=true;x.previousElementSibling?.setAttribute('aria-expanded','false')})})}
async function search(q){if(!hub){location.href='../reader.html?q='+encodeURIComponent(q);return}applyDiarySEO(null,'search');const section=document.querySelector('.diary-results');if(!section)return;const items=$(section,'.diary-result-items'),summary=$(section,'.diary-result-summary'),more=$(section,'.diary-more-results');
section.hidden=false;items.replaceChildren();more.hidden=true;setStatus('検索しています…');if(main)main.replaceChildren();
try{if(!fullIndex){const res=await fetch(indexURL);if(!res.ok)throw Error('HTTP '+res.status);fullIndex=await res.json()}
const words=n(q).split(' ').filter(Boolean);resultSet=fullIndex.filter(row=>{const text=n(row[6]+' '+row[7]);return words.every(w=>text.includes(w))});resultCount=0;summary.textContent='「'+q+'」の検索結果：'+resultSet.length+'件';loadResults();setStatus('');history.replaceState(null,'',(hub?'reader.html':'../reader.html')+'?q='+encodeURIComponent(q))
}catch(e){summary.textContent='検索データを読み込めませんでした。'+e.message} }
function loadResults(){const section=document.querySelector('.diary-results'),items=$(section,'.diary-result-items'),more=$(section,'.diary-more-results');const end=Math.min(resultCount+50,resultSet.length);for(let i=resultCount;i<end;i++){const a=resultSet[i],m=months.find(x=>x.file===a[0]);if(!m)continue;const item=document.createElement('div');item.className='diary-result-item';const link=document.createElement('a');link.href=makeHref(m,a[4],a[5]);link.textContent=m.label+(a[4]?a[4]+'日':'日付未確定');const p=document.createElement('p');p.textContent=(a[7]||a[6]).slice(0,150)+((a[7]||a[6]||'').length>150?'…':'');item.append(link,p);items.append(item)}resultCount=end;more.hidden=resultCount>=resultSet.length;more.onclick=loadResults}
function navigateHash(){let id='';const hash=decodeURIComponent(location.hash.slice(1));if(hash.startsWith('u='))id=hash.slice(2);else if(hash)id=hash;
if(id){const a=document.querySelector('#'+(window.CSS?.escape?CSS.escape(id):id));if(!a){for(const m of months){const row=fullIndex?.find(r=>r[5]===id);if(row){location.replace(makeHref(months.find(x=>x.file===row[0]),row[4],id));return}}} }
}
async function init(){setupNoteClicks();try{const res=await fetch(calURL);if(!res.ok)throw Error('HTTP '+res.status);months=await res.json();populateYear();
const cy=Number(params.get('year')||document.body.dataset.diaryYear||months[0].year);yearEl.value=String(cy);if(yearEl.selectedIndex<0)yearEl.value=String(months[0].year);
const cm=Number(params.get('month')||document.body.dataset.diaryMonth||months[0].month),cl=Number(params.get('leap')||document.body.dataset.diaryLeap||0);
populateMonth([cy,cm,cl].join(':'));month=getMonth()||months[0];if(!month){setStatus('収録データがありません');return}
yearEl.onchange=()=>{populateMonth();updateMonth(true)};monthEl.onchange=()=>updateMonth(true);
$(root,'.diary-show-month').onclick=()=>{chosenDay=0;drawCalendar(month);if(hub){history.pushState(null,'',makeHref(month,0).replace('&day=0',''));showMonth(month,0)}else showInlineDay(0)};
$(root,'.diary-search-form').onsubmit=e=>{e.preventDefault();const q=$(root,'.diary-search-form input').value.trim();if(q)search(q)};
if(hub&&params.get('supplement')==='1'){drawCalendar(month);await showSupplement();return;}
const q=params.get('q');if(q){$(root,'.diary-search-form input').value=q;drawCalendar(month);await search(q);return}
const hash=decodeURIComponent(location.hash.slice(1));
if(hub&&hash.startsWith('u=')){const id=hash.slice(2);if(!fullIndex){const response=await fetch(indexURL);fullIndex=await response.json()};const r=fullIndex.find(x=>x[5]===id);if(r){const found=months.find(m=>m.file===r[0]);if(found){yearEl.value=String(found.year);populateMonth(key(found));month=found;chosenDay=r[4];history.replaceState(null,'',makeHref(found,r[4],id));}}
else{const redirects={"V1-T001-001":"reader.html?supplement=1#V1-T001-001","V1-T001-002":"reader.html?supplement=1#V1-T001-002","V1-T001-003":"reader.html?supplement=1#V1-T001-003","V1-T001-004":"reader.html?supplement=1#V1-T001-004","V1-T001-005":"reader.html?supplement=1#V1-T001-005","V1-T001-006":"reader.html?supplement=1#V1-T001-006","V1-T002-001":"reader.html?supplement=1#V1-T002-001","V1-T002-008":"reader.html?year=1&month=4&leap=0&day=6#V1-T002-007","V1-T005-002":"reader.html?year=1&month=4&leap=1&day=11#V1-T005-001","V1-T005-003":"reader.html?year=1&month=4&leap=1&day=11#V1-T005-001","V1-T008-014":"reader.html?year=1&month=6&leap=0&day=8#V1-T008-012","V1-T008-017":"reader.html?year=1&month=6&leap=0&day=10#V1-T008-015","V1-T033-011":"reader.html?year=2&month=8&leap=0&day=9#V1-T033-010","V1-T089-008":"reader.html?supplement=1#V1-T089-008","v2-trial-000001":"reader.html?supplement=1#v2-trial-000001","v2-trial-4-0004":"reader.html?year=4&month=4&leap=0&day=25#v2-trial-4-0003","v2-trial-4-0009":"reader.html?year=4&month=4&leap=0&day=29#v2-trial-4-0008","v2-trial-51-0011":"reader.html?supplement=1#v2-trial-51-0011","V3-DRAFT03-R01-0001":"reader.html?supplement=1#V3-DRAFT03-R01-0001","V3-DRAFT03-R01-0002":"reader.html?supplement=1#V3-DRAFT03-R01-0002","V3-DRAFT03-R01-0009":"reader.html?year=7&month=3&leap=0&day=6#V3-DRAFT03-R01-0008","V3-DRAFT03-R01-0012":"reader.html?year=7&month=3&leap=0&day=8#V3-DRAFT03-R01-0011","V3-DRAFT03-R01-0016":"reader.html?year=7&month=3&leap=0&day=11#V3-DRAFT03-R01-0015","V3-DRAFT03-R01-0018":"reader.html?year=7&month=3&leap=0&day=12#V3-DRAFT03-R01-0017","V3-DRAFT03-R01-0022":"reader.html?year=7&month=3&leap=0&day=14#V3-DRAFT03-R01-0021","V3-DRAFT03-R01-0066":"reader.html?year=7&month=4&leap=0&day=25#V3-DRAFT03-R01-0065","V3-DRAFT03-R01-0082":"reader.html?year=7&month=5&leap=0&day=13#V3-DRAFT03-R01-0081","V3-DRAFT03-R01-0110":"reader.html?year=7&month=6&leap=0&day=7#V3-DRAFT03-R01-0109","V3-DRAFT03-R01-0129":"reader.html?year=7&month=6&leap=0&day=22#V3-DRAFT03-R01-0128","V3-DRAFT03-R01-0132":"reader.html?year=7&month=6&leap=0&day=24#V3-DRAFT03-R01-0131","V3-DRAFT03-R01-0147":"reader.html?year=7&month=7&leap=0&day=13#V3-DRAFT03-R01-0146-day-13","V3-DRAFT03-R01-0168":"reader.html?year=7&month=8&leap=0&day=20#V3-DRAFT03-R01-0167","V3-DRAFT03-R01-0199":"reader.html?year=7&month=9&leap=0&day=30#V3-DRAFT03-R01-0198","V3-DRAFT03-R01-0211":"reader.html?year=7&month=10&leap=0&day=10#V3-DRAFT03-R01-0209","V3-DRAFT03-R01-0212":"reader.html?year=7&month=10&leap=0&day=10#V3-DRAFT03-R01-0209","V3-DRAFT03-R01-0223":"reader.html?year=7&month=10&leap=0&day=22#V3-DRAFT03-R01-0222","V3-DRAFT03-R01-0233":"reader.html?year=7&month=11&leap=0&day=2#V3-DRAFT03-R01-0232","V3-DRAFT03-R01-0238":"reader.html?year=7&month=11&leap=0&day=7#V3-DRAFT03-R01-0237","V3-DRAFT03-R01-0246":"reader.html?year=7&month=11&leap=0&day=18#V3-DRAFT03-R01-0245","V3-DRAFT03-R01-0255":"reader.html?year=7&month=11&leap=0&day=29#V3-DRAFT03-R01-0254","V3-DRAFT03-R01-0256":"reader.html?year=7&month=11&leap=0&day=29#V3-DRAFT03-R01-0254","V3-DRAFT03-R01-0267":"reader.html?year=7&month=12&leap=0&day=13#V3-DRAFT03-R01-0266","V3-DRAFT03-R01-0286":"reader.html?year=8&month=1&leap=0&day=5#V3-DRAFT03-R01-0285-day-5","V3-DRAFT03-R01-0303":"reader.html?year=8&month=2&leap=0&day=5#V3-DRAFT03-R01-0302","V3-DRAFT03-R01-0383":"reader.html?year=8&month=8&leap=0&day=20#V3-DRAFT03-R01-0382","V3-DRAFT03-R01-0386":"reader.html?year=8&month=8&leap=0&day=22#V3-DRAFT03-R01-0385","V3-DRAFT03-R01-0393":"reader.html?year=8&month=9&leap=0&day=5#V3-DRAFT03-R01-0392-day-5","V3-DRAFT03-R01-0428":"reader.html?year=8&month=12&leap=0&day=7#V3-DRAFT03-R01-0427","V3-DRAFT03-R01-0460":"reader.html?year=9&month=3&leap=0&day=22#V3-DRAFT03-R01-0459-day-22","V3-DRAFT03-R01-0476":"reader.html?year=9&month=4&leap=0&day=26#V3-DRAFT03-R01-0475","V3-DRAFT03-R01-0477":"reader.html?year=9&month=4&leap=0&day=26#V3-DRAFT03-R01-0475","V3-DRAFT03-R01-0634":"reader.html?supplement=1#V3-DRAFT03-R01-0634","V1-T008-016":"reader.html?year=1&month=6&leap=0&day=9#V1-T008-013","V1-T013-013":"reader.html?year=1&month=9&leap=0&day=4#V1-T013-012","v2-trial-4-0012":"reader.html?year=4&month=5&leap=0&day=1#v2-trial-4-0011","v2-trial-38-0005":"reader.html?year=6&month=5&leap=0&day=13#v2-trial-38-0001","V3-DRAFT03-R01-0020":"reader.html?year=7&month=3&leap=0&day=13#V3-DRAFT03-R01-0019","V3-DRAFT03-R01-0029":"reader.html?year=7&month=3&leap=0&day=20#V3-DRAFT03-R01-0028","V3-DRAFT03-R01-0084":"reader.html?year=7&month=5&leap=0&day=14#V3-DRAFT03-R01-0083","V3-DRAFT03-R01-0090":"reader.html?year=7&month=5&leap=0&day=19#V3-DRAFT03-R01-0089","V3-DRAFT03-R01-0102":"reader.html?year=7&month=5&leap=0&day=30#V3-DRAFT03-R01-0101","V3-DRAFT03-R01-0112":"reader.html?year=7&month=6&leap=0&day=8#V3-DRAFT03-R01-0111","V3-DRAFT03-R01-0115":"reader.html?year=7&month=6&leap=0&day=10#V3-DRAFT03-R01-0114","V3-DRAFT03-R01-0164":"reader.html?year=7&month=8&leap=0&day=12#V3-DRAFT03-R01-0163-day-12","V3-DRAFT03-R01-0181":"reader.html?year=7&month=9&leap=0&day=3#V3-DRAFT03-R01-0180","V3-DRAFT03-R01-0182":"reader.html?year=7&month=9&leap=0&day=3#V3-DRAFT03-R01-0180","V3-DRAFT03-R01-0210":"reader.html?year=7&month=10&leap=0&day=10#V3-DRAFT03-R01-0209","V3-DRAFT03-R01-0213":"reader.html?year=7&month=10&leap=0&day=10#V3-DRAFT03-R01-0209","V3-DRAFT03-R01-0272":"reader.html?year=7&month=12&leap=0&day=18#V3-DRAFT03-R01-0271-day-18","V3-DRAFT03-R01-0599":"reader.html?year=10&month=3&leap=0&day=4#V3-DRAFT03-R01-0598","V3-DRAFT03-R01-0629":"reader.html?year=10&month=4&leap=0&day=29#V3-DRAFT03-R01-0628","v2-trial-3-0001":"reader.html?year=4&month=4&leap=0&day=3#v2-trial-2-0022","v2-trial-38-0002":"reader.html?year=6&month=5&leap=0&day=13#v2-trial-38-0001","v2-trial-38-0003":"reader.html?year=6&month=5&leap=0&day=13#v2-trial-38-0001","V3-DRAFT03-R01-0173":"reader.html?year=7&month=8&leap=0&day=25#V3-DRAFT03-R01-0172","V3-DRAFT03-R01-0503":"reader.html?year=9&month=6&leap=0&day=26#V3-DRAFT03-R01-0502-day-26","V3-DRAFT03-R01-0573":"reader.html?year=10&month=1&leap=0&day=9#V3-DRAFT03-R01-0572","V3-DRAFT03-R01-0625":"reader.html?year=10&month=4&leap=0&day=24#V3-DRAFT03-R01-0624-day-24","V3-DRAFT03-R01-0532":"reader.html?year=9&month=9&leap=0&day=8#V3-DRAFT03-R01-0531-day-8","V3-DRAFT03-R01-0586":"reader.html?year=10&month=2&leap=0&day=9#V3-DRAFT03-R01-0585","v2-trial-38-0004":"reader.html?year=6&month=5&leap=0&day=13#v2-trial-38-0001","V1-T022-014":"reader.html?supplement=1#V1-T022-014","V1-T026-001":"reader.html?supplement=1#V1-T026-001","V1-T082-013":"reader.html?supplement=1#V1-T082-013","v2-trial-4-0001":"reader.html?supplement=1#v2-trial-4-0001","v2-trial-4-0020":"reader.html?supplement=1#v2-trial-4-0020","v2-trial-48-0005":"reader.html?supplement=1#v2-trial-48-0005","v2-trial-51-0006":"reader.html?supplement=1#v2-trial-51-0006","v2-trial-51-0007":"reader.html?supplement=1#v2-trial-51-0007","v2-trial-51-0008":"reader.html?supplement=1#v2-trial-51-0008","v2-trial-51-0009":"reader.html?supplement=1#v2-trial-51-0009","v2-trial-51-0010":"reader.html?supplement=1#v2-trial-51-0010","V3-DRAFT03-R01-0120":"reader.html?supplement=1#V3-DRAFT03-R01-0120","V3-DRAFT03-R01-0282":"reader.html?supplement=1#V3-DRAFT03-R01-0282"};location.replace(Object.prototype.hasOwnProperty.call(redirects,id)?redirects[id]:'reader-legacy.html'+location.hash);return}}
if(hub&&hash.startsWith('p=')){location.replace('reader-legacy.html'+location.hash);return}
drawCalendar(month);if(hub)await showMonth(month,chosenDay);else showInlineDay(chosenDay);
}catch(err){setStatus('日記カレンダーの読み込みに失敗しました。'+err.message)}}
init();
})();
