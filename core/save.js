/* セーブ（localStorage）。キーは年代記とは別。使えない環境ではメモリ上で動く。
 * GitHub Pages では同じ場所（オリジン）で複数のゲームを配るので、キーを共有すると他のゲームのデータを壊す。 */
(function (g) {
  const KEY = 'showa_chronicle_save_v1';
  let mem = null;
  // dex: 図鑑（結末・タグ・見た事件・選んだ分岐）。周回の強化には使わない（仕様書の方針）
  function blank() { return { run: null, dex: { endings: {}, tags: {}, seen: {}, picks: {} } }; }
  function load() {
    try {
      const s = localStorage.getItem(KEY);
      if (s) { const d = Object.assign(blank(), JSON.parse(s)); d.dex = Object.assign(blank().dex, d.dex || {}); return d; }
    } catch (e) { /* ignore */ }
    return mem || blank();
  }
  function write(d) {
    mem = d;
    try { localStorage.setItem(KEY, JSON.stringify(d)); } catch (e) { /* ignore */ }
  }
  g.Save = { get: load, set: write, update(fn) { const d = load(); fn(d); write(d); return d; }, reset() { write(blank()); } };
})(typeof window !== 'undefined' ? window : globalThis);
