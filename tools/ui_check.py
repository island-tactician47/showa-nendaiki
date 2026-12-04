"""昭和年代記の画面検査（ヘッドレス Edge）。
使い方: python tools/ui_check.py            全部の画面を、幅390×高さ844／390×664／375×667 で検査する
        python tools/ui_check.py shots DIR   代表的な画面のスクリーンショットを DIR に出す
検査: ページが縦横にスクロールしない／新聞の見出し・文字の欄・指標・各国との関係・選択肢が、画面に収まる／文字が切れない／
      被害に関わる事件（solemn）の結果に、成否・能力値の変化・「大きな変化はなかった」が出ない／開始画面・終了画面・壊れた保存データ。
ヘッドレス Edge は幅 500px 未満にできないため、iframe に play.html を入れて測っている。"""
import os, sys, json, re, subprocess, tempfile, urllib.parse, html as H

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MODE = sys.argv[1] if len(sys.argv) > 1 and sys.argv[1] in ('shots', 'small') else 'check'
WANT_JS = ('const WANT = ' + json.dumps(sys.argv[3].split(',')) + ';') if len(sys.argv) > 3 else ''
EDGE = next(c for c in ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
                        'C:/Program Files/Microsoft/Edge/Application/msedge.exe'] if os.path.exists(c))

def url(rel):
    return 'file:///' + urllib.parse.quote(os.path.join(ROOT, rel).replace('\\', '/'), safe='/:')

scripts = ['core/rng.js', 'core/save.js', 'data/base.js', 'data/events.js', 'data/periods_b.js', 'data/events_b.js', 'data/periods_c.js', 'data/events_c.js', 'data/periods_d.js', 'data/events_d.js', 'data/periods_e.js', 'data/events_e.js', 'data/events_f.js', 'data/periods_alt.js', 'data/endings.js', 'story/engine.js']
PLAY = url('game/play.html')

COMMON = r"""
const FR = document.getElementById('f');
function loadFrame(f, src) { return new Promise(res => { f.onload = () => setTimeout(res, 30); f.src = src + '?' + Math.random(); }); }
const clone = (S) => JSON.parse(JSON.stringify(S));
function put(S) { Save.set({run: S}); }
// 画面の状態を集める：史実の道とランダムの両方で遊んで、期ごとの方針、事件ごとの事件・結果の状態を、1つずつ（事件は2つまで）残す
function collect() {
  const seen = {}, out = [];
  const keep = (S, key, max) => { seen[key] = (seen[key] || 0); if (seen[key] >= (max || 1)) return; seen[key]++; out.push({ key, S: clone(S) }); };
  for (let seed = 1; seed <= 24; seed++) {
    for (const bot of ['hist', 'random', 'pace']) {
      const S = Engine.begin('ui' + seed);
      const br = RNG.make('b' + seed + bot);
      let guard = 0;
      while (S.phase !== 'ended' && guard++ < 900) {
        if (S.phase === 'policy') {
          keep(S, 'policy@' + S.p, 1);
          const ok = Engine.policies(S).filter(p => p.ok);
          Engine.doPolicy(S, bot === 'pace' ? (ok.find(p => p.id === (S.p % 2 ? 'coop' : 'arm')) || ok[0]).id : br.pick(ok).id);
        } else if (S.phase === 'event') {
          const ev = Engine.currentEvent(S);
          keep(S, 'event@' + ev.id, 1);
          const oks = ev.choices.filter(c => c.ok);
          const i = bot === 'hist' ? Engine.histChoice(S) : br.pick(oks).i;
          Engine.doChoice(S, i);
          keep(S, 'result@' + ev.id, 1);
        } else Engine.ack(S);
      }
    }
  }
  // 反動の予兆の事件（軍の不満の段階ごと）は、通常の自動プレイでは出にくいので、状態を作って画面を確かめる（結果の画面は、選択肢ごと）
  [['army_murmur', 10, 6], ['tosui_dispute', 14, 12], ['threat_warning', 18, 15], ['coup_rumor', 30, 30]].forEach(([id, p, gr]) => {
    const ev = DATA_EVENTS.find(e => e.id === id);
    ev.choices.forEach((c, j) => {
      const S = Engine.begin('forced');
      S.p = p; S.grudge = gr; S.queue = []; S.cur = id; S.phase = 'event';
      keep(S, 'event@' + id, 1);
      Engine.doChoice(S, j);
      keep(S, 'result@' + id + '#' + j, 1);
    });
  });
  // 方針の画面：軍の不満の警告と、過熱の警告が、重なる場合
  [['grudge30_hot', 30, 90], ['grudge17_hot', 17, 80], ['grudge9', 9, 50]].forEach(([k, gr, eco]) => {
    const S = Engine.begin('forced2'); S.grudge = gr; S.eco = eco; S.bust = S.p;
    keep(S, 'policy@' + k, 1);
  });
  return out;
}
"""

CHECK = r"""
function measure(f, tag, opt) {
  opt = opt || {};
  const d = f.contentDocument, w = f.contentWindow, H = w.innerHeight;
  const out = {tag, bad: []};
  const app = d.getElementById('app');
  if (!app || !app.children.length) { out.bad.push('画面が空（スクリプトの例外の疑い）'); return out; }
  const root = d.documentElement;
  if (H > 560 && (root.scrollHeight > H + 1 || d.body.scrollHeight > H + 1)) out.bad.push('ページが縦に' + Math.max(root.scrollHeight, d.body.scrollHeight) + 'pxでスクロールする');
  if (root.scrollWidth > w.innerWidth + 1) out.bad.push('横にはみ出す');
  if (opt.game) {
    if (d.querySelectorAll('.stats .chip').length !== 7) out.bad.push('能力値のチップが7つない');
    const ttl = d.querySelector('header.top .ttl');
    if (!ttl || !ttl.textContent.trim() || ttl.clientWidth < 40) out.bad.push('見出しの欄の内閣名が読めない');
    if (!d.querySelector('.news .nh') || !d.querySelector('.news .nh').textContent.trim()) out.bad.push('新聞の見出しが空');
    if (d.querySelectorAll('.rels .rel').length !== 4) out.bad.push('各国との関係が4つない');
    if (!d.querySelector('.acts .btn')) out.bad.push('選択肢が無い');
    const nh = d.querySelector('.news .nh');
    if (nh && nh.scrollHeight > nh.clientHeight + 1) out.bad.push('見出しが切れる');
    const news = d.querySelector('.news');
    if (news) { const r = news.getBoundingClientRect(); out.news = Math.round(r.height); if (r.bottom > H) out.bad.push('新聞の欄が画面の外'); }
    const info = d.querySelector('.info');
    if (!info) out.bad.push('文字の欄(.info)が無い');
    else {
      const ir = info.getBoundingClientRect(); out.info = Math.round(ir.height);
      IM[w.innerWidth + 'x' + H] = Math.min(IM[w.innerWidth + 'x' + H] || 1e9, ir.height);
      // 主な文は、欄の中に全部入っていること（内閣・直近の年代記・隠れた値は、縦が足りなければ隠れてよい）
      if (H > 560) info.querySelectorAll('.msg').forEach(e => {
        const r = e.getBoundingClientRect();
        if (r.bottom > ir.bottom + 1 || r.top < ir.top - 1) out.bad.push('欄からはみ出す: ' + e.textContent.trim().slice(0, 18));
      });
      info.querySelectorAll('.msg .body, .msg b').forEach(e => { if (e.scrollWidth > e.clientWidth + 1) out.bad.push('文が横にはみ出す: ' + e.textContent.trim().slice(0, 16)); });
    }
    const acts = d.querySelector('.acts');
    if (H > 560 && acts && acts.getBoundingClientRect().bottom > H + 1) out.bad.push('選択肢が画面の下にはみ出す');
    if (acts && H <= 560) { const ab = acts.getBoundingClientRect().bottom, pb = app.getBoundingClientRect().bottom; if (ab > pb + 1 || Math.max(root.scrollHeight, d.body.scrollHeight) < ab - 1) out.bad.push('選択肢が、ページの中に収まらない'); }
    d.querySelectorAll('.acts .btn, .acts .btn small, .acts .btn .chk, .acts .btn .why').forEach(e => {
      if (e.scrollHeight > e.clientHeight + 1) out.bad.push('文字が切れる: ' + e.textContent.trim().slice(0, 30));
      if (e.scrollWidth > e.clientWidth + 1 && !e.classList.contains('btn')) out.bad.push('文字が横にはみ出す: ' + e.textContent.trim().slice(0, 30));
    });
    d.querySelectorAll('.chip .v, .chip .l, .rel .t span').forEach(e => { if (e.scrollWidth > e.clientWidth + 1) out.bad.push('はみ出し: ' + e.textContent.trim().slice(0, 20)); });
  }
  return out;
}
"""

run_check = r"""
const IM = {};
const results = [];
// 状態を人工的に変える：選べない選択肢（財政・統制力が足りない）や、判定の「確実／勝ち目なし」が出る状態
const LOW = (S) => { S.ctl = 30; S.fin = 20; S.aL = 50; S.nL = 50; S.par = 20; S.prev = Engine.snap(S); return S; };      // 変えたあとの値を基準にする（チップに、人工的な変化が出ないように）
const HIGH = (S) => { S.ctl = 90; S.fin = 90; S.aL = -50; S.nL = -50; S.par = 90; S.prev = Engine.snap(S); return S; };
async function one(W, H, st, tag) {
  put(st.S); await loadFrame(FR, %(PLAY)s);
  const m = measure(FR, tag + '@' + W + 'x' + H, {game: true});
  const d = FR.contentDocument;
  if (/@(rumors|nanjing|tokyo_raid|okinawa|hiroshima|soviet_entry|nagasaki)$/.test(st.key)) {
    const t = d.getElementById('app').textContent;
    if (/成功|失敗|大きな変化はなかった/.test(t)) m.bad.push('solemn の画面に、成否または「大きな変化はなかった」が出る');
    if (d.querySelector('.info .dl')) m.bad.push('solemn の結果に、能力値の変化の欄がある');
    if (d.querySelector('.stats .chip .d.up, .stats .chip .d.dn') && /^result@/.test(tag.split('+')[0])) m.bad.push('solemn の結果で、チップに変化が出る');
    if (/^event@/.test(tag.split('+')[0]) && d.querySelector('.acts .btn small')) m.bad.push('solemn の選択肢に、能力値の変化が出る');
  }
  if (/統制力\d|統制力 \d/.test(d.getElementById('app').textContent)) m.bad.push('判定に、統制力の実数が出る');
  if (m.bad.length) results.push(m);
  return d;
}
async function go() {
  const FULL = [[390, 844], [390, 664], [375, 667]];
  const EXTRA = [[390, 763], [390, 721], [375, 553], [844, 390]];
  const states = collect();
  const evs = states.filter(s => /^(event|result)@/.test(s.key));
  let cases = 0;
  const byKind = {};
  for (const [W, H] of FULL.concat(EXTRA)) {
    FR.style.height = H + 'px'; FR.style.width = W + 'px';
    const full = FULL.some(z => z[0] === W && z[1] === H);
    const list = full ? states : states.filter((s, i) => i % 3 === 0);
    for (const st of list) { await one(W, H, st, st.key); cases++; const k = st.key.split('@')[0]; byKind[k] = (byKind[k] || 0) + 1; }
    if (W === 390 && H === 844 || W === 375 && H === 667) {
      for (const st of evs) {
        for (const [nm, f] of [['low', LOW], ['high', HIGH]]) { await one(W, H, {key: st.key, S: f(clone(st.S))}, st.key + '+' + nm); cases++; }
      }
    }
    // 能力値の説明（陸軍・海軍のチップをタップすると、数字と色の棒の意味が出る）
    {
      const ps = states.find(x => /^policy@/.test(x.key));
      put(ps.S); await loadFrame(FR, %(PLAY)s); cases++;
      const d2 = FR.contentDocument;
      for (const k of ['aP', 'nP', 'fin']) {
        const chip = d2.querySelector('.chip[data-k="' + k + '"]');
        if (!chip) { results.push({tag: 'help-' + k + '@' + W + 'x' + H, bad: ['チップが無い']}); continue; }
        chip.click();
        const sh = d2.getElementById('sheet'), tx = sh.textContent;
        const bad = [];
        if (sh.hidden) bad.push('説明が開かない');
        if ((k === 'aP' || k === 'nP') && !(/傾き/.test(tx) && /穏健/.test(tx) && /強硬/.test(tx))) bad.push('傾きの説明が無い');
        if (/統制力\d|開戦圧力\d|宮中の信任\d/.test(tx)) bad.push('隠れた値の実数が出る');
        d2.getElementById('shClose').click();
        if (!sh.hidden) bad.push('説明が閉じない');
        if (bad.length) results.push({tag: 'help-' + k + '@' + W + 'x' + H, bad});
      }
    }
    // 開始画面
    Save.set({run: null}); await loadFrame(FR, %(PLAY)s); cases++;
    let m = measure(FR, 'start@' + W + 'x' + H, {});
    if (!FR.contentDocument.getElementById('go')) m.bad.push('開始ボタンが無い');
    if (m.bad.length) results.push(m);
    // 壊れた保存データ → 開始画面に戻る（固まらない）
    const base = states.find(s => /^event@/.test(s.key)).S;
    const BREAK = {
      cur: S => { S.cur = 'no_such_event'; }, rc: S => { S.rc = 1e9; }, queue: S => { delete S.queue; }, flags: S => { delete S.flags; },
      rel: S => { delete S.rel; }, ver: S => { delete S.ver; }, phase: S => { S.phase = 'zzz'; }, nan: S => { S.fin = null; }, p: S => { S.p = 99; },
    };
    for (const k of Object.keys(BREAK)) {
      const bad = clone(base); BREAK[k](bad);
      put(bad); await loadFrame(FR, %(PLAY)s); cases++;
      m = measure(FR, 'broken-' + k + '@' + W + 'x' + H, {});
      if (!FR.contentDocument.getElementById('go')) m.bad.push('壊れた保存データ（' + k + '）で、開始画面に戻れない');
      if (m.bad.length) results.push(m);
    }
    // 終了画面：最後の事件の結果の画面から進めて、終わりの画面まで
    const last = states.filter(s => s.S.p === Engine.LAST && /^result@/.test(s.key)).slice(-1)[0];
    put(last.S); await loadFrame(FR, %(PLAY)s); cases++;
    for (let k = 0; k < 80; k++) {
      const dd = FR.contentDocument;
      if (/結末：/.test(dd.getElementById('app').textContent)) break;
      const btn = dd.getElementById('next') || dd.querySelector('.acts button:not([disabled])') || dd.querySelector('.acts button');
      if (!btn) break;
      btn.click(); await new Promise(r => setTimeout(r, 50));
    }
    {
      const d = FR.contentDocument, t = d.getElementById('app').textContent;
      m = measure(FR, 'end@' + W + 'x' + H, {});
      if (!/結末：/.test(t)) m.bad.push('終わりの画面が出ない');
      if (/史実の方向と合っているか|（隠）|統制力|開戦圧力|泥沼度/.test(t)) m.bad.push('終わりの画面に、?debug なしで、隠れた値・採点の欄が出る');
      if (!/結末：/.test(t) || !/年代記/.test(t)) m.bad.push('終わりの画面に、結末か年代記が無い');
      if (m.bad.length) results.push(m);
    }
  }
  return {cases, results, byKind, infoMin: IM, states: states.length};
}
"""

SHOTS = r"""
async function go() {
  const states = collect();
  const want = (typeof WANT !== 'undefined' ? WANT : ['policy@0', 'event@wash_ratio', 'result@wash_ratio', 'event@quake', 'result@rumors', 'event@yamamoto_cab', 'policy@6', 'event@bank_fear']);
  const wrap = document.getElementById('wrap'); wrap.innerHTML = '';
  let n = 0;
  for (const k of want) {
    const st = states.find(s => s.key === k); if (!st) continue;
    const f = document.createElement('iframe'); f.style.cssText = 'width:390px;height:844px;border:1px solid #555;background:#000;margin:4px'; wrap.appendChild(f);
    put(st.S); await loadFrame(f, %(PLAY)s); n++;
  }
  return {cases: n, results: []};
}
"""

SMALL = r"""
async function go() {
  const states = collect();
  const want = [['policy@0', 375, 553], ['event@quake', 375, 553], ['event@wash_ratio', 844, 390], ['result@rumors', 390, 721], ['event@quake', 390, 763]];
  const wrap = document.getElementById('wrap'); wrap.innerHTML = '';
  for (const [k, W, H] of want) {
    const st = states.find(s => s.key === k); if (!st) continue;
    const f = document.createElement('iframe'); f.style.cssText = 'width:' + W + 'px;height:' + H + 'px;border:1px solid #555;background:#000;margin:4px;vertical-align:top'; wrap.appendChild(f);
    put(st.S); await loadFrame(f, %(PLAY)s);
  }
  return {cases: want.length, results: []};
}
"""

page = '<!doctype html><meta charset="utf-8"><body style="margin:0;background:#111"><div id="wrap"><iframe id="f" style="width:390px;height:844px;border:0"></iframe></div>' + \
       ''.join('<script src="%s"></script>' % url(s) for s in scripts) + '<script>' + WANT_JS + COMMON + CHECK + \
       (run_check if MODE == 'check' else SMALL if MODE == 'small' else SHOTS).replace('%(PLAY)s', json.dumps(PLAY)) + \
       r"""
go().then(r => { document.title = 'done'; const p = document.createElement('pre'); p.id = 'o'; p.textContent = JSON.stringify(r); document.body.appendChild(p); }).catch(e => { const p = document.createElement('pre'); p.id = 'o'; p.textContent = JSON.stringify({err: String(e && e.stack || e)}); document.body.appendChild(p); });
</script>"""

fd, tmp = tempfile.mkstemp(suffix='.html'); os.close(fd)
open(tmp, 'w', encoding='utf8').write(page)
prof = tempfile.mkdtemp()
common = [EDGE, '--headless=new', '--disable-gpu', '--no-sandbox', '--user-data-dir=' + prof, '--allow-file-access-from-files']
try:
    if MODE == 'check':
        r = subprocess.run(common + ['--virtual-time-budget=600000', '--dump-dom', 'file:///' + tmp.replace('\\', '/')], capture_output=True, timeout=590)
        out = r.stdout.decode('utf8', 'replace')
        m = re.search(r'<pre id="o">(.*?)</pre>', out, re.S)
        if not m: print('結果が取れない', out[:500]); sys.exit(1)
        d = json.loads(H.unescape(m.group(1)))
        if 'err' in d: print('実行エラー', d['err']); sys.exit(1)
        print('集めた状態: %d／検査した画面: %d 通り／問題のあった画面: %d' % (d['states'], d['cases'], len(d['results'])))
        print('種類別（1サイズあたり）:', d['byKind'])
        print('文字の欄の高さの最小（サイズ別）:', {k: round(v) for k, v in d.get('infoMin', {}).items()})
        seen = {}
        for x in d['results']:
            for b in x['bad']:
                seen.setdefault(re.sub(r'[0-9]+', 'N', b), []).append(x['tag'])
        for k, v in sorted(seen.items(), key=lambda kv: -len(kv[1])):
            print('  %3d件  %s   例: %s' % (len(v), k, ', '.join(v[:4])))
    else:
        outdir = os.path.abspath(sys.argv[2]) if len(sys.argv) > 2 else os.getcwd()
        os.makedirs(outdir, exist_ok=True)
        png = os.path.join(outdir, 'ui_small.png' if MODE == 'small' else 'ui_shots.png')
        subprocess.run(common + ['--virtual-time-budget=40000', '--window-size=3300,900', '--hide-scrollbars', '--screenshot=' + png, 'file:///' + tmp.replace('\\', '/')], capture_output=True, timeout=180)
        print(png, os.path.exists(png))
finally:
    os.remove(tmp)
