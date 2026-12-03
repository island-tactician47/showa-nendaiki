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

scripts = ['core/rng.js', 'data/base.js', 'data/events.js', 'story/engine.js']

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
  const evKeys = ['id','kind','p','date','ymd','v','cat','title','head','sub','text','when','weight','cd','once','cab','base','baseRel','baseIf','solemn','choices'];
  const chKeys = ['label','hist','gate','fx','rel','flags','clear','chron','head','sub','check','win','lose'];
  const resKeys = ['fx','rel','flags','clear','chron'];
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
    ['min', 'max'].forEach(k => Object.keys(w[k] || {}).forEach(s => { if (!ALLSTAT.includes(s) && s !== 'coop') err(id, 'when.' + k + ' 能力値不正 ' + s); }));
    (w.flags || []).forEach(f => { if (!setFlags.has(f)) err(id, 'when.flags ' + f + ' を立てる選択が無い'); });
    (w.notFlags || []).forEach(f => { if (!setFlags.has(f)) warn(id, 'notFlags ' + f + ' を立てる選択が無い'); });
    (ev.baseIf || []).forEach(b => ((b.when || {}).flags || []).forEach(f => { if (!setFlags.has(f)) err(id, 'baseIf.flags ' + f + ' を立てる選択が無い'); }));
    [ev.base, ev.baseRel].forEach((o, i) => Object.keys(o || {}).forEach(k => { if (!(i ? RELS : ALLSTAT).includes(k)) err(id, 'base のキー不正 ' + k); }));
    [ev.title, ev.head, ev.sub, ev.text].forEach(t => { if (t && /[{}]/.test(t)) err(id, '文に{}（置換されない）'); });
    if (!ev.choices.length) err(id, '選択肢が無い');
    if (!ev.choices.some(c => !c.gate)) err(id, '制限なしの選択肢が無い（詰む）');
    if (ev.solemn) {
      // 被害に関わる事件（仕様書9章）：成否も、能力値の変化も、基本の影響も、持たない。選べるのは事後の対応だけ。
      if (ev.base || ev.baseRel || ev.baseIf) err(id, 'solemn なのに base がある');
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
  const HIDDEN_WORDS = ['軍事費', '開戦圧力', '統制力', '宮中の信任', '資源'];
  DATA_POLICIES.forEach(p => HIDDEN_WORDS.forEach(w => { if ((p.desc || '').includes(w) || (p.label || '').includes(w)) err('policy ' + p.id, '隠れた値の名前が画面の文に出る: ' + w); }));
  DATA_PERIODS.forEach(pp => HIDDEN_WORDS.forEach(w => { if ([pp.head, pp.sub, pp.intro].join('').includes(w)) err('period' + pp.id, '隠れた値の名前が画面の文に出る: ' + w); }));
  DATA_EVENTS.forEach(ev => HIDDEN_WORDS.forEach(w => { if ([ev.title, ev.head, ev.sub, ev.text].concat(ev.choices.map(c => c.label + (c.head || '') + (c.sub || '') + (c.chron || '') + ((c.win || {}).chron || '') + ((c.lose || {}).chron || ''))).join('').includes(w)) err(ev.id, '隠れた値の名前が画面の文に出る: ' + w); }));
  // 被害に関わる言葉を含む事件は、solemn の印が要る（付け忘れると、成否や得点が出てしまうため）
  const GRAVE = ['虐殺', '殺害', '空襲', '原爆', '南京事件', '被曝', '玉砕', '抑留'];
  DATA_EVENTS.forEach(ev => { const t = [ev.title, ev.text].join(''); GRAVE.forEach(w => { if (t.includes(w) && !ev.solemn) err(ev.id, '被害に関わる言葉「' + w + '」があるのに solemn でない'); }); });
  // 期ごとの順序：同じ期の固定の事件が、日付の順に並ぶ（同じ日は、データの並びの順）
  const expect = {0: ['wash_ratio', 'takahashi', 'four_power', 'shandong', 'wash_close'], 1: ['kato_cab', 'siberia', 'yamanashi'], 3: ['dual_end', 'quake', 'rumors', 'yamamoto_cab', 'moratorium']};
  const S = Engine.begin('order');
  for (let p = 0; p <= Engine.LAST; p++) {
    const ids = DATA_EVENTS.filter(e => e.kind === 'fixed' && e.p === p).map((e, i) => ({ id: e.id, d: e.date, i })).sort((a, b) => (a.d < b.d ? -1 : a.d > b.d ? 1 : a.i - b.i)).map(x => x.id);
    if (expect[p] && JSON.stringify(ids) !== JSON.stringify(expect[p])) err('period' + p, '順序が期待と違う: ' + ids.join(','));
    if (!ids.length) err('period' + p, '固定の事件が無い期');
  }
})();

// ---- 自動プレイ ----
const GATED = {};
function play(seed, bot, resume) {
  let S = Engine.begin(seed);
  const again = () => { if (resume) S = Engine.attach(JSON.parse(JSON.stringify(S))); };   // 毎手で、保存→復元する
  const br = RNG.make('bot' + seed + bot);
  const fired = [];
  let guard = 0;
  while (S.phase !== 'ended' && guard++ < 400) {
    if (S.phase === 'policy') {
      const ok = Engine.policies(S).filter(p => p.ok);
      const pick = bot === 'calm' ? (ok.find(p => p.id === 'rest') || ok[0]) : br.pick(ok);
      if (!Engine.doPolicy(S, pick.id)) throw new Error('方針が通らない ' + pick.id);
      again();
    } else if (S.phase === 'event') {
      const ev = Engine.currentEvent(S);
      const oks = ev.choices.filter(c => c.ok);
      ev.choices.forEach(c => { if (!c.ok) { const k = ev.id + '#' + c.i; GATED[k] = (GATED[k] || 0) + 1; } });
      let i = bot === 'hist' ? Engine.histChoice(S) : bot === 'calm' ? oks[0].i : br.pick(oks).i;
      fired.push(ev.id + '@' + S.p);
      if (!Engine.doChoice(S, i)) throw new Error('選択が通らない ' + ev.id + '#' + i);
      again();
      if (ev.solemn) { const o = S.outcome; if (Object.keys(o.deltas).length || Object.keys(o.relDeltas).length || o.success !== null) throw new Error('solemn に得点が出ている'); }
    } else if (S.phase === 'result') { Engine.ack(S); again(); }
    else throw new Error('想定外のphase ' + S.phase);
  }
  if (S.phase !== 'ended') throw new Error('終わらない');
  Engine.attach(JSON.parse(JSON.stringify(S)));        // 終わった状態も、保存データとして検査を通ること
  Engine.VIS.concat(Engine.HID).forEach(k => { if (typeof S[k] !== 'number' || isNaN(S[k])) throw new Error('NaN ' + k); });
  return { S, fired };
}
// 保存→復元の同一性：毎手で保存・復元しながら遊んだ結果が、中断せずに遊んだ結果と、完全に一致すること
OUT.resumeBad = [];
['hist', 'random'].forEach(bot => { for (let g = 0; g < 40; g++) { try {
  const a = JSON.stringify(play('r' + g, bot, false).S), b = JSON.stringify(play('r' + g, bot, true).S);
  if (a !== b) OUT.resumeBad.push(bot + '#' + g);
} catch (e) { OUT.resumeBad.push(bot + '#' + g + ':' + e.message); } } });
const BOTS = ['hist', 'calm', 'random'];
OUT.bots = {};
BOTS.forEach(bot => {
  const o = { n: 0, pass: [0, 0, 0, 0, 0, 0], stat: {}, fired: {}, cab: {}, flags: {}, prs: [] };
  Engine.VIS.concat(Engine.HID, ['prs']).forEach(k => { o.stat[k] = { s: 0, min: 1e9, max: -1e9 }; });
  RELS.forEach(k => { o.stat['rel_' + k] = { s: 0, min: 1e9, max: -1e9 }; });
  for (let g = 0; g < GAMES; g++) {
    let r;
    try { r = play('g' + g, bot); } catch (e) { OUT.errors.push(bot + ' #' + g + ': ' + e.message); continue; }
    const S = r.S; o.n++;
    S.result.checks.forEach((c, i) => { if (c.ok) o.pass[i]++; });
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
print('保存→復元（毎手）が、中断せずに遊んだ結果と違った試合:', d['resumeBad'] or 'なし（80試合）')
print('固定の事件が、期待と違う期に起きた:', d['fixedWrongPeriod'][:5] or 'なし')
print('一度も起きなかった事件（3種のbotの合計）:', d['neverFired'] or 'なし')
names = {'hist': '史実の道を歩く', 'calm': '無難（最初の選択肢・静観）', 'random': 'ランダム'}
for b in ['hist', 'calm', 'random']:
    o = d['bots'][b]
    print('\n== bot: %s（%d試合）' % (names[b], o['n']))
    for i, t in enumerate(o.get('checks', [])):
        print('  史実の方向と合う %3d%%  %s' % (round(100 * o['pass'][i] / max(1, o['n'])), t))
    print('  終了時の能力値（平均［最小〜最大］）:')
    lab = {'fin': '財政', 'eco': '景気', 'life': '生活', 'opn': '世論', 'par': '政党', 'aP': '陸軍', 'aL': '陸傾', 'nP': '海軍', 'nL': '海傾', 'res': '資源', 'crt': '宮中', 'ctl': '統制', 'mil': '軍事費', 'prs': '開戦圧力',
           'rel_us': '対米', 'rel_uk': '対英', 'rel_cn': '対中', 'rel_su': '対ソ'}
    print('   ' + ' '.join('%s %.0f［%.0f〜%.0f］' % (lab[k], v['s'] / max(1, o['n']), v['min'], v['max']) for k, v in o['stat'].items()))
    print('  最後の内閣:', o['cab'])
