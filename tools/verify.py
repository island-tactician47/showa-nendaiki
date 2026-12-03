"""昭和年代記の事件データの構造検査＋自動プレイ。ヘッドレス Edge で実行する（Node 不要）。
使い方: python tools/verify.py [試合数]
構造の検査: ID重複・期と日付の整合・能力値/関係のキー・フラグの立て先・被害に関わる事件（solemn）の規則・文字の書式ほか。
自動プレイ（3種のbot）: 史実の道を歩く bot／無難な bot（最初に選べる選択肢）／ランダム bot。
  終了時の能力値の方向が、史実と合っているかを数える（仕様書1章・試作の検査）。
注意：1章の「選択を1つずつ変えて、開戦を避けられるか」の検査は、戦争の道がまだ無いので、意味を持たない。ここでは行わない。"""
import os, sys, json, re, subprocess, tempfile, urllib.parse, html as H

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
GAMES = int(sys.argv[1]) if len(sys.argv) > 1 else 300
EDGE = next(c for c in ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
                        'C:/Program Files/Microsoft/Edge/Application/msedge.exe'] if os.path.exists(c))

def url(rel):
    return 'file:///' + urllib.parse.quote(os.path.join(ROOT, rel).replace('\\', '/'), safe='/:')

scripts = ['core/rng.js', 'data/base.js', 'data/events.js', 'data/periods_b.js', 'data/events_b.js', 'data/periods_c.js', 'data/events_c.js', 'data/periods_d.js', 'data/events_d.js', 'data/periods_e.js', 'data/events_e.js', 'data/events_f.js', 'data/periods_alt.js', 'data/endings.js', 'story/engine.js']

JS = r"""
const OUT = {errors: [], warn: []};
const GAMES = __GAMES__;
const VIS = Engine.VIS, HID = Engine.HID, RELS = Engine.RELS, ALLSTAT = VIS.concat(HID);
function err(id, m) { OUT.errors.push(id + ': ' + m); }
function warn(id, m) { OUT.warn.push(id + ': ' + m); }
(function check() {
  const E = DATA_EVENTS, P = DATA_PERIODS;
  OUT.total = E.length; OUT.fixed = E.filter(e => e.kind === 'fixed').length; OUT.draw = E.filter(e => e.kind === 'draw').length;
  const ids = new Set(), setFlags = new Set();
  E.forEach(ev => ev.choices.forEach(ch => [ch, ch.win, ch.lose].forEach(r => r && (r.flags || []).forEach(f => setFlags.add(f)))));
  const evKeys = ['id','kind','alt','p','date','ymd','v','cat','title','head','sub','text','when','weight','cd','once','cab','base','baseRel','baseIf','war','solemn','choices'];
  const chKeys = ['label','hist','gate','fx','rel','war','flags','clear','chron','head','sub','check','win','lose','cab'];
  const resKeys = ['fx','rel','war','flags','clear','chron','cab'];
  const CATS = ['軍事','外交','災害','内政','世論'];
  E.forEach(ev => {
    const id = ev.id;
    if (ids.has(id)) err(id, '重複ID'); ids.add(id);
    Object.keys(ev).forEach(k => { if (!evKeys.includes(k)) err(id, '未知のキー ' + k); });
    if (!['fixed', 'draw'].includes(ev.kind)) err(id, 'kind不正');
    if (!['◎', '△'].includes(ev.v)) err(id, 'v（確認の印）が◎でも△でもない');
    if (!CATS.includes(ev.cat)) err(id, 'cat不正 ' + ev.cat);
    ['title', 'head', 'text'].forEach(k => { if (!ev[k]) err(id, k + 'が無い'); });
    if (ev.kind === 'fixed') {
      if (!(ev.p >= 0 && ev.p < P.length)) err(id, 'p不正');
      else {
        const ym = (ev.date || '').slice(0, 7), pp = P[ev.p];
        if (!/^\d{4}-\d\d-\d\d$/.test(ev.date || '')) err(id, 'dateの書式不正');
        else if (ym < pp.start || ym > pp.end) err(id, 'dateが期の範囲外: ' + ev.date + ' は ' + pp.label + ' に入らない');
        if (!ev.ymd) err(id, 'ymdが無い');
      }
      if (!ev.sub) warn(id, 'sub（小見出し）が無い');
      if (!ev.choices.some(c => c.hist) && !ev.solemn && !((ev.when || {}).flags || []).length) warn(id, '史実どおりの選択肢（hist）が無い');
      if (ev.choices.filter(c => c.hist).length > 1) err(id, 'histが複数');
    } else {
      if (!(ev.weight > 0)) err(id, 'weight不正');
      if (!ev.once && !ev.cd) err(id, 'onceもcdも無い（連続発生する）');
      if (ev.date || ev.p != null) err(id, '条件つきの事件にdate/pがある');
    }
    const w = ev.when || {};
    ['min', 'max'].forEach(k => Object.keys(w[k] || {}).forEach(s => { if (!ALLSTAT.includes(s) && s !== 'coop' && s !== 'prs') err(id, 'when.' + k + ' 能力値不正 ' + s); }));
    (w.flags || []).forEach(f => { if (!setFlags.has(f)) err(id, 'when.flags ' + f + ' を立てる選択が無い'); });
    (w.notFlags || []).forEach(f => { if (!setFlags.has(f)) warn(id, 'notFlags ' + f + ' を立てる選択が無い'); });
    (ev.baseIf || []).forEach(b => ((b.when || {}).flags || []).forEach(f => { if (!setFlags.has(f)) err(id, 'baseIf.flags ' + f + ' を立てる選択が無い'); }));
    [ev.base, ev.baseRel].forEach((o, i) => Object.keys(o || {}).forEach(k => { if (!(i ? RELS : ALLSTAT).includes(k)) err(id, 'base のキー不正 ' + k); }));
    [ev.title, ev.head, ev.sub, ev.text].forEach(t => { if (t && /[{}]/.test(t)) err(id, '文に{}（置換されない）'); });
    if (!ev.choices.length) err(id, '選択肢が無い');
    if (!ev.choices.some(c => !c.gate)) err(id, '制限なしの選択肢が無い（詰む）');
    if (ev.solemn) {
      // 被害に関わる事件（仕様書9章）：成否も、能力値の変化も、基本の影響も、持たない。選べるのは事後の対応だけ。
      if (ev.base || ev.baseRel || ev.baseIf) err(id, 'solemn なのに base がある（戦時の値は ev.war に入れる）');
      Object.keys(ev.war || {}).forEach(k => { if (!['war', 'stam', 'home', 'peace', 'resist'].includes(k)) err(id, 'solemn の war に、戦時の値以外のキー ' + k); });
      ev.choices.forEach((c, i) => { if (c.check || c.win || c.lose) err(id + '#' + i, 'solemn なのに判定がある'); if (Object.keys(c.fx || {}).length || Object.keys(c.rel || {}).length) err(id + '#' + i, 'solemn なのに能力値・関係の変化がある'); });
    }
    ev.choices.forEach((ch, i) => {
      const tag = id + '#' + i;
      Object.keys(ch).forEach(k => { if (!chKeys.includes(k)) err(tag, '未知のキー ' + k); });
      if (!ch.label) err(tag, 'labelが無い'); else if (/[{}]/.test(ch.label)) err(tag, 'ラベルに{}');
      (ch.gate || []).forEach(g => { if (!ALLSTAT.includes(g.stat)) err(tag, 'gate.stat不正'); if (g.min == null && g.max == null) err(tag, 'gateに min も max も無い'); if (!g.reason) err(tag, 'gate.reason が無い'); });
      const rs = ch.check ? [ch.win, ch.lose] : [ch];
      if (ch.check) { if (!ALLSTAT.includes(ch.check.stat)) err(tag, 'check.stat不正'); if (!ch.win || !ch.lose) err(tag, 'check なのに win/lose が無い'); if (ch.fx) err(tag, 'check と fx が同居'); }
      rs.forEach(r => {
        if (!r) return;
        Object.keys(r).forEach(k => { if (!resKeys.concat(ch.check ? [] : chKeys).includes(k)) err(tag, '結果の未知のキー ' + k); });
        Object.keys(r.fx || {}).forEach(k => { if (!ALLSTAT.includes(k)) err(tag, 'fx能力値不正 ' + k); });
        Object.keys(r.rel || {}).forEach(k => { if (!RELS.includes(k)) err(tag, 'rel不正 ' + k); });
        if (!r.chron && !(ev.solemn)) warn(tag, 'chron（年代記の一文）が無い');
        if (r.chron && /[{}]/.test(r.chron)) err(tag, 'chronに{}');
      });
    });
  });
  // 隠れた値（軍事費の比率・開戦圧力・統制力・宮中の信任・資源）を、画面の文に出していないか
  const HIDDEN_WORDS = ['軍事費の比率', '軍事費比率', '開戦圧力', '統制力', '宮中の信任', '泥沼度'];     // 隠れた値の名前（普通の語として使う「資源」「軍事費」などは、数値の漏れにならないので、対象にしない）
  DATA_POLICIES.forEach(p => HIDDEN_WORDS.forEach(w => { if ((p.desc || '').includes(w) || (p.label || '').includes(w)) err('policy ' + p.id, '隠れた値の名前が画面の文に出る: ' + w); }));
  DATA_PERIODS.forEach(pp => HIDDEN_WORDS.forEach(w => { if ([pp.head, pp.sub, pp.intro].join('').includes(w)) err('period' + pp.id, '隠れた値の名前が画面の文に出る: ' + w); }));
  DATA_EVENTS.forEach(ev => HIDDEN_WORDS.forEach(w => { if ([ev.title, ev.head, ev.sub, ev.text].concat(ev.choices.map(c => c.label + (c.head || '') + (c.sub || '') + (c.chron || '') + ((c.win || {}).chron || '') + ((c.lose || {}).chron || ''))).join('').includes(w)) err(ev.id, '隠れた値の名前が画面の文に出る: ' + w); }));
  // 被害に関わる言葉を含む事件は、solemn の印が要る（付け忘れると、成否や得点が出てしまうため）
  const GRAVE = ['虐殺', '殺害', '空襲', '原爆', '南京事件', '被曝', '玉砕', '抑留'];
  DATA_EVENTS.forEach(ev => { const t = [ev.title, ev.text].join(''); GRAVE.forEach(w => { if (t.includes(w) && !ev.solemn) err(ev.id, '被害に関わる言葉「' + w + '」があるのに solemn でない'); }); });
  // 期ごとの順序：同じ期の固定の事件が、日付の順に並ぶ（同じ日は、データの並びの順）
  const expect = {0: ['wash_ratio', 'takahashi', 'four_power', 'shandong', 'wash_close'], 1: ['kato_cab', 'siberia', 'yamanashi'], 32: ['trautmann', 'nanjing', 'china_calm', 'konoe_statement', 'gensoin'], 3: ['dual_end', 'quake', 'rumors', 'yamamoto_cab', 'moratorium']};
  const S = Engine.begin('order');
  for (let p = 0; p <= Engine.LAST; p++) {
    const ids = DATA_EVENTS.filter(e => e.kind === 'fixed' && e.p === p).map((e, i) => ({ id: e.id, d: e.date, i })).sort((a, b) => (a.d < b.d ? -1 : a.d > b.d ? 1 : a.i - b.i)).map(x => x.id);
    if (expect[p] && JSON.stringify(ids) !== JSON.stringify(expect[p])) err('period' + p, '順序が期待と違う: ' + ids.join(','));
    if (!ids.length) err('period' + p, '固定の事件が無い期');
  }
})();

// ---- 自動プレイ ----
const GATED = {};
const HINGE_P = { manchu_war: 19, may15: 21, feb26: 28, china_war: 31, war_us: 40 };
// 平和志向の bot：開戦圧力を下げる向きの選択肢を選ぶ（陸海軍の傾き・対米/対中関係・世論の熱の変化から、圧力の変化を見積もる）
const prsScore = (fx, rel) => 0.075 * (((fx || {}).aL || 0) + ((fx || {}).nL || 0)) - 0.125 * ((rel || {}).us || 0) - 0.1 * ((rel || {}).cn || 0) + 0.15 * ((fx || {}).opn || 0) + 0.15 * ((fx || {}).quag || 0);
// 戦時に、和平を最優先にする bot：和平の下地を増やし、降伏への抵抗を減らす選択肢を選ぶ
function peaceChoice(ev, oks) {
  const raw = DATA_EVENTS.find(e => e.id === ev.id);
  let best = oks[0].i, bs = -1e9;
  oks.forEach(c => { const ch = raw.choices[c.i]; const r = ch.check ? [ch.win] : [ch]; const s = r.reduce((a, x) => a + ((x.fx || {}).peace || 0) - 0.5 * ((x.fx || {}).resist || 0) - 0.3 * ((x.fx || {}).war || 0), 0); if (s > bs) { bs = s; best = c.i; } });
  return best;
}
function pacifistChoice(ev, oks) {
  const raw = DATA_EVENTS.find(e => e.id === ev.id);
  const base = prsScore(raw.base, raw.baseRel);
  let best = oks[0].i, bs = 1e9;
  oks.forEach(c => { const ch = raw.choices[c.i]; const r = ch.check ? [ch.win, ch.lose] : [ch]; const s = base + r.reduce((a, x) => a + prsScore(x.fx, x.rel), 0) / r.length; if (s < bs) { bs = s; best = c.i; } });
  return best;
}
// 選択を1つずつだけ変える検査（仕様書1章）：史実の道（方針は静観）から、1つの選択だけを変えて、満洲事変を避けられるか
function playFlip(seed, flip) {
  const S = Engine.begin(seed); let g = 0;
  while (S.phase !== 'ended' && g++ < 500) {
    if (S.phase === 'policy') Engine.doPolicy(S, 'rest');
    else if (S.phase === 'event') { const ev = Engine.currentEvent(S); const j = flip[ev.id]; Engine.doChoice(S, j != null && ev.choices[j] && ev.choices[j].ok ? j : Engine.histChoice(S)); }
    else Engine.ack(S);
  }
  return S;
}
function play(seed, bot, resume) {
  let S = Engine.begin(seed);
  const again = () => { if (resume) S = Engine.attach(JSON.parse(JSON.stringify(S))); };   // 毎手で、保存→復元する
  const br = RNG.make('bot' + seed + bot);
  const fired = [], prsAt = {}, milAt = {};
  let guard = 0;
  while (S.phase !== 'ended' && guard++ < 400) {
    if (S.phase === 'policy') {
      prsAt[S.p] = S.prs; milAt[S.p] = S.mil;
      const ok = Engine.policies(S).filter(p => p.ok);
      const pick = bot === 'calm' ? (ok.find(p => p.id === 'rest') || ok[0]) : bot === 'pacifist' ? (ok.find(p => p.id === 'coop') || ok[0]) : bot === 'hist_peace' ? (ok.find(p => p.id === (S.p <= 31 ? 'rest' : 'coop')) || ok[0]) : br.pick(ok);
      if (!Engine.doPolicy(S, pick.id)) throw new Error('方針が通らない ' + pick.id);
      again();
    } else if (S.phase === 'event') {
      const ev = Engine.currentEvent(S);
      const oks = ev.choices.filter(c => c.ok);
      ev.choices.forEach(c => { if (!c.ok) { const k = ev.id + '#' + c.i; GATED[k] = (GATED[k] || 0) + 1; } });
      let i = bot === 'hist' ? Engine.histChoice(S) : bot === 'calm' ? oks[0].i : bot === 'pacifist' ? pacifistChoice(ev, oks) : bot === 'hist_peace' ? (S.p <= 31 ? Engine.histChoice(S) : S.flags.war_us ? peaceChoice(ev, oks) : pacifistChoice(ev, oks)) : br.pick(oks).i;
      fired.push(ev.id + '@' + S.p);
      if (!Engine.doChoice(S, i)) throw new Error('選択が通らない ' + ev.id + '#' + i);
      again();
      if (ev.solemn) { const o = S.outcome; if (Object.keys(o.deltas).length || Object.keys(o.relDeltas).length || o.success !== null) throw new Error('solemn に得点が出ている'); }
    } else if (S.phase === 'result') { Engine.ack(S); again(); }
    else throw new Error('想定外のphase ' + S.phase);
  }
  if (S.phase !== 'ended') throw new Error('終わらない');
  Engine.attach(JSON.parse(JSON.stringify(S)));        // 終わった状態も、保存データとして検査を通ること
  // 不変条件：講和が成立したあとに、ポツダム宣言・原爆・ソ連参戦の事件が起きない。日米開戦を避けたのに、戦時の事件が起きない
  if (S.flags.early_peace && fired.some(f => ['potsdam', 'hiroshima', 'soviet_entry', 'nagasaki', 'seidan'].includes(f.split('@')[0]))) throw new Error('講和のあとに、戦争の事件が起きている');
  if (S.flags.war_averted && fired.some(f => ['midway', 'tokyo_raid', 'okinawa', 'hiroshima'].includes(f.split('@')[0]))) throw new Error('開戦を避けたのに、戦時の事件が起きている');
  if (!S.flags.china_war && fired.some(f => ['nanjing', 'shanghai2'].includes(f.split('@')[0]))) throw new Error('日中戦争が無いのに、その事件が起きている');
  Engine.VIS.concat(Engine.HID).forEach(k => { if (typeof S[k] !== 'number' || isNaN(S[k])) throw new Error('NaN ' + k); });
  return { S, fired, prsAt, milAt };
}
// 保存→復元の同一性：毎手で保存・復元しながら遊んだ結果が、中断せずに遊んだ結果と、完全に一致すること
OUT.resumeBad = [];
['hist', 'random'].forEach(bot => { for (let g = 0; g < 40; g++) { try {
  const a = JSON.stringify(play('r' + g, bot, false).S), b = JSON.stringify(play('r' + g, bot, true).S);
  if (a !== b) OUT.resumeBad.push(bot + '#' + g);
} catch (e) { OUT.resumeBad.push(bot + '#' + g + ':' + e.message); } } });
const BOTS = ['hist', 'calm', 'random', 'pacifist', 'hist_peace'];
OUT.bots = {};
BOTS.forEach(bot => {
  const o = { n: 0, end: {}, milP: {}, prsP: {}, pass: [], stat: {}, fired: {}, cab: {}, flags: {}, prs: [] };
  Engine.VIS.concat(Engine.HID, ['prs']).forEach(k => { o.stat[k] = { s: 0, min: 1e9, max: -1e9 }; });
  RELS.forEach(k => { o.stat['rel_' + k] = { s: 0, min: 1e9, max: -1e9 }; });
  for (let g = 0; g < GAMES; g++) {
    let r;
    try { r = play('g' + g, bot); } catch (e) { OUT.errors.push(bot + ' #' + g + ': ' + e.message); continue; }
    const S = r.S; o.n++;
    const eid = S.result.ending.id; o.end[eid] = (o.end[eid] || 0) + 1;
    Object.keys(r.milAt).forEach(pp => { const q = (o.milP[pp] = o.milP[pp] || { s: 0, n: 0 }); q.s += r.milAt[pp]; q.n++; });
    Object.keys(r.prsAt).forEach(pp => { const q = (o.prsP[pp] = o.prsP[pp] || { s: 0, n: 0, min: 1e9, max: -1e9 }); q.s += r.prsAt[pp]; q.n++; q.min = Math.min(q.min, r.prsAt[pp]); q.max = Math.max(q.max, r.prsAt[pp]); });
    S.result.checks.forEach((c, i) => { o.pass[i] = (o.pass[i] || 0) + (c.ok ? 1 : 0); });
    const add = (k, v) => { const s = o.stat[k]; s.s += v; s.min = Math.min(s.min, v); s.max = Math.max(s.max, v); };
    Engine.VIS.concat(Engine.HID, ['prs']).forEach(k => add(k, S[k]));
    RELS.forEach(k => add('rel_' + k, S.rel[k]));
    r.fired.forEach(f => { o.fired[f] = (o.fired[f] || 0) + 1; });
    o.cab[S.cab.name] = (o.cab[S.cab.name] || 0) + 1;
    Object.keys(S.flags).forEach(f => { o.flags[f] = (o.flags[f] || 0) + 1; });
    if (g === 0) o.checks = S.result.checks.map(c => c.t);
  }
  OUT.bots[bot] = o;
});
// 条件つきの事件が、どれも一度は起きるか（3種のbotの合計）
const seen = {};
BOTS.forEach(b => Object.keys(OUT.bots[b].fired).forEach(k => { seen[k.split('@')[0]] = 1; }));
OUT.gated = GATED;
// 結末に届くかの検査：途中まで史実の道、そのあと和平志向。途中で、統制力を、人工的に上げる場合も試す（「準備を長く重ねた」状態を表す）
function playScript(seed, cfg) {
  const S = Engine.begin(seed); let g = 0, done = false;
  while (S.phase !== 'ended' && g++ < 600) {
    if (S.phase === 'policy') {
      if (cfg.setP != null && S.p === cfg.setP && !done) { S.ctl = cfg.ctl; done = true; }
      Engine.doPolicy(S, S.p <= cfg.hp ? 'rest' : (cfg.alt && S.p % 2 === 0 ? (cfg.pol2 || 'arm') : 'coop'));
    } else if (S.phase === 'event') {
      const ev = Engine.currentEvent(S), oks = ev.choices.filter(c => c.ok);
      const forced = cfg.force && cfg.force[ev.id];
      Engine.doChoice(S, forced != null && ev.choices[forced].ok ? forced : S.p <= cfg.hp ? Engine.histChoice(S) : S.flags.war_us ? peaceChoice(ev, oks) : pacifistChoice(ev, oks));
    } else Engine.ack(S);
  }
  return S.result.ending.id;
}
OUT.reach = {};
[['E06（満洲事変のあと、日中戦争を避ける。方針は交互、襲撃には修正）', { hp: 19, alt: true, force: { backlash_attack: 1 } }], ['E04（日中戦争のあと、日米開戦を避ける。方針は交互）', { hp: 31, alt: true }],
 ['E05（日中戦争のあと、日米開戦を避け、統制力を60に保つ。方針は交互）', { hp: 31, setP: 32, ctl: 60, alt: true }], ['E03（開戦のあと、早期講和。統制力を45に保つ）', { hp: 40, setP: 44, ctl: 45 }],
 ['E03（同。統制力を30に保つ）', { hp: 40, setP: 44, ctl: 30 }], ['E03（開戦のあと、早期講和。統制力は、史実の道のまま）', { hp: 40 }], ['E09（日中戦争のあと、日米開戦を避け、独ソ戦で北方に武力を行使する。緊縮財政で、財政を保つ）', { hp: 31, alt: true, pol2: 'austerity', force: { germany_ussr: 2 } }],
 ['E07（均衡：協調と静観を交互に、襲撃には方針の修正でなだめ、連合国側の打診は断る）', { hp: 0, alt: true, force: { backlash_attack: 1, ally_proposal: 1 } }],
 ['E08（均衡の平和志向のまま、連合国側に立つ決断をする）', { hp: 0, alt: true, force: { backlash_attack: 1, ally_proposal: 0 } }]].forEach(([nm, cfg]) => {
  const c = {}; ['r1', 'r2', 'r3', 'r4', 'r5', 'r6', 'r7', 'r8'].forEach(sd => { const e = playScript(sd, cfg); c[e] = (c[e] || 0) + 1; }); OUT.reach[nm] = c;
});
// 選択を1つずつ変える検査と、回避に必要な分岐の数：事件（起きるかどうかが、閾値で決まるもの）ごとに行う
const HINGES = [
  { name: '満洲事変', flag: 'manchu_war', pMax: 19 },
  { name: '五・一五事件', flag: 'may15', pMax: 21 },
  { name: '二・二六事件', flag: 'feb26', pMax: 28 },
  { name: '日中戦争', flag: 'china_war', pMax: 31 },
  { name: '日米開戦', flag: 'war_us', pMax: 40 },
];
OUT.flips = [];
HINGES.forEach(h => {
  if (!DATA_EVENTS.some(e => e.flag === undefined && (e.choices || []).some(c => (c.flags || []).includes(h.flag) || [c.win, c.lose].some(r => r && (r.flags || []).includes(h.flag))))) return;
  const R = { name: h.name, base: 0, n: 0, prevented: [], prs: {}, greedy: {} };
  ['f1', 'f2', 'f3', 'f4', 'f5'].forEach(seed => {
    const singles = [];
    const b = playFlip(seed, {}); R.base += b.flags[h.flag] ? 1 : 0; R.prs[seed] = b.prs;
    DATA_EVENTS.filter(e => e.kind === 'fixed' && !e.alt && e.p < HINGE_P[h.flag] && e.choices.length > 1).forEach(e => {
      e.choices.forEach((c, j) => { if (c.hist) return; const S = playFlip(seed, { [e.id]: j }); R.n++; singles.push({ id: e.id, j, prs: S.prs }); if (!S.flags[h.flag]) R.prevented.push(seed + ':' + e.id + '#' + j); });
    });
    const byEv = {}; singles.sort((x, y) => x.prs - y.prs).forEach(x => { if (!(x.id in byEv)) byEv[x.id] = x.j; });
    const order = Object.keys(byEv), flip = {}; let k = 0, res = '避けられなかった（' + order.length + '個を変えても）';
    for (const id of order) { flip[id] = byEv[id]; k++; const S = playFlip(seed, flip); if (!S.flags[h.flag]) { res = k + '個で避けられた'; break; } }
    R.greedy[seed] = res;
  });
  OUT.flips.push(R);
});
OUT.neverFired = DATA_EVENTS.filter(e => !seen[e.id]).map(e => e.id);
// 固定の事件が、期待した期に起きているか
OUT.fixedWrongPeriod = [];
BOTS.forEach(b => Object.keys(OUT.bots[b].fired).forEach(k => { const [id, p] = k.split('@'); const e = DATA_EVENTS.find(x => x.id === id); if (e.kind === 'fixed' && e.p !== +p) OUT.fixedWrongPeriod.push(k); }));
document.body.innerHTML = '<pre id="o">' + JSON.stringify(OUT) + '</pre>';
"""

tags = ''.join('<script src="%s"></script>' % url(s) for s in scripts)
page = '<!doctype html><meta charset="utf-8"><body>' + tags + '<script>' + JS.replace('__GAMES__', str(GAMES)) + '</script></body>'
fd, tmp = tempfile.mkstemp(suffix='.html'); os.close(fd)
open(tmp, 'w', encoding='utf8').write(page)
prof = tempfile.mkdtemp()
try:
    r = subprocess.run([EDGE, '--headless=new', '--disable-gpu', '--no-sandbox', '--user-data-dir=' + prof, '--allow-file-access-from-files',
                        '--virtual-time-budget=300000', '--dump-dom', 'file:///' + tmp.replace('\\', '/')], capture_output=True, timeout=280)
    out = r.stdout.decode('utf8', 'replace')
    m = re.search(r'<pre id="o">(.*?)</pre>', out, re.S)
    if not m:
        print('結果が取れない（スクリプトのエラーの可能性）:', out[:600]); sys.exit(1)
    d = json.loads(H.unescape(m.group(1)))
finally:
    os.remove(tmp)

print('事件 %d 種（固定 %d／条件つき %d）' % (d['total'], d['fixed'], d['draw']))
print('エラー %d 件／警告 %d 件' % (len(d['errors']), len(d['warn'])))
for e in d['errors'][:40]: print('  [エラー]', e)
for w in d['warn'][:40]: print('  [警告]', w)
print('制限（統帥権の仕組み）で選べなかった回数（3種のbotの合計）:', d['gated'] or 'なし')
for f in d['flips']:
    g = sorted(set(f['greedy'].values()))
    print('[%s] 選択を1つだけ変える検査（5つの乱数・方針は静観）: 史実の道で起きた %d/5。1つ変えた %d 通りのうち、避けられたもの: %s' % (f['name'], f['base'], f['n'], f['prevented'] or 'なし'))
    print('[%s] 回避に必要な分岐の数（効きの大きい選択から順に、史実と違う選択へ）: %s' % (f['name'], g))
REACH_MIN = {'E06': 4, 'E04': 3, 'E05': 3, 'E03': 4, 'E09': 1, 'E07': 6, 'E08': 3}      # 8つの乱数のうち、最低でも届く数（届かなくなったら、エラー）
for k, v in d['reach'].items():
    print('結末に届くか: %s → %s（8つの乱数）' % (k, v))
    tgt = k[:3]
    if tgt in REACH_MIN and '史実の道のまま' not in k and v.get(tgt, 0) < REACH_MIN[tgt]:
        print('  [エラー] %s に、十分に届かない（%d/8。最低 %d）' % (tgt, v.get(tgt, 0), REACH_MIN[tgt]))
print('保存→復元（毎手）が、中断せずに遊んだ結果と違った試合:', d['resumeBad'] or 'なし（80試合）')
print('固定の事件が、期待と違う期に起きた:', d['fixedWrongPeriod'][:5] or 'なし')
print('一度も起きなかった事件（3種のbotの合計）:', d['neverFired'] or 'なし')
# 軍事費の比率（国家財政に占める軍事費の比率。%）：帝国書院「軍事費（第1期～昭和20年）」（出典：大蔵省『決算書』。二次資料。分母の「国家財政」の定義は、書かれていない。1937年度の跳ね上がりから、臨時軍事費を含むとみられる）。
# 年度Yは、Y年4月〜Y+1年3月。第2k期は、1921+k年度の終わり（翌年3月）で終わる。ゲームの値は、史実の道を歩く bot の、第2k+1期の初めの値と比べる。
MIL_REF = {1921: 52.7, 1922: 45.7, 1923: 34.2, 1924: 29.6, 1925: 29.4, 1926: 27.7, 1927: 28.1, 1928: 28.6, 1929: 28.6, 1930: 28.5, 1931: 31.2, 1932: 35.9, 1933: 39.1, 1934: 43.8, 1935: 47.1, 1936: 47.6,
           1937: 69.5, 1938: 77.0, 1939: 73.7, 1940: 72.5, 1941: 75.7, 1942: 77.2, 1943: 78.5, 1944: 85.3}
MIL_ANCHOR = [1925, 1930, 1936, 1938, 1941, 1944]      # 厳しく検査する年度（許容 ±6）
mh = d['bots']['hist']['milP']
cmp_rows = []
for fy, ref in sorted(MIL_REF.items()):
    p = 2 * (fy - 1921) + 1
    v = mh.get(str(p))
    if not v: continue
    g = v['s'] / max(1, v['n'])
    cmp_rows.append((fy, ref, g))
print('軍事費の比率（%）：史実（帝国書院）→ ゲーム（史実の道）:', ' '.join('%d年度 %.1f→%.0f' % r for r in cmp_rows))
for fy, ref, g in cmp_rows:
    if fy in MIL_ANCHOR and abs(g - ref) > 6:
        print('  [エラー] 軍事費の比率が、史実から外れている: %d年度 史実 %.1f／ゲーム %.0f' % (fy, ref, g))
names = {'hist_peace': '史実の道（1937年まで）→ そのあと、和平を最優先', 'hist': '史実の道を歩く', 'calm': '無難（最初の選択肢・静観）', 'random': 'ランダム', 'pacifist': '平和志向（協調外交・圧力を下げる選択）'}
for b in ['hist', 'calm', 'random', 'pacifist', 'hist_peace']:
    o = d['bots'][b]
    print('\n== bot: %s（%d試合）' % (names[b], o['n']))
    for i, t in enumerate(o.get('checks', [])):
        print('  史実の方向と合う %3d%%  %s' % (round(100 * o['pass'][i] / max(1, o['n'])), t))
    print('  終了時の能力値（平均［最小〜最大］）:')
    lab = {'fin': '財政', 'eco': '景気', 'life': '生活', 'opn': '世論', 'par': '政党', 'aP': '陸軍', 'aL': '陸傾', 'nP': '海軍', 'nL': '海傾', 'res': '資源', 'crt': '宮中', 'ctl': '統制', 'mil': '軍事費', 'prs': '開戦圧力', 'quag': '泥沼度', 'grudge': '軍の不満',
           'war': '戦局', 'stam': '継戦力', 'home': '本土被害', 'peace': '和平', 'resist': '抵抗', 'rel_us': '対米', 'rel_uk': '対英', 'rel_cn': '対中', 'rel_su': '対ソ'}
    print('   ' + ' '.join('%s %.0f［%.0f〜%.0f］' % (lab[k], v['s'] / max(1, o['n']), v['min'], v['max']) for k, v in o['stat'].items()))
    print('  最後の内閣:', o['cab'])
    print('  結末の分布:', {k: round(100 * v / max(1, o['n'])) for k, v in sorted(o['end'].items())})
    pc = lambda k: round(100 * o['flags'].get(k, 0) / max(1, o['n']))
    print('  満洲事変 %d%%（未遂 %d%%）／五・一五 %d%%（未遂 %d%%）／二・二六 %d%%（未遂 %d%%）／日中戦争 %d%%（現地で収束 %d%%・未遂 %d%%）／日米開戦 %d%%（回避 %d%%）' % (pc('manchu_war'), pc('manchu_averted'), pc('may15'), pc('may15_averted'), pc('feb26'), pc('feb26_averted'), pc('china_war'), pc('china_local'), pc('china_averted'), pc('war_us'), pc('war_averted')))
    print('  期の初めの開戦圧力（平均［最小〜最大］）:', ' '.join('P%s %.0f［%d〜%d］' % (p, v['s'] / max(1, v['n']), v['min'], v['max']) for p, v in sorted(o['prsP'].items(), key=lambda kv: int(kv[0])) if int(p) >= 28))
