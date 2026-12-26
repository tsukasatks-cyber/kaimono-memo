// 買い物メモの品目とチラシの商品名を照らし合わせる処理（画面とは別にしてテストできるようにしている）
(function (root) {
  'use strict';

  // 品目ごとの言い換え。terms：拾う言葉、exclude：含まれていたら拾わない言葉
  var DEFAULT_SYNONYMS = [
    { key: 'キッチンペーパー', terms: ['キッチンペーパー', 'キッチンタオル', 'ペーパータオル', 'クッキングペーパー'], exclude: ['トイレット', 'ティシュー', 'ティッシュ'] },
    { key: 'トイレットペーパー', terms: ['トイレットペーパー', 'トイレットロール', 'トイレットティシュー'], exclude: [] },
    { key: 'ティッシュ', terms: ['ティッシュ', 'ティシュー', 'ネピア', 'エリエール', 'クリネックス', 'スコッティ'], exclude: ['トイレット', 'ウェット', 'キッチン', 'ペーパータオル', 'クッキング'] },
    { key: '食器用洗剤', terms: ['食器用洗剤', '台所用洗剤', 'キュキュット', 'ジョイ', 'チャーミー', 'ママレモン'], exclude: [] },
    { key: '洗濯洗剤', terms: ['洗濯洗剤', '衣料用洗剤', 'アタック', 'アリエール', 'ボールド', 'トップ'], exclude: ['食器', '台所', 'トップバリュ', 'トッピング'] },
    { key: '牛乳', terms: ['牛乳', 'ミルク', '低脂肪乳'], exclude: ['ミルクティー', 'ミルクチョコ', 'コーヒーミルク', '粉ミルク', 'ミルクパン', '豆乳'] },
    { key: '卵', terms: ['卵', 'たまご', '玉子', '鶏卵'], exclude: ['たまご豆腐', '玉子豆腐', 'たまごサンド', '卵焼', '玉子焼', 'たまご焼', 'うずら'] },
    { key: '豆腐', terms: ['豆腐', 'とうふ', '木綿', '絹ごし'], exclude: ['たまご豆腐', '玉子豆腐', '油揚', '厚揚'] },
    { key: '納豆', terms: ['納豆', 'なっとう'], exclude: [] },
    { key: '食パン', terms: ['食パン', 'しょくぱん', '超熟', 'ダブルソフト'], exclude: [] },
    { key: '米', terms: ['精米', 'コシヒカリ', 'あきたこまち', 'ひとめぼれ', 'ゆめぴりか', 'ななつぼし', '無洗米', 'お米'], exclude: ['米粉', '米酢', '米油', '米国', '米菓', 'パックご飯', 'パックごはん'] },
    { key: '鶏肉', terms: ['鶏肉', 'とり肉', '若鶏', '鶏もも', '鶏むね', '鶏ムネ', '鶏モモ', 'ささみ', '手羽'], exclude: [] },
    { key: '豚肉', terms: ['豚肉', '豚バラ', '豚ロース', '豚こま', '豚小間', '豚もも', '豚肩'], exclude: ['合挽', '合いびき', 'あいびき'] },
    { key: '牛肉', terms: ['牛肉', '牛バラ', '牛ロース', '牛こま', '牛小間', '牛もも', '国産牛', '和牛'], exclude: ['牛乳', '合挽', '合いびき'] },
    { key: 'ひき肉', terms: ['ひき肉', '挽肉', '挽き肉', 'ミンチ', '合挽', '合いびき', 'あいびき'], exclude: [] },
    { key: '玉ねぎ', terms: ['玉ねぎ', 'たまねぎ', '玉葱', 'タマネギ'], exclude: [] },
    { key: 'じゃがいも', terms: ['じゃがいも', 'ジャガイモ', '馬鈴薯', 'メークイン', '男爵'], exclude: [] },
    { key: 'にんじん', terms: ['にんじん', '人参'], exclude: [] },
    { key: 'キャベツ', terms: ['キャベツ'], exclude: [] },
    { key: '大根', terms: ['大根', 'だいこん'], exclude: ['大根おろし'] },
    { key: 'トマト', terms: ['トマト'], exclude: ['トマトケチャップ', 'トマトジュース', 'トマト缶'] },
    { key: 'バナナ', terms: ['バナナ'], exclude: [] },
    { key: 'ヨーグルト', terms: ['ヨーグルト'], exclude: [] },
    { key: 'しょうゆ', terms: ['しょうゆ', '醤油', 'しょう油'], exclude: [] },
    { key: 'ゴミ袋', terms: ['ゴミ袋', 'ごみ袋', 'ポリ袋', 'ゴミ用袋'], exclude: [] },
    { key: 'ラップ', terms: ['ラップ', 'サランラップ', 'クレラップ'], exclude: ['ラップサンド'] }
  ];

  // ひらがな・カタカナ、全角・半角、大文字・小文字、空白の違いをそろえる
  function normalize(s) {
    if (!s) return '';
    var t = String(s).normalize('NFKC').toLowerCase();
    t = t.replace(/[\u30a1-\u30f6]/g, function (c) { return String.fromCharCode(c.charCodeAt(0) - 0x60); });
    t = t.replace(/[\s\u3000・･\/／,，、。.．()（）「」【】\[\]]/g, '');
    return t;
  }

  // 品目に合う言い換えの組を探す（品目が key か terms のどれかと同じなら、その組を使う）
  function entriesFor(item, synonyms) {
    var n = normalize(item);
    var found = [];
    for (var i = 0; i < synonyms.length; i++) {
      var e = synonyms[i];
      var names = [e.key].concat(e.terms || []);
      for (var j = 0; j < names.length; j++) {
        if (normalize(names[j]) === n) { found.push(e); break; }
      }
    }
    return found;
  }

  // 品目に対して拾う言葉と除く言葉の一覧
  function termsFor(item, synonyms) {
    var terms = [item];
    var exclude = [];
    var es = entriesFor(item, synonyms || DEFAULT_SYNONYMS);
    es.forEach(function (e) {
      terms = terms.concat([e.key], e.terms || []);
      exclude = exclude.concat(e.exclude || []);
    });
    var uniq = function (a) { var s = {}; return a.map(normalize).filter(function (x) { if (!x || s[x]) return false; s[x] = 1; return true; }); };
    return { terms: uniq(terms), exclude: uniq(exclude) };
  }

  function matches(item, productName, synonyms) {
    var p = normalize(productName);
    if (!p) return false;
    var t = termsFor(item, synonyms);
    for (var i = 0; i < t.exclude.length; i++) if (p.indexOf(t.exclude[i]) >= 0) return false;
    for (var j = 0; j < t.terms.length; j++) if (p.indexOf(t.terms[j]) >= 0) return true;
    return false;
  }

  // 利用者が足した言い換え（{品目: ['言葉', ...]}）を既定の一覧に合わせる
  function mergeSynonyms(userMap) {
    var list = DEFAULT_SYNONYMS.map(function (e) { return { key: e.key, terms: e.terms.slice(), exclude: e.exclude.slice() }; });
    Object.keys(userMap || {}).forEach(function (k) {
      var hit = null;
      for (var i = 0; i < list.length; i++) if (normalize(list[i].key) === normalize(k)) hit = list[i];
      if (!hit) { hit = { key: k, terms: [], exclude: [] }; list.push(hit); }
      hit.terms = hit.terms.concat(userMap[k] || []);
    });
    return list;
  }

  // 一般名（tags）がついた商品は、一般名で照らし合わせる（「卵」で「魚卵」や「新鮮卵のプリン」を拾わないため）
  function matchesItem(item, it, synonyms) {
    if (!it.tags || !it.tags.length) return matches(item, it.name, synonyms);
    var syn = synonyms || DEFAULT_SYNONYMS, n = normalize(item), terms = termsFor(item, syn).terms;
    if (it.tags.some(function (t) { return terms.indexOf(normalize(t)) >= 0; })) return true;
    return n.length >= 2 && !entriesFor(item, syn).length && normalize(it.name).split(n + '不使用').join('').indexOf(n) >= 0;
  }

  function ymd(d) { return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }

  // 特売データから品目に合う商品を、安い順に返す。期限（until）を過ぎた商品は出さない
  function findDeals(item, sales, synonyms, today) {
    var out = [], now = today || ymd(new Date());
    ((sales && sales.stores) || []).forEach(function (st) {
      (st.items || []).forEach(function (it) {
        if (it.until && it.until < now) return;
        if (matchesItem(item, it, synonyms)) out.push({ store: st.name, url: st.url, name: it.name, price: it.price, priceText: it.priceText, note: it.note, from: it.from, until: it.until, later: !!(it.from && it.from > now) });
      });
    });
    out.sort(function (a, b) { return (a.price == null ? 1e12 : a.price) - (b.price == null ? 1e12 : b.price); });
    return out;
  }

  var api = { DEFAULT_SYNONYMS: DEFAULT_SYNONYMS, normalize: normalize, termsFor: termsFor, matches: matches, mergeSynonyms: mergeSynonyms, findDeals: findDeals };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Matcher = api;
})(this);
