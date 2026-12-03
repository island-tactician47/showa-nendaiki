/* 結末の図鑑。遊んだ結末・記録したタグ・見た事件と分岐を、数える。周回の強化には、使わない。 */
(function () {
  const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const d = Save.get(), x = d.dex;
  const fixed = DATA_EVENTS.filter((e) => e.kind === 'fixed' && !e.alt);
  const seenN = fixed.filter((e) => x.seen[e.id]).length;
  const branches = fixed.reduce((a, e) => a + e.choices.length, 0);
  const pickedN = Object.keys(x.picks).filter((k) => fixed.some((e) => k.indexOf(e.id + '#') === 0)).length;
  const row = (e, todo) => {
    const got = x.endings[e.id];
    return '<div class="card"><b>' + (got ? esc(e.name) : '？？？') + '</b>' + (todo ? '<span class="tag">準備中</span>' : '') +
      (got ? '<span class="tag">' + got.n + '回</span>' : '') + '<div class="muted">' + (got ? esc(e.desc) : (todo ? esc(e.desc) : 'まだ、この結末に至っていない。')) + '</div></div>';
  };
  const tags = Object.keys(x.tags).sort();
  document.getElementById('app').innerHTML =
    '<h1>結末の図鑑</h1><p class="muted">遊んだ結末と、記録は、ここに残ります。能力値の強化には、使われません。</p>' +
    '<h2>結末（' + Object.keys(x.endings).length + '／' + DATA_ENDINGS.length + '）</h2>' + DATA_ENDINGS.map((e) => row(e, false)).join('') + DATA_ENDINGS_TODO.map((e) => row(e, true)).join('') +
    '<h2>見た史実の事件・分岐</h2><div class="card">事件 ' + seenN + '／' + fixed.length + '　選んだ分岐 ' + pickedN + '／' + branches + '<div class="muted">一度見た事件は、次の期に起きる前に、「経験からの予感」として知らされます。</div></div>' +
    '<h2>記録したタグ</h2><div class="card">' + (tags.length ? tags.map((t) => '・' + esc(t) + '（' + x.tags[t] + '回）').join('<br>') : '<span class="muted">まだありません。</span>') + '</div>';
})();
