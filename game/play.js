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
  // 結末を図鑑に記録する（1試合に1回）。結末・タグ・見た事件・選んだ分岐。周回の強化には、使わない
  function commitEnd() {
    if (!S || S.committed) return false;
    S.committed = true;
    let fresh = false;
    Save.update((d) => {
      const e = S.result.ending, x = d.dex;
      if (!x.endings[e.id]) fresh = true;
      x.endings[e.id] = { n: ((x.endings[e.id] || {}).n || 0) + 1, seed: (x.endings[e.id] || {}).seed || S.seed };
      S.result.ending.tags.forEach((t) => { x.tags[t] = (x.tags[t] || 0) + 1; });
      S.log.forEach((l) => { if (l.id) x.seen[l.id] = 1; });
      Object.keys(S.picks || {}).forEach((id) => { x.picks[id + '#' + S.picks[id]] = 1; });
      d.run = null;
    });
    D = Save.get();
    return fresh;
  }

  /* ---- ヘッダー ---- */
  function header() {
    const live = S && S.phase !== 'ended';
    if (!S) { $('hTitle').textContent = '昭和年代記'; $('hSub').textContent = ''; $('hBtns').innerHTML = ''; return; }
    $('hTitle').textContent = S.cab.name;
    $('hSub').textContent = S.phase === 'ended' ? '結末' : ((S.p + 1) + '/' + (Engine.LAST + 1) + '期');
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

  /* ---- 能力値の説明（上の指標を、タップすると出る） ---- */
  const leanWord = (v) => (v <= -50 ? '強く穏健' : v <= -15 ? '穏健寄り' : v < 15 ? '中立' : v < 50 ? '強硬寄り' : '強硬');
  function helpText(k) {
    const o = { fin: ['財政', '国の財布の余裕。0 になると、毎期、生活と政党への信頼が下がる。積極財政・社会政策・大きな選択は、財政がないと選べない。緊縮財政で立て直せる。'],
      eco: ['景気', '経済の調子。低いと、暮らしと財政に響く。5 以下で、毎期、財政と暮らしが傷つく。60 以上だと、毎期、財政が潤い、政党への信頼が高まる。ただし 75 以上は過熱で、物価が上がって暮らしが苦しくなり、85 以上では反動の恐慌が起きることがある。日中戦争のあいだ（〜1943年）は、軍需で押し上げられる。'],
      life: ['生活', '国民の暮らし。低いと、政党への信頼が下がる（5 以下で、毎期）。60 以上だと、軍や右翼の不満が積もりにくく、政府は軍を抑えやすく、軍が強硬になりにくい。戦時は、統制と物資不足で、下がる。'],
      opn: ['世論の熱', '国民の、外へ向かう熱。高いと、強硬な選択が支持される。90 以上で、政府は、世論に引きずられ、軍を抑えにくくなる。'],
      par: ['政党の力', '議会と政党の基盤。低いと、軍に対抗しにくくなる（統制力に響く）。'] };
    if (k === 'aP' || k === 'nP') {
      const a = k === 'aP', P = Math.round(S[k]), Lv = Math.round(a ? S.aL : S.nL), n = a ? '陸軍' : '海軍';
      return [n, '<b>数字（' + P + '）＝' + n + 'の力。</b>兵力・予算・発言力のめやす。軍縮や予算の削減で下がり、軍備の増強で上がる。10 以下になると、国防への不安が高まり、軍の不満が積もる。' +
        '<br><br><b>色の棒（' + n + 'の傾き＝' + leanWord(Lv) + '）。</b>左の青が「穏健」（協調や軍縮を受け入れる）、右の赤が「強硬」（外への進出や、軍備の拡充を求める）。白い印が、いまの位置。' +
        '<br>軍縮や、軍に不利な決定で、<b>' + n + 'の不満が強まり、印が赤（強硬）のほうへ動く</b>。強硬になるほど、開戦へ向かう圧力が高まる。軍備の増強や、軍に有利な決定で、印は、青へ戻る。放っておいても、少しずつ中立へ戻る。'];
    }
    return o[k] || ['', ''];
  }
  function showHelp(k) {
    const h = helpText(k), sh = $('sheet');
    sh.hidden = false;
    sh.innerHTML = '<div class="sh-h"><b>' + esc(h[0]) + '</b><button class="hbtn" id="shClose">閉じる</button></div><div class="sh-b log"><p>' + (k === 'aP' || k === 'nP' ? h[1] : esc(h[1])) + '</p></div>';
    $('shClose').onclick = () => { sh.hidden = true; };
  }
  /* ---- 部品 ---- */
  function chips() {
    const cell = (k) => {
      const d = S.prev ? S[k] - S.prev[k] : 0;
      const cls = d > 0 ? 'up' : d < 0 ? 'dn' : '';
      const lean = k === 'aP' ? S.aL : k === 'nP' ? S.nL : null;
      return '<div class="chip" data-k="' + k + '"><div class="l">' + L[k] + '</div><div class="v">' + Math.round(S[k]) + '</div>' +
        (lean === null ? '<div class="d ' + cls + '">' + (d ? sg(d) : '') + '</div>' : '<div class="lean"><i style="left:' + Math.round((lean + 100) / 2) + '%"></i></div><div class="d ' + cls + '">' + (d ? sg(d) : '') + '</div>') + '</div>';
    };
    return '<div class="stats">' + ['fin', 'eco', 'life', 'opn', 'par', 'aP', 'nP'].map(cell).join('') + '</div>';
  }
  // 新聞の見出し。時代の言葉づかいで、いまの出来事を伝える（国の絵の代わり）
  function newsHTML() {
    const n = Engine.news(S);
    const date = Engine.eraDate(n.date);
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
  // 戦時の値（日米開戦のあとだけ出す）。数字の変化は出さず、ゲージだけ。本土の被害は、起きたことを記録するもの
  function warHTML() {
    if (!S.flags.war_us) return '';
    const g = (k, n) => '<div class="wv"><span>' + n + '</span><div class="bar2"><i style="width:' + Math.round(S[k]) + '%"></i></div></div>';
    return '<div class="wars">' + g('war', '戦局') + g('stam', '継戦力') + g('home', '本土の被害') + g('peace', '和平の下地') + g('resist', '降伏への抵抗') + '</div>';
  }
  function cabHTML() { return '<div class="cab">内閣：<b>' + esc(S.cab.name) + '</b>　' + esc(S.cab.type || '') + '</div>'; }
  function dbgHTML() {
    if (!DEBUG) return '';
    return '<div class="dbg">開戦圧力 ' + S.prs + '／統制力 ' + Math.round(S.ctl) + '／宮中 ' + Math.round(S.crt) + '／軍事費 ' + Math.round(S.mil) + '%／資源 ' + Math.round(S.res) + '</div>';
  }
  // 文字の欄。上から：主な文 → 内閣 → 直近の年代記 → （debug のとき）隠れた値。縦が足りないときは下から隠れる
  function gameFrame(main, acts) {
    app.innerHTML = '<div class="game">' + chips() + newsHTML() +
      '<div class="info">' + main + warHTML() + cabHTML() + logHTML(8, S.phase === 'result') + dbgHTML() + '</div>' + relsHTML() + '<div class="acts">' + acts + '</div></div>';
    app.querySelectorAll('.chip[data-k]').forEach((c) => { c.onclick = () => showHelp(c.dataset.k); });
  }

  /* ---- 画面 ---- */
  function viewStart() {
    const resume = S && S.phase !== 'ended';
    app.innerHTML = '<div class="pscroll">' +
      '<h1>昭和年代記</h1>' +
      '<p class="muted">1921年11月、ワシントン会議のころから。半年を1期として、1945年9月までを遊びます。結末は、図鑑に記録されます。</p>' +
      '<p class="muted"><a href="dex.html">結末の図鑑を見る</a></p>' +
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
    const p = Object.assign({}, DATA_PERIODS[S.p], Engine.periodText(S));
    const acts = Engine.policies(S).map((x) => '<button class="btn" data-id="' + x.id + '"' + (x.ok ? '' : ' disabled') + '>' + esc(x.label) +
      (x.ok ? '<small>' + esc(x.desc) + '</small>' : '<span class="why">' + esc(x.reason) + '</span>') + '</button>').join('');
    const om = Engine.omens(S, D.dex && D.dex.seen);
    gameFrame('<div class="msg"><b>' + esc(p.label) + '</b>　<span class="m">方針を選ぶ</span><div class="body">' + esc(p.intro) + '</div>' +
      (om.length ? '<div class="m sm">経験からの予感：' + esc(om.join('、')) + '</div>' : '') +
      Engine.limitMsgs(S).slice(0, 2).map((m) => '<div class="' + (m.good ? 'good' : 'warn') + ' sm">' + esc(m.t) + '</div>').join('') + '</div>', acts);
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
    const fresh = commitEnd();
    const r = S.result, st = DATA_START, en = r.ending;
    const row = (n, a, b) => '<tr><td>' + n + '</td><td>' + a + '</td><td>' + b + '</td></tr>';
    const rows = SHOW.map((k) => row(L[k], st[k], Math.round(S[k])))
      .concat(Engine.RELS.map((k) => row('対' + DATA_REL[k] + '関係', st.rel[k], Math.round(S.rel[k]))))
      .concat([row('（隠）統制力', st.ctl, Math.round(S.ctl)), row('（隠）宮中の信任', st.crt, Math.round(S.crt)), row('（隠）軍事費の比率', st.mil + '%', Math.round(S.mil) + '%'), row('（隠）開戦圧力', 10, S.prs)]);
    app.innerHTML = '<div class="pscroll">' +
      '<h1>' + esc(r.title) + '</h1>' +
      '<div class="card"><h2 style="margin:0">結末：' + esc(en.name) + (fresh ? '　<span class="up">（図鑑に、新しく記録）</span>' : '') + '</h2><div>' + esc(en.desc) + '</div>' +
      '<div class="muted" style="margin-top:6px">' + en.tags.map((t) => '・' + esc(t)).join('<br>') + '</div></div>' +
      '<p class="muted"><a href="dex.html">結末の図鑑を見る</a></p>' +
      // 史実の方向の確認と、能力値（隠れた値を含む）は、?debug のときだけ出す（隠れた値を漏らさない。被害を採点しない）
      (DEBUG ? '<h2>史実の方向と合っているか（開発用）</h2><div class="card">' + r.checks.map((c) => '<div><b class="' + (c.ok ? 'ok' : 'ng') + '">' + (c.ok ? '合っている' : '外れている') + '</b>　' + esc(c.t) + '</div>').join('') + '</div>' +
        '<h2>能力値（開始 → 終了。開発用）</h2><div class="card"><table class="cmp"><tr><th></th><th>開始</th><th>終了</th></tr>' + rows.join('') + '</table></div>' : '') +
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
