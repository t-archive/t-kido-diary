(()=>{'use strict';
const form=document.getElementById('recipient-form');
const query=document.getElementById('recipient-query');
const volume=document.getElementById('recipient-volume');
const status=document.getElementById('recipient-status');
const list=document.getElementById('recipient-results');
const more=document.getElementById('recipient-more');
const clear=document.getElementById('recipient-clear');
const datalist=document.getElementById('recipient-suggestions');
const grid=document.getElementById('recipient-featured-grid');
const allPanel=document.getElementById('recipient-all');
const allSort=document.getElementById('recipient-all-sort');
const allList=document.getElementById('recipient-all-list');
const allCount=document.getElementById('recipient-all-count');
const PAGE_SIZE=50;
// 既刊の宛名を保持し、閲覧時にだけ同一人物を名寄せする。
// 確証のない姓のみの宛名や、本文・署名欄の人物名は統合対象にしない。
const PEOPLE=[
 {name:'伊藤博文',kana:'いとうひろぶみ',aliases:['伊藤博文','伊藤俊輔','伊藤春畝']},
 {name:'坂本龍馬',kana:'さかもとりょうま',aliases:['坂本龍馬']},
 {name:'高杉晋作',kana:'たかすぎしんさく',aliases:['高杉晋作']},
 {name:'大久保利通',kana:'おおくぼとしみち',aliases:['大久保利通','大久保一蔵','大久保正助']},
 {name:'井上馨',kana:'いのうえかおる',aliases:['井上馨','井上聞多','志道聞多']},
 {name:'岩倉具視',kana:'いわくらともみ',aliases:['岩倉具視']},
 {name:'山県有朋',kana:'やまがたありとも',aliases:['山県有朋','山縣狂介']},
 {name:'三条実美',kana:'さんじょうさねとみ',aliases:['三条実美','条実美','條實美']},
 {name:'久坂玄瑞',kana:'くさかげんずい',aliases:['久坂玄瑞','久坂義助','久坂儀助']},
 {name:'大村益次郎',kana:'おおむらますじろう',aliases:['大村益次郎','村田蔵六']},
 {name:'品川弥二郎',kana:'しながわやじろう',aliases:['品川弥二郎']},
 {name:'杉孫七郎',kana:'すぎまごしちろう',aliases:['杉孫七郎']}
];
const norm=s=>String(s||'').normalize('NFKC').replace(/[　\s]+/g,'').replace(/[髙高]/g,'高').replace(/[邊辺边]/g,'辺').replace(/[瀨瀬]/g,'瀬').replace(/[齋斎]/g,'斎').replace(/[齊斉]/g,'斉').replace(/[德徳]/g,'徳').replace(/[藏蔵]/g,'蔵').replace(/[郞郎]/g,'郎').replace(/實/g,'実').replace(/條/g,'条').replace(/縣/g,'県').replace(/彌/g,'弥').replace(/樓/g,'楼').replace(/衞/g,'衛').toLowerCase();
const aliasKey=name=>norm(name).replace(/宛$/,'');
for(const p of PEOPLE){p.keys=new Set([p.name,...p.aliases].map(aliasKey));}
// 「門脇重綾宛（木戸孝允・伊藤博文連署」は伊藤宛として扱わない。
function addresseePart(s){const text=String(s||'');const i=text.indexOf('宛');return i>=0?text.slice(0,i):text;}
function isPersonRecipient(x,p){const recipient=norm(addresseePart(x.recipient));return [...p.keys].some(k=>recipient.includes(k));}
function resolvePerson(input){const q=aliasKey(input);return PEOPLE.find(p=>p.keys.has(q))||null;}
let items=[],filtered=[],shown=0,activePerson=null,activeRawRecipient=null,allEntries=[];
function syncCards(){grid.querySelectorAll('button').forEach(button=>button.setAttribute('aria-pressed',String(activePerson?.name===button.dataset.person)));}
function render(){
 list.replaceChildren();const frag=document.createDocumentFragment();
 for(const x of filtered.slice(0,shown)){
  const li=document.createElement('li');const a=document.createElement('a');a.href=x.href;a.textContent=x.title;
  const meta=document.createElement('span');meta.className='recipient-meta';meta.textContent=`第${x.v}巻 · ${x.date||'年月不詳'} · ${x.recipient||'宛先表記なし'}`;
  li.append(a,meta);frag.append(li);
 }
 list.append(frag);
 const scope=volume.value==='all'?'全巻':`第${volume.value}巻`;
 const searched=activePerson?`${activePerson.name}：`:query.value.trim()?`${query.value.trim()}：`:'';
 status.textContent=`${scope} · ${searched}${filtered.length.toLocaleString('ja-JP')}通`;
 more.hidden=shown>=filtered.length;
 syncCards();
}
function run(){
 const q=norm(query.value),v=volume.value;
 const person=activePerson || resolvePerson(query.value);
 filtered=items.filter(x=>(v==='all'||String(x.v)===v)&&(activeRawRecipient!==null?x.recipient===activeRawRecipient:person?isPersonRecipient(x,person):!q||norm(addresseePart(x.recipient)).includes(q)));
 shown=Math.min(PAGE_SIZE,filtered.length);render();
}
function pickPerson(p){activePerson=p;activeRawRecipient=null;query.value=p.name;run();}
function renderFeatured(){
 const frag=document.createDocumentFragment();for(const p of PEOPLE){
  const button=document.createElement('button');button.type='button';button.textContent=p.name;button.dataset.person=p.name;button.setAttribute('aria-pressed','false');button.addEventListener('click',()=>pickPerson(p));frag.append(button);
 }grid.replaceChildren(frag);
}
function registerSuggestions(data){
 const names=new Set();const frag=document.createDocumentFragment();
 for(const p of PEOPLE)for(const name of [p.name,...p.aliases])names.add(name);
 for(const value of data.suggestions||[])names.add(String(value).replace(/宛$/,''));
 for(const name of names){const option=document.createElement('option');option.value=name;frag.append(option);}datalist.replaceChildren(frag);
}
function makeAllEntries(data){
 const appearances=new Map();for(const x of items){const key=x.recipient||'宛先表記なし';appearances.set(key,(appearances.get(key)||0)+1);}
 const used=new Set();const entries=[];
 // 名寄せ済みの12人は同一人物として1項目にまとめる。
 for(const p of PEOPLE){
  let count=0;for(const x of items){if(isPersonRecipient(x,p)){count++;used.add(x.recipient||'宛先表記なし');}}
  if(count)entries.push({name:p.name,count,person:p,kana:p.kana});
 }
 // 残りは曖昧な人物同定を避けるため原表記を保持する。
 for(const [name,count] of appearances){if(!used.has(name))entries.push({name,count,person:null,kana:null});}
 return entries;
}
const collator=new Intl.Collator('ja');
function drawAll(){
 const kanaMode=allSort.value==='kana';
 const sorted=allEntries.slice().sort((a,b)=>{
  if(kanaMode){if(!!a.kana!==!!b.kana)return a.kana?-1:1;
   if(a.kana&&b.kana)return collator.compare(a.kana,b.kana);return collator.compare(a.name,b.name);}
  return b.count-a.count||collator.compare(a.name,b.name);
 });
 allCount.textContent=`${allEntries.length.toLocaleString('ja-JP')}項目`;
 const frag=document.createDocumentFragment();let separatorAdded=false;
 for(const entry of sorted){
  if(kanaMode&&!entry.kana&&!separatorAdded){const h=document.createElement('li');h.className='recipient-kana-heading';h.textContent='読み未確認（原表記順）';frag.append(h);separatorAdded=true;}
  const li=document.createElement('li');const button=document.createElement('button');button.type='button';
  const name=document.createElement('span');name.textContent=entry.name;const count=document.createElement('small');count.textContent=`${entry.count}通`;
  button.append(name,count);button.addEventListener('click',()=>{
   if(entry.person)pickPerson(entry.person);
   else{activePerson=null;activeRawRecipient=entry.name;query.value=entry.name;run();}
   document.getElementById('recipient-status').scrollIntoView({behavior:'smooth',block:'start'});
  });li.append(button);frag.append(li);
 }
 allList.replaceChildren(frag);
}
form.addEventListener('submit',e=>{e.preventDefault();run();});
query.addEventListener('input',()=>{activePerson=null;activeRawRecipient=null;run();});
volume.addEventListener('change',run);
more.addEventListener('click',()=>{shown=Math.min(shown+PAGE_SIZE,filtered.length);render();});
clear.addEventListener('click',()=>{query.value='';volume.value='all';activePerson=null;activeRawRecipient=null;run();query.focus();});
allSort.addEventListener('change',drawAll);
allPanel.addEventListener('toggle',()=>{if(allPanel.open&&allEntries.length)drawAll();});
renderFeatured();
fetch('../assets/bunsho-recipient-index.json')
 .then(r=>{if(!r.ok)throw new Error('検索データを読み込めません');return r.json();})
 .then(data=>{items=data.items||[];registerSuggestions(data);allEntries=makeAllEntries(data);run();})
 .catch(()=>{status.textContent='検索データを読み込めませんでした。ページを再読み込みしてください。';});
})();
