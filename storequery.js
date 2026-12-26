// お店探し（OpenStreetMapの公開データ）の問い合わせ文を組み立てる処理。画面とは別にしてテストできるようにしている
(function (root) {
  'use strict';

  var PREFS = ['北海道', '青森県', '岩手県', '宮城県', '秋田県', '山形県', '福島県', '茨城県', '栃木県', '群馬県', '埼玉県', '千葉県', '東京都', '神奈川県',
    '新潟県', '富山県', '石川県', '福井県', '山梨県', '長野県', '岐阜県', '静岡県', '愛知県', '三重県', '滋賀県', '京都府', '大阪府', '兵庫県', '奈良県', '和歌山県',
    '鳥取県', '島根県', '岡山県', '広島県', '山口県', '徳島県', '香川県', '愛媛県', '高知県', '福岡県', '佐賀県', '長崎県', '熊本県', '大分県', '宮崎県', '鹿児島県', '沖縄県'];

  // お店の種類。shops は地図データでの分類名
  var CATEGORIES = [
    { id: 'supermarket', label: 'スーパー', shops: ['supermarket'], on: true },
    { id: 'drugstore', label: 'ドラッグストア', shops: ['chemist'], on: true },
    { id: 'homecenter', label: 'ホームセンター', shops: ['doityourself', 'hardware'] },
    { id: 'electronics', label: '家電', shops: ['electronics', 'appliance'] },
    { id: 'fresh', label: '八百屋・精肉・鮮魚', shops: ['greengrocer', 'butcher', 'seafood'] },
    { id: 'department', label: '百貨店', shops: ['department_store'] },
    { id: 'variety', label: '100円ショップ・ディスカウント', shops: ['variety_store'] },
    { id: 'convenience', label: 'コンビニ', shops: ['convenience'] },
    { id: 'liquor', label: '酒屋', shops: ['alcohol', 'wine', 'beverages'] },
    { id: 'pet', label: 'ペット用品', shops: ['pet'] }
  ];

  // 地図データに渡す文字列の中で問題になる文字をのける
  function q(s) { return String(s).replace(/[\\"]/g, '').trim(); }

  function shopsFor(catIds) {
    var out = [];
    CATEGORIES.forEach(function (c) { if (catIds.indexOf(c.id) >= 0) out = out.concat(c.shops); });
    return out;
  }
  function shopFilter(catIds) {
    var shops = shopsFor(catIds);
    if (!shops.length) return null;
    return '["shop"~"^(' + shops.join('|') + ')$"]';
  }
  function kindLabel(shop) {
    for (var i = 0; i < CATEGORIES.length; i++) if (CATEGORIES[i].shops.indexOf(shop) >= 0) return CATEGORIES[i].label;
    return shop || '';
  }

  // 県の中の市町村の一覧を出す問い合わせ
  function muniListQuery(pref) {
    return '[out:json][timeout:60];area["boundary"="administrative"]["admin_level"="4"]["name"="' + q(pref) + '"]->.p;' +
      'rel["boundary"="administrative"]["admin_level"="7"](area.p);out tags;';
  }

  // 選んだ市町村（複数）の中のお店を探す問い合わせ。areas は [{pref, muni}]
  function areaQuery(areas, catIds) {
    var f = shopFilter(catIds);
    if (!f || !areas || !areas.length) return null;
    var head = '[out:json][timeout:90];', body = '';
    areas.forEach(function (a, i) {
      head += 'area["boundary"="administrative"]["admin_level"="4"]["name"="' + q(a.pref) + '"]->.p' + i + ';' +
        'rel["boundary"="administrative"]["name"="' + q(a.muni) + '"](area.p' + i + ');map_to_area->.a' + i + ';';
      body += 'nwr' + f + '(area.a' + i + ');';
    });
    return head + '(' + body + ');out center tags;';
  }

  // 自宅からの範囲で探す問い合わせ
  function aroundQuery(home, meters, catIds) {
    var f = shopFilter(catIds);
    if (!f || !home) return null;
    return '[out:json][timeout:60];nwr' + f + '(around:' + Math.round(meters) + ',' + Number(home.lat) + ',' + Number(home.lng) + ');out center tags;';
  }

  function km(a, b) {
    var R = 6371, toR = Math.PI / 180;
    var dLat = (b.lat - a.lat) * toR, dLng = (b.lng - a.lng) * toR;
    var x = Math.sin(dLat / 2) * Math.sin(dLat / 2) + Math.cos(a.lat * toR) * Math.cos(b.lat * toR) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
    return 2 * R * Math.asin(Math.sqrt(x));
  }

  // 地図データの答えを、お店の一覧にする（名前のないものは除き、同じお店は1つに）
  function parseStores(json, home) {
    var seen = {}, rows = [];
    ((json && json.elements) || []).forEach(function (el) {
      var t = el.tags || {};
      var name = t.name || t.brand;
      if (!name) return;
      var lat = el.lat != null ? el.lat : (el.center && el.center.lat);
      var lng = el.lon != null ? el.lon : (el.center && el.center.lon);
      var key = el.type + el.id;
      if (seen[key]) return; seen[key] = 1;
      var addr = [t['addr:city'], t['addr:suburb'] || t['addr:quarter']].filter(Boolean).join('');
      // 「コスモス」のように支店名が別の欄にあるときは、つなげる
      if (t.branch && name.indexOf(t.branch) < 0) name += ' ' + t.branch;
      rows.push({ id: key, lat: lat != null ? lat : null, lng: lng != null ? lng : null, name: name, kind: kindLabel(t.shop), addr: addr, dist: (home && lat != null) ? km(home, { lat: lat, lng: lng }) : null });
    });
    rows.sort(function (a, b) {
      if (a.dist != null && b.dist != null) return a.dist - b.dist;
      return a.name.localeCompare(b.name, 'ja');
    });
    return rows;
  }

  function parseMuniList(json) {
    var names = {};
    ((json && json.elements) || []).forEach(function (el) { var n = el.tags && el.tags.name; if (n) names[n] = 1; });
    return Object.keys(names).sort(function (a, b) { return a.localeCompare(b, 'ja'); });
  }

  var api = { PREFS: PREFS, CATEGORIES: CATEGORIES, shopsFor: shopsFor, muniListQuery: muniListQuery, areaQuery: areaQuery, aroundQuery: aroundQuery, parseStores: parseStores, parseMuniList: parseMuniList, km: km };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.StoreQuery = api;
})(this);
