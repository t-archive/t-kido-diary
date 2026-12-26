'use strict';
(async () => {
const $ = id => document.getElementById(id);
const annotationText = text => String(text).replace(/マヽ／ママ|ママ／マヽ|マヽ/g,'ママ');
const el = (tag, cls, tx) => { const n = document.createElement(tag); if (cls) n.className = cls; if (tx !== undefined) n.textContent = tag === 'pre' ? tx : annotationText(tx); return n; };
if (typeof KIDO === 'undefined' || typeof KidoSearch === 'undefined') { $('status').textContent = '読み込めませんでした。時間をおいて再読み込みしてください。'; $('reader').setAttribute('aria-busy','false'); return; }
const volumeNames = {1:'第1巻',2:'第2巻',3:'第3巻'}, pageSize = 50;
let catalog, units, pages, byId, pageById, selected = null, volume = 1, kind = 'unit';
let generation = 0, searchGeneration = 0, list = [], listOffset = 0, searching = false, query = '', pendingChoice = null, controlsKey = '';
const rowsCache = new Map();
const norm = KidoSearch.norm;
function setStatus(t, error = false) { $('status').textContent = t; $('status').classList.toggle('error', error); }
function storageWarning() { $('storage-notice').hidden = false; }
function remember(k, v) { try { localStorage.setItem('kido-v01-' + k, JSON.stringify(v)); } catch { storageWarning(); } }
function recall(k) { try { const raw = localStorage.getItem('kido-v01-' + k); if (!raw) return null; try { return JSON.parse(raw); } catch { storageWarning(); return null; } } catch { storageWarning(); return null; } }
// Reading presentation only; stored translations and source references are untouched.
// Match the second volume's reading convention without changing stored text.
function headnotePresentation(value) {
  let text = String(value).replace(/〔(?:傍注|原注|割注)：[（(]?[鼇鰲]頭[）)]?〕/g,'〔原注：鼇頭〕');
  // The outer delimiters mark the original headnote; retain nested annotations.
  let from=0;
  while (true) {
    const start=text.indexOf('〔原頭注訳：',from);if(start<0)break;
    let depth=1,end=start+'〔原頭注訳：'.length;
    for(;end<text.length;end++){if(text[end]==='〔')depth++;else if(text[end]==='〕'&&--depth===0)break;}
    if(end===text.length)break;
    const content=text.slice(start+'〔原頭注訳：'.length,end);
    const replacement='\n〔原注：鼇頭〕'+content;
    text=text.slice(0,start)+replacement+text.slice(end+1);from=start+replacement.length;
  }
  return text.replace(/(?:欄外)?頭注(?:には|では|に)[、]?/g,'\n〔原注：鼇頭〕').replace(/([^\n])〔原注：鼇頭〕/g,'$1\n〔原注：鼇頭〕');
}
// R398: reader-facing annotations only; original data and offsets are unchanged.
const legacyInlineNotes = new Map([["〔訳者説明：冒頭の「市か努夜も」は未読で、歌全体の訳は未確定。後半は「草葉を渡る風の色が見え、霧より先に散る蛍よ」という趣旨と仮読する。「霧」の採字もHOLDを継続する。〕",["","冒頭の「市か努夜も」は未読で、歌全体の訳は未確定。後半は「草葉を渡る風の色が見え、霧より先に散る蛍よ」という趣旨と仮読する。「霧」の採字も未確定とする。"]],["〔大山嚴に付く原割注訳：西鄕〔原空白〕が来会。米国から十二月二十六日に帰朝し、米国の近況や井上馨の消息などを聞いた。帰朝主体・聴取経路の分節はHOLD。〕",["〔大山嚴に付く原割注訳：西鄕〔原空白〕が来会。米国から十二月二十六日に帰朝し、米国の近況や井上馨の消息などを聞いた。〕","帰朝主体・聴取経路の分節は未確定。"]],["〔大山嚴に付く原割注訳：西鄕〔原空白〕が来会。米国から十二月二十六日に帰国し、米国の近況や井上馨の消息などを聞いた。帰朝主体・聴取経路の分節はHOLD。〕",["〔大山嚴に付く原割注訳：西鄕〔原空白〕が来会。米国から十二月二十六日に帰国し、米国の近況や井上馨の消息などを聞いた。〕","帰朝主体・聴取経路の分節は未確定。"]],["〔原割注訳・続き：以前から、騎乗や少しの歩行を勧めてもなかなか採られず、御健康が心配で安んじられない。原字「恐按不堪安」の読解はHOLD。〕",["〔原割注訳・続き：以前から、騎乗や少しの歩行を勧めてもなかなか採られず、御健康が心配で安んじられない。〕","原字「恐按不堪安」の読解は未確定。"]],["〔候補注：原文には報知とそれに対応する返答の連鎖がある。報知・返答の主体・受信者、「兄」の基準、具体的な送り先の特定は留保する。〕",["","原文には報知とそれに対応する返答の連鎖がある。報知・返答の主体・受信者、「兄」の基準、具体的な送り先の特定は留保する。"]],["〔候補注：鷄血の約一寸四方という寸法と印文列を保持する。黃蠟小材の「古印」は原割注。四顆それぞれの材・印文の対応はHOLD。〕",["","鷄血の約一寸四方という寸法と印文列を保持する。黃蠟小材の「古印」は原割注。四顆それぞれの材・印文の対応は未確定。"]],["〔訳者説明：三條大臣とともに陛下へ願った読みと、三條大臣と陛下を願い先とする読みのいずれにも確定しない。〕",["","三條大臣とともに陛下へ願った読みと、三條大臣と陛下を願い先とする読みのいずれにも確定しない。"]],["〔訳者説明：十三人との原記を保持する。各「一家內」の範囲、構成員・人数の内訳、「已」の読解は未確定。〕",["","十三人との原記を保持する。各「一家內」の範囲、構成員・人数の内訳、「已」の読解は未確定。"]],["（原句「宮內卿其外〔割注：同人より〕承知せり」。聴取主体は既承認の筆者という仮読、情報経路はHOLD）",["","原句「宮內卿其外〔割注：同人より〕承知せり」。聴取主体は既承認の筆者という仮読、情報経路は未確定。"]],["〔候補注：伊藤と読む案はあるが、「同人」「同氏」の指示先と両者の同一性は未確定。HOLD継続。〕",["","伊藤と読む案はあるが、「同人」「同氏」の指示先と両者の同一性は未確定。未確定。"]],["〔候補注：「皆」の係る範囲と「一家内」の構成員・人数は未確定。筆者家全員の出席は認定しない。〕",["","「皆」の係る範囲と「一家内」の構成員・人数は未確定。筆者家全員の出席は認定しない。"]],["〔訳者説明：この傍注の構文・主語・肯否、前後の接続と否定範囲は未確定。欠文は補わない。〕",["","この傍注の構文・主語・肯否、前後の接続と否定範囲は未確定。欠文は補わない。"]],["〔訳者説明：「朝鮮への対処は大略私と同じ」とも仮読できるが、構文と肯否を確定しない。〕",["","「朝鮮への対処は大略私と同じ」とも仮読できるが、構文と肯否を確定しない。"]],["〔訳者説明：休憩の主語は原文では省略されており、迎えた皇后だけの動作とは確定しない。〕",["","休憩の主語は原文では省略されており、迎えた皇后だけの動作とは確定しない。"]],["〔訳者説明：原文「與井上別政府上の內事を語る」の「別」の具体的意味・様態は未確定。〕",["","原文「與井上別政府上の內事を語る」の「別」の具体的意味・様態は未確定。"]],["〔訳者説明：「殘慨」の原字と意味は未確定。感慨という感情に一義的に定めない。〕",["","「殘慨」の原字と意味は未確定。感慨という感情に一義的に定めない。"]],["（七人との原記を保持し、「已上」が身分範囲を示すか列挙の合計を示すかは未確定）",["","七人との原記を保持し、「已上」が身分範囲を示すか列挙の合計を示すかは未確定。"]],["〔十五夜よ、今夜の空は曇っても、人の心は――「くもらざらまじ」の解釈未確定〕",["（十五夜よ、今夜の空は曇っても、人の心は――）","「くもらざらまじ」の解釈未確定。"]],["〔候補注：官称の原句は「岩倉右大〔原本空白・原注：マヽ〕」。欠字は未確定。〕",["","官称の原句は「岩倉右大〔原本空白・原注：マヽ〕」。欠字は未確定。"]],["（仮読：万一にも我意によって一身の功名を望み、全局の利害を公正に見ないなら）",["（万一にも我意によって一身の功名を望み、全局の利害を公正に見ないなら）","仮読。"]],["〔候補注：同じ原注への書状記事の帰属・原注の終端は未確定。HOLD継続。〕",["","同じ原注への書状記事の帰属・原注の終端は未確定。未確定。"]],["〔候補注：汽車と読む案はあるが、ここでの「蒸氣」の具体的種類は留保する。〕",["","汽車と読む案はあるが、ここでの「蒸氣」の具体的種類は留保する。"]],["〔訳者説明：面会して慰める意向を記すが、ここでの「彼」の指示先は未確定。〕",["","面会して慰める意向を記すが、ここでの「彼」の指示先は未確定。"]],["〔訳者説明：原文は「二字乘御御〔原注：マヽ〕」。重字と原注を保持する。〕",["","原文は「二字乘御御〔原注：マヽ〕」。重字と原注を保持する。"]],["〔訳者説明：「一見」の主語は省略されており、主語の確定は留保する。〕",["","「一見」の主語は省略されており、主語の確定は留保する。"]],["〔訳者説明：「槇村國貞」の人名の切れ目と國貞の人物実体は留保する。〕",["","「槇村國貞」の人名の切れ目と國貞の人物実体は留保する。"]],["〔訳者説明：「松正二郞」の人名の切れ目と「皆」の範囲は未確定。〕",["","「松正二郞」の人名の切れ目と「皆」の範囲は未確定。"]],["（原文「數字」。時間量を示す表現と読めるが、その長さは未確定）",["","原文「數字」。時間量を示す表現と読めるが、その長さは未確定。"]],["（仮読：実に厭わしく、たいへん屈辱でもあった。構文はHOLD）",["実に厭わしく、たいへん屈辱でもあった。","構文は未確定。"]],["〔訳者説明：語の区切り、中止の対象、蒸氣船との関係は未確定。〕",["","語の区切り、中止の対象、蒸氣船との関係は未確定。"]],["（原句「不〔傍注：マヽ〕杞憂」に関わる否定の解釈はHOLD）",["","原句「不〔傍注：マヽ〕杞憂」に関わる否定の解釈は未確定。"]],["〔國貞は人名で帰国の主体。前半の分節・議論の主体は未確定〕",["","國貞は人名で帰国の主体。前半の分節・議論の主体は未確定。"]],["〔訳者説明：先に記す五時という時刻との関係は未確定。〕",["","先に記す五時という時刻との関係は未確定。"]],["〔訳者説明：「姪」の続柄・性別・親族範囲は未確定。〕",["","「姪」の続柄・性別・親族範囲は未確定。"]],["（仮読：送別も兼ねて招いた。招請の方向はHOLD）",["送別も兼ねて招いた。","招請の方向は未確定。"]],["〔候補注：原字「邪广」の読解・対応物はHOLD。〕",["","原字「邪广」の読解・対応物は未確定。"]],["〔永安和惣は一人。後続の人数・姓名境界は未確定〕",["","永安和惣は一人。後続の人数・姓名境界は未確定。"]],["〔訳者説明：「縣」の前後へのつながりは未確定。〕",["","「縣」の前後へのつながりは未確定。"]],["〔判読未確定：勅の上の小字注・文字と字数不明〕",["","判読未確定：勅の上の小字注・文字と字数不明。"]],["〔判読未確定：力の上の小字注・文字と字数不明〕",["","判読未確定：力の上の小字注・文字と字数不明。"]],["（仮訳：憤慨に堪えない。惶慨の読解はHOLD）",["憤慨に堪えない。","惶慨の読解は未確定。"]],["〔原文の親族表記：姪。性別・親族範囲は未確定〕",["","原文の親族表記：姪。性別・親族範囲は未確定。"]],["〔訳者説明：人名・人数の分節と内訳は未確定。〕",["","人名・人数の分節と内訳は未確定。"]],["〔筆者の自称とみる説を優先・発話主体未確定〕",["","筆者の自称とみる説を優先・発話主体未確定。"]],["〔宍戶は人物。「潮坪」の意味・区切りは留保〕",["","宍戶は人物。「潮坪」の意味・区切りは留保。"]],["〔訳者説明：送り手・受け手の方向は未確定。〕",["","送り手・受け手の方向は未確定。"]],["〔二、三という数の対象は人数・局数未確定〕",["","二、三という数の対象は人数・局数未確定。"]],["〔訳者説明：「姪」の続柄・性別は未確定。〕",["","「姪」の続柄・性別は未確定。"]],["〔語義未確定。別解は校訂注C123参照〕",["","語義未確定。"]],["〔筆者を含むとみる説を優先・照応未確定〕",["","筆者を含むとみる説を優先・照応未確定。"]],["〔判読未確定：空白の傍注「マヽ／ママ」〕",["","判読未確定：空白の傍注「ママ」。"]],["（歸山の場所・予定と既実の関係は未確定）",["","歸山の場所・予定と既実の関係は未確定。"]],["〔訳者説明：ここでの計数単位は未確定。〕",["","ここでの計数単位は未確定。"]],["〔候補注：原語「潮」の読解はHOLD。〕",["","原語「潮」の読解は未確定。"]],["〔この心は――「忽梅花」の解釈未確定〕",["（この心は――）","「忽梅花」の解釈未確定。"]],["〔「なり」は文末。空白の内容は未確定〕",["","「なり」は文末。空白の内容は未確定。"]],["〔判読未確定：其の傍注「マヽ／ママ」〕",["","判読未確定：其の傍注「ママ」。"]],["〔判読未確定：への傍注「マヽ／ママ」〕",["","判読未確定：への傍注「ママ」。"]],["〔判読未確定：同の傍注「マヽ／ママ」〕",["","判読未確定：同の傍注「ママ」。"]],["〔判読未確定：にの傍注「マヽ／ママ」〕",["","判読未確定：にの傍注「ママ」。"]],["〔判読未確定：横の傍注「マヽ／ママ」〕",["","判読未確定：横の傍注「ママ」。"]],["〔判読未確定：官の傍注「マヽ／ママ」〕",["","判読未確定：官の傍注「ママ」。"]],["〔判読未確定：水の傍注「マヽ／ママ」〕",["","判読未確定：水の傍注「ママ」。"]],["〔判読未確定：雲の傍注「マヽ／ママ」〕",["","判読未確定：雲の傍注「ママ」。"]],["〔判読未確定：マの傍注「マヽ／ママ」〕",["","判読未確定：マの傍注「ママ」。"]],["〔原文の数詞を保持。額の解釈は未確定〕",["","原文の数詞を保持。額の解釈は未確定。"]],["（授受の方向・宮城との関係はHOLD）",["","授受の方向・宮城との関係は未確定。"]],["〔「天恩未能死」の係りは解釈未確定〕",["","「天恩未能死」の係りは解釈未確定。"]],["〔「半日之外」以下の接続は未確定。〕",["","「半日之外」以下の接続は未確定。"]],["〔判読未確定：読点左の「レ」状符号〕",["","判読未確定：読点左の「レ」状符号。"]],["（外山の読解・人名の分節はHOLD）",["","外山の読解・人名の分節は未確定。"]],["（この前段の論議・言上の主体は留保）",["","この前段の論議・言上の主体は留保。"]],["（西の解釈と守衛対象の範囲は未確定）",["","西の解釈と守衛対象の範囲は未確定。"]],["〔語義未確定。校訂注C166参照〕",["","語義未確定。"]],["〔大江広元とみられる・同定未確定〕",["","大江広元とみられる・同定未確定。"]],["〔語義未確定。校訂注C207参照〕",["","語義未確定。"]],["〔判読未確定：原注「マヽ／ママ」〕",["","判読未確定：原注「ママ」。"]],["〔高瀨の具体的な指示対象は未確定〕",["","高瀨の具体的な指示対象は未確定。"]],["〔判読未確定：原注見出し「籠籠」〕",["","判読未確定：原注見出し「籠籠」。"]],["（へと書状往復方向の関係は未確定）",["","へと書状往復方向の関係は未確定。"]],["（兩子の分節・人物関係はHOLD）",["","兩子の分節・人物関係は未確定。"]],["（出御の主語・訪問関係はHOLD）",["","出御の主語・訪問関係は未確定。"]],["（返答との対応や伝達の成否は留保）",["","返答との対応や伝達の成否は留保。"]],["〔判読未確定：墨汚れ・字数不明〕",["","判読未確定：墨汚れ・字数不明。"]],["〔解釈未確定：原文「與余三人」〕",["","解釈未確定：原文「與余三人」。"]],["（同行者・場所の分節はHOLD）",["","同行者・場所の分節は未確定。"]],["（平原金の分節・授受先は未確定）",["","平原金の分節・授受先は未確定。"]],["（同行の対象・申立内容は未確定）",["","同行の対象・申立内容は未確定。"]],["（原句「有限美宅」の解釈は暫定）",["","原句「有限美宅」の解釈は暫定。"]],["（餘の分節と数量の関係は未確定）",["","餘の分節と数量の関係は未確定。"]],["〔「少」の係り・意味は未確定〕",["","「少」の係り・意味は未確定。"]],["〔判読未確定：県・々令の組順〕",["","判読未確定：県・々令の組順。"]],["（熱海よりの適用範囲は未確定）",["","熱海よりの適用範囲は未確定。"]],["（構文・不投の読解はHOLD）",["","構文・不投の読解は未確定。"]],["（原句「不其職不其任」の仮訳）",["","原句「不其職不其任」の仮訳。"]],["（分節・書誌的解釈はHOLD）",["","分節・書誌的解釈は未確定。"]],["〔帰還者全員の範囲は未確定〕",["","帰還者全員の範囲は未確定。"]],["〔人名の分節・人数は未確定〕",["","人名の分節・人数は未確定。"]],["〔小女の年齢・身分は未確定〕",["","小女の年齢・身分は未確定。"]],["（値下がり幅の換算は未確定）",["","値下がり幅の換算は未確定。"]],["（予定と既実の関係は未確定）",["","予定と既実の関係は未確定。"]],["（尤明・像の係りはHOLD）",["","尤明・像の係りは未確定。"]],["〔二句の意味は解釈未確定〕",["","二句の意味は解釈未確定。"]],["〔三子の指す範囲は未確定〕",["","三子の指す範囲は未確定。"]],["〔現代時刻への換算未確定〕",["","現代時刻への換算未確定。"]],["〔称呼の関係・意味は保留〕",["","称呼の関係・意味は保留。"]],["（茂木の適用範囲は未確定）",["","茂木の適用範囲は未確定。"]],["〔数値・項目関係は保留〕",["","数値・項目関係は保留。"]],["〔にの傍注は判読未確定〕",["","にの傍注は判読未確定。"]],["〔対手未同定・訓解留保〕",["","対手未同定・訓解留保。"]],["（頭注の適用範囲は留保）",["","頭注の適用範囲は留保。"]],["（好所致の読解は未確定）",["","好所致の読解は未確定。"]],["（年次の読解はHOLD）",["","年次の読解は未確定。"]],["（家政との限定は未確定）",["","家政との限定は未確定。"]],["〔時間表現の解釈未確定〕",["","時間表現の解釈未確定。"]],["〔使役か否かは未確定〕",["","使役か否かは未確定。"]],["〔呼𢜩の語義は未確定〕",["","呼𢜩の語義は未確定。"]],["〔「日」の読みは保留〕",["","「日」の読みは保留。"]],["〔歌の現代語訳は保留〕",["〔訳文未掲載〕",""]],["〔この文の主語は保留〕",["","この文の主語は保留。"]],["（人名の分節は未確定）",["","人名の分節は未確定。"]],["（貸借の対象は未確定）",["","貸借の対象は未確定。"]],["（掲出の主体も未確定）",["","掲出の主体も未確定。"]],["（激出の読解は未確定）",["","激出の読解は未確定。"]],["（分節・時制は未確定）",["","分節・時制は未確定。"]],["（暦日の対応は未確定）",["","暦日の対応は未確定。"]],["〔数量・意味は保留〕",["","数量・意味は保留。"]],["〔人数の関係は保留〕",["","人数の関係は保留。"]],["〔人名・区切り保留〕",["","人名・区切り保留。"]],["（通信手段は未確定）",["","通信手段は未確定。"]],["（時間換算は未確定）",["","時間換算は未確定。"]],["〔解釈未確定：尤〕",["","解釈未確定：尤。"]],["〔語義・表記保留〕",["","語義・表記保留。"]],["〔日付関係は保留〕",["","日付関係は保留。"]],["〔語尾の読解保留〕",["","語尾の読解保留。"]],["〔時刻・構文保留〕",["","時刻・構文保留。"]],["〔比較の読解保留〕",["","比較の読解保留。"]],["〔案内者未確定〕",["","案内者未確定。"]],["〔人数関係保留〕",["","人数関係保留。"]],["〔数量関係保留〕",["","数量関係保留。"]],["〔持参者未確定〕",["","持参者未確定。"]],["〔読みは保留〕",["","読みは保留。"]],["〔年代は保留〕",["","年代は保留。"]],["（解釈未確定）",["","解釈未確定。"]],["（話者の仮読）",["","話者の仮読。"]],["〔読解保留〕",["","読解保留。"]],["〔意味保留〕",["","意味保留。"]],["〔語義保留〕",["","語義保留。"]],["〔読解暫定〕",["","読解暫定。"]]]);
const legacyContinuations = s => String(s??'').replace(/(?:次|前)(?:の)?(?:コマ|単位|頁|ページ|列|段)(?:の|へ|に|から|を|と)?(?:続き|続く|続|再開|接続|継続|共有)/g,m=>m.startsWith('次')?'以下続く':'続き');
function legacyInlineParts(text){
 text=String(text??'');const parts=[];let pos=0;
 while(pos<text.length){
  let index=text.length,selected=null;
  for(const [key,value] of legacyInlineNotes){
   const at=text.indexOf(key,pos);
   if(at>=0&&at<index){index=at;selected=[key,value];}
  }
  if(index>pos)parts.push({text:legacyContinuations(text.slice(pos,index))});
  if(!selected)break;
  const [key,[visible,note]]=selected;
  if(visible)parts.push({text:visible});
  if(note)parts.push({note});
  pos=index+key.length;
 }
 return parts;
}
function legacySearchText(text){return legacyInlineParts(text).map(x=>x.text||'').join('');}

function readingText(text) { return {text:legacySearchText(headnotePresentation(text)),notes:[]}; }
function briefLegacyNote(s,position=false){
 s=String(s||'').trim().replace(/^〔|〕$/g,'').replace(/^(?:訳者説明|候補注|校訂注|訳注)[：:]\s*/,'').replace(/HOLD(?:を)?継続[。]?/g,'').replace(/HOLD/g,'未確定').replace(/(?:別解は)?校訂注\s*[A-Z]\d+参照[。]?/g,'').replace(/\b(?:BV\d+[-\w]*|R\d{2,}|V\d{2,})\b/g,'').trim();
 if (/位置参照|訳出保留|訳出せず|訳出しない/.test(s)) return position?'訳文未掲載':'';
 if (/OCR|line_index|一次校正|二次校正|照合済|構造記録|作業記録|次コマ|前コマ|重複認識|重複削除|原文表記を維持/.test(s))return '';
 if(!position&&!/未確定|留保|保留|疑義|疑問|仮訳|仮読|別解|別読|矛盾|相違|欠字|欠文|欠損|誤読|可能性|不明/.test(s))return '';
 if(!position&&!/「|『|／|\d|日付|人名|地名|主体|主語|続柄|人数|数量|欠字|欠損|欠文|意味|別解|別読/.test(s))return '';
 return s.split(/(?<=。)|\n/).filter(Boolean).slice(0,2).join('').trim();
}
function legacyNote(s){
 const w=el('span','kido-common-note'), b=el('button','kido-common-note__button','注'), p=el('span','kido-common-note__panel',s);
 b.type='button';b.setAttribute('aria-expanded','false');b.setAttribute('aria-label','作業者注を表示');p.hidden=true;w.append(b,p);return w;
}
function label(meta) { return meta.label ? readingText(meta.label).text : (meta.id === 'V1-T026-001' || meta.id === 'V1-T082-013' ? '原注独立単位・原注訳あり' : meta.id); }
function focusAt(node) {
  if (!node) return;
  // Keep native controls and explicit tab order intact. Only non-focusable
  // containers need a programmatic focus target outside the Tab sequence.
  if (node.tabIndex < 0 && !node.hasAttribute('tabindex')) node.setAttribute('tabindex', '-1');
  node.focus({preventScroll:true}); node.scrollIntoView({block:'start',behavior:'instant'});
}
function button(text, fn, cls = '') { const b = el('button', cls, text); b.type = 'button'; b.onclick = fn; return b; }
function rowsFor(k = kind, v = volume) { const key = k + v; if (!rowsCache.has(key)) rowsCache.set(key, (k === 'unit' ? units : pages).filter(x => x.volume === v)); return rowsCache.get(key); }
function canonicalHash(id = selected, k = kind) { return '#' + (k === 'unit' ? 'u' : 'p') + '=' + encodeURIComponent(id); }
function restoreURL() { if (selected) try { history.replaceState(null, '', canonicalHash()); } catch { /* URL cannot be restored; status still identifies the displayed record. */ } }

function addNotes(box, title, items) {
  if (!items.length) return;
  box.append(el('h4', '', title));
  for (const text of items) box.append(el('p', 'note-record', text));
}
function disclosure(title, build, open = false, heading = true) {
  const d = el('details'), summary = el('summary'), content = el('div', 'note-content');
  summary.append(el(heading ? 'h3' : 'span', 'disclosure-title', title)); d.append(summary, content);
  let built = false, inFlight = null;
  d.ensureBuilt = () => {
    if (built) return Promise.resolve(true);
    if (inFlight) return inFlight;
    content.replaceChildren();
    inFlight = Promise.resolve().then(() => build(content)).then(() => { built = true; return true; }).catch(e => {
      content.replaceChildren(el('p', 'error', e.message), button('この欄を再読み込み', () => d.ensureBuilt())); return false;
    }).finally(() => { inFlight = null; });
    return inFlight;
  };
  d.openAndFocus = async targetId => {
    d.open = true; const ok = await d.ensureBuilt();
    if (d.isConnected) focusAt(ok && targetId ? $(targetId) || summary : summary);
  };
  d.addEventListener('toggle', () => { if (d.open) d.ensureBuilt(); });
  if (open) { d.open = true; d.ensureBuilt(); }
  return d;
}
function showAbout(targetId = 'about-title') { if (!$('about').open) $('about').showModal(); focusAt($(targetId)); }
function linkPage(ref, text) { const a = el('a', '', text || ref); a.href = '#p=' + encodeURIComponent(ref); a.addEventListener('click', e => { e.preventDefault(); choose(ref,'page',true); }); return a; }
function unitButton(id) { return button(label(byId.get(id) || {id}), () => choose(id,'unit',true)); }
function updateControls() {
  document.querySelectorAll('[data-volume]').forEach(b => { const on = +b.dataset.volume === volume; b.classList.toggle('active', on); b.setAttribute('aria-pressed', String(on)); });
  $('browse-kind').value = kind;
  const rows = rowsFor(), key = kind + volume;
  if (controlsKey !== key) {
    $('toc').replaceChildren(...rows.map((x,i) => { const o = el('option', '', `${i+1}｜${label(x)}`); o.value = x.id; return o; })); controlsKey = key;
  }
  $('toc').value = selected;
  const pos = rows.findIndex(x => x.id === selected);
  $('position').textContent = `${pos+1} / ${rows.length}`;
  $('breadcrumb').textContent = volumeNames[volume] + ' ／ ' + (kind === 'unit' ? '原文・現代語訳' : '原文半頁');
  const turnRows = pendingChoice ? rowsFor(pendingChoice.kind, pendingChoice.volume) : rows;
  const turnIndex = pendingChoice ? turnRows.findIndex(row => row.id === pendingChoice.id) : pos;
  $('previous').disabled = turnIndex <= 0;
  $('next').disabled = turnIndex < 0 || turnIndex >= turnRows.length - 1;
}
function renderList() {
  const box = $('results'); box.replaceChildren();
  for (const r of list.slice(listOffset, listOffset + pageSize)) {
    const b = button('', () => choose(r.id,r.kind,true,true,r.words || []), 'result' + (r.id === selected ? ' active' : ''));
    if (r.id === selected) b.setAttribute('aria-current','true');
    b.append(el('span','result-meta',`${volumeNames[r.volume]} · ${r.kind === 'page' ? '原文半頁' : '記事'}`));
    if (r.searchRecord) {
      const result = KidoSearch.excerpts({...r.searchRecord,text: r.kind === 'unit' ? readingText(r.searchRecord.text).text : legacySearchText(r.searchRecord.text)},volumeNames[r.volume],r.words);
      if (result.fields.length) b.append(el('span','result-fields',result.fields.join(' ／ ')));
      for (const snip of result.snippets) {
        const line = el('span','result-text'); if (snip.before) line.append(el('span','','…'));
        for (const run of snip.runs) line.append(el(run.match ? 'mark' : 'span','',run.text));
        if (snip.after) line.append(el('span','','…')); b.append(line);
      }
      if (!result.snippets.length) b.append(el('span','result-text',label(r)),el('span','result-fields','本文内の一致はありません。ID・参照情報の一致です。'));
      if (result.remainingWords) b.append(el('span','result-fields',`本文にはこのほか${result.remainingWords}語も一致します。`));
    } else b.append(el('span','result-text',label(r)));
    box.append(b);
  }
  $('previous-results').hidden = listOffset === 0;
  $('more-results').hidden = listOffset + pageSize >= list.length;
  $('more-results').textContent = `次の${Math.min(pageSize,Math.max(0,list.length-listOffset-pageSize))}件`;
  $('list-page').textContent = list.length ? `${listOffset+1}–${Math.min(listOffset+pageSize,list.length)} / ${list.length.toLocaleString()}件を表示` : '';
}
function tocList() {
  ++searchGeneration; searching = false; query = ''; $('query').value = ''; $('clear-search').hidden = true;
  $('list-title').textContent = volumeNames[volume] + 'の目次'; list = rowsFor().map(x => ({...x,kind}));
  const i = list.findIndex(x => x.id === selected); listOffset = Math.max(0,Math.floor(i/pageSize)*pageSize);
  $('result-count').textContent = `${list.length.toLocaleString()}${kind === 'unit' ? '記事' : '半頁'} · 既存の収録順`; renderList();
}
function plainTextBody(text, cls = 'body-text', words = [], tag = 'p') {
  text = annotationText(text);
  if(window.kidoOriginalAnnotationDisplay)text=window.kidoOriginalAnnotationDisplay(text);
  const p = el(tag,cls);
  if (!words.length) { p.textContent = text; return p; }
  const hits = KidoSearch.ranges(text,words), merged = [];
  for (const h of hits) { const last = merged[merged.length-1]; if (last && h.start <= last.end) last.end = Math.max(last.end,h.end); else merged.push({...h}); }
  let pos = 0;
  for (const h of merged) { if (pos < h.start) p.append(el('span','',text.slice(pos,h.start))); p.append(el('mark','search-hit',text.slice(h.start,h.end))); pos = h.end; }
  if (pos < text.length) p.append(el('span','',text.slice(pos)));
  return p;
}
function textBody(text, cls='body-text', words=[], tag='p') {
 const parts=legacyInlineParts(text);
 if(!parts.some(x=>x.note))return plainTextBody(parts.map(x=>x.text||'').join(''),cls,words,tag);
 const root=el(tag,cls);
 for(const p of parts){
  if(p.text)root.append(plainTextBody(p.text,'',words,'span'));
  if(p.note)root.append(legacyNote(p.note));
 }
 return root;
}
function modernText(text, cls, words, notes) {
 const parts=legacyInlineParts(text);
 if(!parts.some(x=>x.note))return modernTextPlain(parts.map(x=>x.text||'').join(''),cls,words,notes);
 const root=el('span',cls);
 for(const p of parts) {
  if(p.text)root.append(modernTextPlain(p.text,'',words,notes));
  if(p.note)root.append(legacyNote(p.note));
 }
 return root;
}
function modernTextPlain(text, cls, words, notes) {
  if (!notes) return textBody(text, cls, words);
  const body = el('span',cls), terms = Object.keys(notes).sort((a,b) => b.length-a.length);
  let pos = 0;
  while (pos < text.length) {
    let chosen, start = text.length;
    for (const term of terms) {
      const match = text.indexOf(term,pos);
      if (match >= 0 && match < start) { chosen = term; start = match; }
    }
    if (start > pos) body.append(textBody(text.slice(pos,start),'',words,'span'));
    if (!chosen) break;
    body.append(textBody(chosen,'',words,'span'));
    const note=briefLegacyNote(notes[chosen]);if(note)body.append(legacyNote(note));
    pos = start + chosen.length;
  }
  return body;
}
function appendCollation(container, entries) {
 const notes=(entries||[]).map(entry=>briefLegacyNote(entry.text)).filter(Boolean);
 if(notes.length)container.append(legacyNote([...new Set(notes)].slice(0,2).join(' ')));
}
function sourceBlock(s, words) {
  const b = el('section','span-block'), p = el('div','source-location'), meta = pageById.get(s.ref);
  p.append(linkPage(s.ref,`${meta.koma}コマ ${meta.side === 'right' ? '右' : '左'} の原文全文を開く ↗`));
  b.append(p,textBody(s.quote,'body-text',words)); appendCollation(b,s.collation_notes); return b;
}
function checkpointBlock(p, words, inline, nameNotes) {
  const part = el('section', 'cp-reading'); part.id = 'cp-' + p.id; part.tabIndex = -1;
  if (p.title) part.append(el('h4', '', p.title));
  if (p.verse) {
    const verse = el('blockquote', 'body-text cp-verse'); verse.textContent = p.verse;
    part.append(el('div','cp-label','詩歌の原文'), verse, el('div','cp-label','訳'));
  } else if (!inline) {
    const quote = el('details', 'cp-quote'), original = el('p'); original.textContent = p.source;
    quote.append(el('summary','','対応する原文'),original); part.append(quote);
  }
  part.append(modernText(p.text, 'body-text cp-text', words, nameNotes));
  const brief=briefLegacyNote(p.note);if(brief)part.append(legacyNote(brief));
  return part;
}
function buildUnit(u,meta,words,checkpoint) {
  const view = el('div'), head = el('header','article-head'), title = label(meta), reading = {text: headnotePresentation(u.current_context ?? u.translation)};
  head.append(el('div','article-kicker',`${volumeNames[u.volume]}`),el('h2','',Array.from(title).length > 38 ? Array.from(title).slice(0,38).join('')+'…' : title));
  view.append(head);
  const notes = el('section','notes-area');
  const translatorNotes=(u.translator_notes||[]).map(t=>briefLegacyNote(t)).filter(Boolean);
  const holdNotes=(u.hold_issues||[]).filter(t=>typeof t==='string').map(t=>briefLegacyNote(t)).filter(Boolean);
  const noteTexts=[...new Set([...translatorNotes,...holdNotes])];
  if(u.flags?.date_open)noteTexts.unshift('日付未確定');
  if(noteTexts.length)notes.append(legacyNote(noteTexts.slice(0,2).join(' ')));
  const cols = el('div','columns'), left = el('section','pane source-pane'), right = el('section','pane modern-pane');
  const ll = el('h3','pane-label','原 文'); left.append(ll); u.spans.forEach(s => left.append(sourceBlock(s,words)));
  const rl = el('h3','pane-label','現代語訳'); right.append(rl);
  const edition = u.edition;
  if (edition?.sequence) {
    for (const entry of edition.sequence) {
      right.append(typeof entry === 'string'
        ? modernText(entry, 'body-text cp-continuation', words, u.name_notes)
        : checkpointBlock(edition.passages[entry], words, true, u.name_notes));
    }
  } else {
    const translated=el('div','body-text translation-body');
    translated.append(modernText(reading.text,'translation-run',words,u.name_notes));right.append(translated);
    if (!u.translation && !(u.source_notes||[]).some(n=>n.translation)) right.append(el('p','empty-text','〔訳文未掲載〕'));
    const linkedPassage = checkpoint && edition?.passages.find(p => p.id === checkpoint);
    if (linkedPassage) notes.append(checkpointBlock(linkedPassage, words, false, u.name_notes));
  }
  // Original source annotations are not editorial notes. Only append an original
  // annotation if its stored text is absent, and a corresponding translated
  // annotation only if its existing translation is absent from the reading pane.
  const normalizeNote=t=>String(t||'').replace(/\s+/g,'').replace(/マヽ/g,'ママ');
  const contentOnly=t=>normalizeNote(t).replace(/^〔(?:原刊注|原本注|原注|傍注|割注|原割注|原頭注)[：:]/,'').replace(/〕$/,'');
  for(const n of u.source_notes||[]){
   const q=n.source_quote||n.text||'',tr=n.translation||'';
   if(/^(?:〔(?:原注|原刊注|原本注|傍注|割注|原割注|原頭注|原文空白|原本空白|ママ)[：:・]|〔(?:ママ|原文空白|原空白)〕)/.test(q)&&!normalizeNote(left.textContent).includes(contentOnly(q)))
    left.append(el('p','body-text kido-original-annotation',q));
   if(tr.trim()&&!/^(?:ママ|鼇頭|鰲頭|原文空白[、・]?ママ|原文空白)$/.test(tr.trim())&&!normalizeNote(right.textContent).includes(normalizeNote(tr))&&!(u.id==='V1-T080-007'&&q.includes('品川彌二郞ニユーヨルク')))
    right.append(textBody('（'+headnotePresentation(tr)+'）','body-text kido-original-annotation',words));
  }
  const annotationNotes=(edition?.annotation_notes||[]).map(t=>briefLegacyNote(t)).filter(Boolean);
  if(annotationNotes.length)notes.append(legacyNote([...new Set(annotationNotes)].slice(0,2).join(' ')));
  cols.append(left,right); view.append(cols,notes); return view;
}
function buildPage(p,meta,words) {
  const view = el('div'), head = el('header','article-head');
  head.append(el('div','article-kicker',`${volumeNames[p.volume]}`),el('h2','',label(meta)));
  view.append(head);
  if (p.image_reference?.ndl_public_url) { const a=el('a','','NDLデジタルコレクションで原資料を開く ↗'); a.href=p.image_reference.ndl_public_url; a.target='_blank'; a.rel='noopener noreferrer'; head.append(a); }
  const body = el('section','whole-page'); body.append(textBody(p.text,'body-text',words));
  if (p.empty_text) body.append(el('p','empty-text','〔原文未掲載〕'));
  const related = el('div','related'), links = el('div','unit-links'); related.append(el('h3','','この半頁に接続する現代語訳'));
  for (const id of p.translation_ids) links.append(unitButton(id)); related.append(links);
  if (!p.translation_ids.length) related.append(el('p','hint',p.empty_text ? 'この半頁には翻訳対象の本文がありません。' : '〔訳文未掲載〕'));
  appendCollation(body,p.collation_notes); body.append(related); view.append(body);
  if (p.hold_unit_ids.length || p.date_OPEN_unit_ids?.length) {
    view.append(el('p', 'hint', 'この半頁に対応する記事には未確定の箇所があります。'));
  }
  return view;
}
async function choose(id,newKind,scroll = false,write = true,words = [],checkpoint = null) {
  const token = ++generation, meta = (newKind === 'unit' ? byId : pageById).get(id);
  if (!meta) { pendingChoice = null; $('reader').setAttribute('aria-busy','false'); $('load-notice').hidden = true; restoreURL(); setStatus('指定された記事が見つかりません。現在の本文を表示しています。',true); return; }
  pendingChoice = {id,kind:newKind,volume:meta.volume};
  if (selected) updateControls();
  $('reader').setAttribute('aria-busy','true'); $('load-notice').hidden = false;
  $('load-notice').replaceChildren(el('p','',`本文を読み込んでいます。${selected ? '本文・位置欄は直前に開けた資料を表示中です。' : ''}`));
  setStatus('資料を読み込んでいます…');
  try {
    const records = await KIDO.load(meta.chunk); if (token !== generation) return;
    const item = records.find(x => (newKind === 'unit' ? x.id : x.source_ref) === id);
    if (!item) throw Error('資料内に指定されたIDがありません：'+id);
    const view = newKind === 'unit' ? buildUnit(item,meta,words,checkpoint) : buildPage(item,meta,words);
    if (token !== generation) return;
    $('reader').replaceChildren(...Array.from(view.children));
    delete $('reader').dataset.unit; delete $('reader').dataset.page; $('reader').dataset[newKind] = id;
    selected = id; kind = newKind; volume = meta.volume; pendingChoice = null;
    updateControls(); if (!searching) tocList(); else renderList();
    const target = checkpoint && item.edition?.passages.some(p => p.id === checkpoint) ? document.getElementById('cp-' + checkpoint) : null;
    const hash = canonicalHash() + (target ? '&cp=' + checkpoint : '');
    if (location.hash !== hash) {
      try { if (write) history.pushState(null,'',hash); else history.replaceState(null,'',hash); }
      catch { if (write) location.hash = hash; }
    }
    remember('position',{id,kind});
    $('reader').setAttribute('aria-busy','false'); $('load-notice').hidden = true;
    setStatus(`${volumeNames[volume]}の本文を表示しました。`);
    if (target) { if (document.body.dataset.display === 'source') { $('display-mode').value = 'parallel'; document.body.dataset.display = 'parallel'; } focusAt(target); }
    else if (scroll === 'page-turn') $('reader').scrollIntoView({block:'start', behavior:'instant'});
    else if (scroll) focusAt($('reader'));
  } catch (e) {
    if (token !== generation) return;
    pendingChoice = null; $('reader').setAttribute('aria-busy','false'); if (selected) { updateControls(); restoreURL(); }
    const message = '本文を読み込めませんでした。再読み込みしてください。' + (selected ? ' 直前の本文を表示しています。' : '');
    $('load-notice').replaceChildren(el('p','error',message),button('この資料を再読み込み',() => choose(id,newKind,scroll,true,words,checkpoint)));
    $('load-notice').hidden = false; setStatus(message,true);
  }
}
function step(delta) { const current = pendingChoice || {id:selected,kind,volume}; const rows = rowsFor(current.kind,current.volume), i = rows.findIndex(x => x.id === current.id); if (rows[i+delta]) choose(rows[i+delta].id,current.kind,'page-turn'); }
async function search() {
  const token = ++searchGeneration, q = $('query').value.trim(); if (!q) { tocList(); return; }
  query = q; searching = true; listOffset = 0; list = []; renderList();
  $('list-title').textContent = '検索結果'; $('clear-search').hidden = false; $('result-count').textContent = '検索資料を読み込んでいます…';
  const vol = +$('search-volume').value, filter = $('search-kind').value, words = norm(q).split(/\s+/).filter(Boolean);
  try {
    const sources = await Promise.all((vol ? [vol] : [1,2,3]).map(v => KIDO.load('search-v'+v))); if (token !== searchGeneration) return;
    const matched = [];
    for (const x of sources.flat()) {
      if (filter !== 'all' && x.kind !== filter) continue;
      const meta = (x.kind === 'unit' ? byId : pageById).get(x.id);
      if (KidoSearch.matches(x,volumeNames[meta.volume],words)) matched.push({...meta,kind:x.kind,searchRecord:x,words});
    }
    list = matched; const un = matched.filter(x => x.kind === 'unit').length, pn = matched.length-un;
    $('result-count').textContent = `${matched.length.toLocaleString()}件（記事 ${un.toLocaleString()}・原文半頁 ${pn.toLocaleString()}）` + (vol ? ' · '+volumeNames[vol] : ' · 全3巻');
    renderList(); if (!list.length) $('results').append(el('p','hint','一致する本文・ID・参照情報はありません。表記や検索対象を変更してください。'));
    setStatus(`「${q}」の検索が完了しました。検索結果を選ぶと本文へ移動します。`);
  } catch (e) { if (token !== searchGeneration) return; $('result-count').textContent = e.message; $('results').replaceChildren(button('この条件で再検索',search)); setStatus(e.message,true); }
}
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
const toLegacyView={both:'parallel',original:'source',translation:'modern'};
const fromLegacyView={parallel:'both',source:'original',modern:'translation'};
function syncLegacyView(){const v=loadReaderView();if(v)$('display-mode').value=toLegacyView[v];}
function applySettings() {
  const size = Math.max(16,Math.min(28,Number($('font-size').value)||19));
  const line = ['1.8','2.1','2.5'].includes($('line-height').value) ? $('line-height').value : '2.1';
  const theme = $('theme').value === 'dark' ? 'dark' : 'light';
  const display = ['parallel','source','modern'].includes($('display-mode').value) ? $('display-mode').value : 'parallel';
  const width = ['960','1200','1600'].includes($('reading-width').value) ? $('reading-width').value : '1200';
  document.documentElement.style.setProperty('--font-size',size+'px'); document.documentElement.style.setProperty('--leading',line); document.documentElement.style.setProperty('--reader-max',width+'px');
  document.body.dataset.theme = theme; document.body.dataset.display = display; $('font-value').textContent = size+'px';
  remember('settings',{size,line,theme,display,width});
}
function route() {
  const m = location.hash.match(/^#([up])=([^&]+)(?:&cp=(v[123]-[0-9]{3}))?$/); if (!m) return false;
  let id; try { id = decodeURIComponent(m[2]); } catch { ++generation; pendingChoice = null; $('reader').setAttribute('aria-busy','false'); $('load-notice').hidden = true; restoreURL(); setStatus('URLのID形式が不正です。',true); return true; }
  choose(id,m[1] === 'u' ? 'unit' : 'page',false,false,[],m[3]); return true;
}
try {
  catalog = await KIDO.load('catalog'); units = catalog.units; pages = catalog.pages; byId = new Map(units.map(x => [x.id,x])); pageById = new Map(pages.map(x => [x.id,x]));
  const settings = recall('settings'); if (settings) { $('font-size').value = settings.size || 19; $('line-height').value = settings.line || '2.1'; $('theme').value = settings.theme || 'light'; $('display-mode').value = settings.display || 'parallel'; $('reading-width').value = settings.width || '1200'; } syncLegacyView(); applySettings();
  $('date-form').onsubmit = e => { e.preventDefault(); $('query').value=$('date-query').value; $('search-kind').value='all'; search(); };
  $('search-form').onsubmit = e => { e.preventDefault(); search(); };
  $('search-volume').onchange = $('search-kind').onchange = () => { if (searching) search(); };
  $('clear-search').onclick = () => { tocList(); setStatus('検索を解除しました。'); };
  $('query').oninput = () => { if (!$('query').value) tocList(); };
  for (const [id,delta] of [['more-results',pageSize],['previous-results',-pageSize]]) $(id).onclick = () => { listOffset = Math.max(0,Math.min(Math.floor(Math.max(0,list.length-1)/pageSize)*pageSize,listOffset+delta)); renderList(); focusAt($('results')); };
  $('toc').onchange = () => choose($('toc').value,kind,true);
  $('browse-kind').onchange = () => { const k = $('browse-kind').value; tocList(); choose(rowsFor(k)[0].id,k,true); };
  document.querySelectorAll('[data-volume]').forEach(b => b.onclick = () => { const v = +b.dataset.volume; tocList(); choose(rowsFor(kind,v)[0].id,kind,true); });
  $('previous').onclick = () => step(-1);
  $('next').onclick = () => step(1);
  $('settings-btn').onclick = () => { const hide = !$('settings').hidden; $('settings').hidden = hide; $('settings-btn').setAttribute('aria-expanded',String(!hide)); if (!hide) focusAt($('font-size')); };
  for (const id of ['font-size','line-height','theme','reading-width']) $(id).addEventListener('input',applySettings);
  $('display-mode').addEventListener('input',()=>{saveReaderView(fromLegacyView[$('display-mode').value]);applySettings();});
  window.addEventListener('pageshow',()=>{syncLegacyView();applySettings();});
  window.addEventListener('storage',e=>{if(e.key===viewKey){syncLegacyView();applySettings();}});
  $('about-btn').onclick = () => showAbout(); $('close-about').onclick = () => $('about').close();
  for (const id of ['skip-reader','jump-reader','back-reader']) $(id).onclick = e => { e.preventDefault(); focusAt($('reader')); };
  window.addEventListener('hashchange',() => { if (!route()) restoreURL(); });
  if (!route()) { const saved = recall('position'); if (saved && ['unit','page'].includes(saved.kind) && (saved.kind === 'unit' ? byId : pageById).has(saved.id)) choose(saved.id,saved.kind,false,false); else choose('V1-T002-002','unit',false,false); }
} catch (e) { $('reader').setAttribute('aria-busy','false'); setStatus(e.message,true); $('load-notice').hidden = false; $('load-notice').replaceChildren(el('p','error',e.message),el('p','','時間をおいて再読み込みしてください。')); }
})();
