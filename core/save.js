/* セーブ（localStorage）。キーは年代記とは別。使えない環境ではメモリ上で動く。
 * GitHub Pages では同じ場所（オリジン）で複数のゲームを配るので、キーを共有すると他のゲームのデータを壊す。 */
(function (g) {
  const KEY = 'showa_chronicle_save_v1';
  let mem = null;
  function blank() { return { run: null }; }
  function load() {
    try {
      const s = localStorage.getItem(KEY);
      if (s) return Object.assign(blank(), JSON.parse(s));
    } catch (e) { /* ignore */ }
    return mem || blank();
  }
  function write(d) {
    mem = d;
    try { localStorage.setItem(KEY, JSON.stringify(d)); } catch (e) { /* ignore */ }
  }
  g.Save = { get: load, set: write, update(fn) { const d = load(); fn(d); write(d); return d; }, reset() { write(blank()); } };
})(typeof window !== 'undefined' ? window : globalThis);
