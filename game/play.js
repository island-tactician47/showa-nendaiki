/* プレイ画面。ロジックは story/engine.js、ここは表示と入力だけ。
 * ゲーム中は、スクロールなしの1画面：能力値 → 新聞の見出し → 文字の欄 → 各国との関係 → 選択肢（2列）。
 * 隠れた値（統制力・宮中の信任・軍事費の比率・資源・開戦圧力）は出さない。URL に ?debug を付けると、文字の欄の下に出る。 */
(function () {
  const $ = (id) => document.getElementById(id);
  const app = $('app');
  const DEBUG = /[?&]debug/.test(location.search);
  let D = Save.get();
  let S = D.run;
  let seedText = '';
  const L = DATA_LABEL;
  const SHOW = ['fin', 'eco', 'life', 'opn', 'par', 'aP', 'aL', 'nP', 'nL'];            // 能力値の変化に出すもの（隠れた値は出さない）
  const AB = { fin: '財', eco: '景', life: '生', opn: '論', par: '党', aP: '陸', aL: '陸傾', nP: '海', nL: '海傾' };
  const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const sg = (v) => (v > 0 ? '+' : '') + Math.round(v);
  // 能力値・関係の変化の短い表記（例：財+5 陸傾+2 米+8）。隠れた値は出さない。
  function fxShort(fx, rel) {
    const a = SHOW.filter((k) => fx && fx[k]).map((k) => AB[k] + sg(fx[k]));
    const b = Object.keys(rel || {}).filter((k) => rel[k]).map((k) => DATA_REL[k] + sg(rel[k]));
    return a.concat(b).join(' ');
  }

  function persist() { Save.update((d) => { d.run = S && S.phase !== 'ended' ? S : null; }); }

  /* ---- ヘッダー ---- */
  function header() {
    const live = S && S.phase !== 'ended';
    if (!S) { $('hTitle').textContent = '昭和年代記'; $('hSub').textContent = ''; $('hBtns').innerHTML = ''; return; }
    $('hTitle').textContent = S.cab.name;
    $('hSub').textContent = S.phase === 'ended' ? '試作の終わり' : ((S.p + 1) + '/' + (Engine.LAST + 1) + '期');
    $('hBtns').innerHTML = live ? '<button class="hbtn" id="bLog">年代記</button><button class="hbtn" id="bGive">放棄</button>' : '';
    if (live) {
      $('bLog').onclick = showLog;
      $('bGive').onclick = () => { if (!confirm('この試合を放棄します。よろしいですか？')) return; S = null; persist(); render(); };
    }
  }
  function showLog() {
    const sh = $('sheet');
    sh.hidden = false;
    sh.innerHTML = '<div class="sh-h"><b>年代記（これまで）</b><button class="hbtn" id="shClose">閉じる</button></div><div class="sh-b log">' +
      (S.log.length ? S.log.slice().reverse().map((l) => '<p><span class="y">' + esc(Engine.eraDate(l.ymd)) + '</span>　' + esc(l.t) + '</p>').join('') : '<p class="muted">まだ記録はない。</p>') + '</div>';
    $('shClose').onclick = () => { sh.hidden = true; };
  }

  /* ---- 部品 ---- */
  function chips() {
    const cell = (k) => {
      const d = S.prev ? S[k] - S.prev[k] : 0;
      const cls = d > 0 ? 'up' : d < 0 ? 'dn' : '';
      const lean = k === 'aP' ? S.aL : k === 'nP' ? S.nL : null;
      return '<div class="chip"><div class="l">' + L[k] + '</div><div class="v">' + Math.round(S[k]) + '</div>' +
        (lean === null ? '<div class="d ' + cls + '">' + (d ? sg(d) : '') + '</div>' : '<div class="lean"><i style="left:' + Math.round((lean + 100) / 2) + '%"></i></div><div class="d ' + cls + '">' + (d ? sg(d) : '') + '</div>') + '</div>';
    };
    return '<div class="stats">' + ['fin', 'eco', 'life', 'opn', 'par', 'aP', 'nP'].map(cell).join('') + '</div>';
  }
  // 新聞の見出し。時代の言葉づかいで、いまの出来事を伝える（国の絵の代わり）
  function newsHTML() {
    const n = Engine.news(S);
    const date = Engine.eraDate(n.date) + (S.phase === 'policy' ? '〜' : '');
    return '<div class="news"><div class="np"><span class="paper">朝夕新報</span>' + (n.fiction ? '<span class="fic">起こりうる出来事（創作）</span>' : '') + '<span class="nd">' + esc(date) + '</span></div>' +
      '<div class="nh">' + esc(n.head) + '</div>' + (n.sub ? '<div class="ns">' + esc(n.sub) + '</div>' : '') + '</div>';
  }
  function relsHTML() {
    return '<div class="rels">' + Engine.RELS.map((k) => {
      const v = Math.round(S.rel[k]);
      const cls = v > 10 ? 'up' : v < -10 ? 'dn' : '';
      const w = Math.abs(v) / 2;
      const bar = v >= 0 ? '<i style="left:50%;width:' + w + '%;background:var(--good)"></i>' : '<i style="right:50%;width:' + w + '%;background:var(--bad)"></i>';
      return '<div class="rel"><div class="t"><span>' + DATA_REL[k] + '</span><span class="' + cls + '">' + sg(v) + '</span></div><div class="bar">' + bar + '<b></b></div></div>';
    }).join('') + '</div>';
  }
  function logHTML(n, skipLast) {
    const rows = (skipLast ? S.log.slice(0, -1) : S.log).slice(-n).reverse();   // 結果の画面では、いま本文に出した最新の1行は、重ねて出さない
    if (!rows.length) return '';
    return '<div class="lastlog">' + rows.map((l) => '<p>' + esc(l.t) + '</p>').join('') + '</div>';
  }
  function cabHTML() { return '<div class="cab">内閣：<b>' + esc(S.cab.name) + '</b>　' + esc(S.cab.type || '') + '</div>'; }
  function dbgHTML() {
    if (!DEBUG) return '';
    return '<div class="dbg">開戦圧力 ' + S.prs + '／統制力 ' + Math.round(S.ctl) + '／宮中 ' + Math.round(S.crt) + '／軍事費 ' + Math.round(S.mil) + '%／資源 ' + Math.round(S.res) + '</div>';
  }
  // 文字の欄。上から：主な文 → 内閣 → 直近の年代記 → （debug のとき）隠れた値。縦が足りないときは下から隠れる
  function gameFrame(main, acts) {
    app.innerHTML = '<div class="game">' + chips() + newsHTML() +
      '<div class="info">' + main + cabHTML() + logHTML(8, S.phase === 'result') + dbgHTML() + '</div>' + relsHTML() + '<div class="acts">' + acts + '</div></div>';
  }

  /* ---- 画面 ---- */
  function viewStart() {
    const resume = S && S.phase !== 'ended';
    app.innerHTML = '<div class="pscroll">' +
      '<h1>昭和年代記（試作）</h1>' +
      '<p class="muted">1921年11月、ワシントン会議のころから。半年を1期として、1925年9月までの8期を遊べます。</p>' +
      (resume ? '<button class="btn main" id="resume">続きから（' + (S.p + 1) + '期）</button>' : '') +
      '<div class="card"><div class="muted">シード（空欄でランダム。同じシードなら、条件つきの事件の出方が同じ）</div>' +
      '<input type="text" id="seed" placeholder="例: ABC123" value="' + esc(seedText) + '" maxlength="20"></div>' +
      '<button class="btn main" id="go">' + (resume ? '破棄して新しく始める' : '始める') + '</button></div>';
    if (resume) $('resume').onclick = () => { Engine.attach(S); render(); };
    $('go').onclick = () => {
      if (resume && !confirm('進行中の試合を破棄します。よろしいですか？')) return;
      const v = $('seed').value.trim() || RNG.randomSeed();
      seedText = '';
      S = Engine.begin(v);
      persist(); render();
    };
  }

  function viewPolicy() {
    const p = DATA_PERIODS[S.p];
    const acts = Engine.policies(S).map((x) => '<button class="btn" data-id="' + x.id + '"' + (x.ok ? '' : ' disabled') + '>' + esc(x.label) +
      (x.ok ? '<small>' + esc(x.desc) + '</small>' : '<span class="why">' + esc(x.reason) + '</span>') + '</button>').join('');
    gameFrame('<div class="msg"><b>' + esc(p.label) + '</b>　<span class="m">方針を選ぶ</span><div class="body">' + esc(p.intro) + '</div></div>', acts);
    app.querySelectorAll('button[data-id]').forEach((b) => { b.onclick = () => { Engine.doPolicy(S, b.dataset.id); persist(); render(); }; });
  }

  function viewEvent() {
    const ev = Engine.currentEvent(S);
    const main = '<div class="msg ev"><span class="tag">' + esc(ev.cat) + '</span><b>' + esc(ev.title) + '</b><div class="body">' + esc(ev.text) + '</div></div>';
    const acts = ev.choices.map((c) => {
      let det = '';
      if (!c.ok) det = '<span class="why">' + esc(c.reason) + '</span>';
      else if (ev.solemn) det = '';
      else if (c.check) {
        det = '<span class="chk">判定 ' + L[c.check.stat] + '　<b class="' + (/確実|有利/.test(c.check.label) ? 'ok' : /互角/.test(c.check.label) ? '' : 'ng') + '">' + esc(c.check.label) + '</b></span>' +
          '<small>成 ' + (fxShort(c.win) || '―') + ' ／ 敗 ' + (fxShort(c.lose) || '―') + '</small>';
      } else {
        const t = fxShort(c.fx, c.rel);
        if (t) det = '<small>' + esc(t) + '</small>';
      }
      return '<button class="btn" data-i="' + c.i + '"' + (c.ok ? '' : ' disabled') + '>' + esc(c.label) + det + '</button>';
    }).join('');
    gameFrame(main, acts);
    app.querySelectorAll('button[data-i]').forEach((b) => { b.onclick = () => { Engine.doChoice(S, +b.dataset.i); persist(); render(); }; });
  }

  // 結果。被害に関わる事件（solemn）では、成否の表示も、能力値の変化も、「大きな変化はなかった」の文も出さない
  function viewResult() {
    const o = S.outcome;
    let dl = '';
    if (!o.solemn) {
      const d = SHOW.filter((k) => o.deltas[k]).map((k) => '<span class="' + (o.deltas[k] > 0 ? 'up' : 'dn') + '">' + L[k] + ' ' + sg(o.deltas[k]) + '</span>')
        .concat(Object.keys(o.relDeltas).map((k) => '<span class="' + (o.relDeltas[k] > 0 ? 'up' : 'dn') + '">' + DATA_REL[k] + ' ' + sg(o.relDeltas[k]) + '</span>')).join('　');
      dl = '<div class="dl">' + (d || '<span class="m">大きな変化はなかった。</span>') + '</div>';
    }
    const main = '<div class="msg res"><b>' + esc(o.title) + '</b>　<span class="m">選択：' + esc(o.choice) + '</span>' +
      (o.solemn || o.success === null ? '' : o.success ? '　<span class="ok">成功</span>' : '　<span class="ng">失敗</span>') +
      (o.text ? '<div class="body">' + esc(o.text) + '</div>' : '') + dl + '</div>';
    gameFrame(main, '<button class="btn main full" id="next">次へ</button>');
    $('next').onclick = () => { Engine.ack(S); persist(); render(); };
  }

  function viewEnd() {
    const r = S.result, st = DATA_START;
    const row = (n, a, b) => '<tr><td>' + n + '</td><td>' + a + '</td><td>' + b + '</td></tr>';
    const rows = SHOW.map((k) => row(L[k], st[k], Math.round(S[k])))
      .concat(Engine.RELS.map((k) => row('対' + DATA_REL[k] + '関係', st.rel[k], Math.round(S.rel[k]))))
      .concat([row('（隠）統制力', st.ctl, Math.round(S.ctl)), row('（隠）宮中の信任', st.crt, Math.round(S.crt)), row('（隠）軍事費の比率', st.mil + '%', Math.round(S.mil) + '%'), row('（隠）開戦圧力', 10, S.prs)]);
    app.innerHTML = '<div class="pscroll">' +
      '<h1>試作はここまで</h1><p class="muted">' + esc(r.endLabel) + '。1926年以降と、結末の判定・図鑑は、まだありません。</p>' +
      '<h2>史実の方向と合っているか</h2><div class="card">' + r.checks.map((c) => '<div><b class="' + (c.ok ? 'ok' : 'ng') + '">' + (c.ok ? '合っている' : '外れている') + '</b>　' + esc(c.t) + '</div>').join('') + '</div>' +
      '<h2>能力値（開始 → 終了）</h2><div class="card"><table class="cmp"><tr><th></th><th>開始</th><th>終了</th></tr>' + rows.join('') + '</table></div>' +
      '<h2>年代記</h2><div class="card"><pre class="chron">' + esc(S.log.map((l) => Engine.eraDate(l.ymd) + '　' + l.t).join('\n')) + '</pre></div>' +
      '<button class="btn main" id="again">もう一度、最初から</button></div>';
    $('again').onclick = () => { S = null; persist(); render(); };
  }

  function renderView() {
    $('sheet').hidden = true;
    header();
    if (!S) return viewStart();
    switch (S.phase) {
      case 'policy': return viewPolicy();
      case 'event': return viewEvent();
      case 'result': return viewResult();
      case 'ended': return viewEnd();
      default: S = null; return viewStart();
    }
  }
  // 保存データが壊れていて表示で例外が出たら、その試合を捨てて開始画面に戻す。
  function render() {
    try { renderView(); } catch (err) {
      if (window.console) console.error(err);
      S = null;                // 保存は消さない（表示のバグなら、直ったあとで続きから遊べる）
      try { renderView(); } catch (err2) { app.innerHTML = '<p>表示に失敗しました。ページを読み込み直してください。</p>'; }
    }
  }

  if (S) { try { Engine.attach(S); } catch (e) { S = null; } }
  if (S && S.phase !== 'ended') render(); else { S = null; render(); }
})();
