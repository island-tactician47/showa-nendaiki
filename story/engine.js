/* 1期（半年）ごとの進行。流れ：方針を選ぶ → その期の事件（史実の固定の事件を日付順に、続けて条件つきの事件を抽選）→ 期末。
 * 試作は 1921年11月〜1925年9月（8期）。以降の期と、結末の判定・図鑑は、まだ作っていない（仕様書11章）。
 * 進み具合はすべて S（保存データ）に入れる。乱数は seed と呼び出し回数（rc）から復元する。 */
(function (g) {
  const VIS = ['fin', 'eco', 'life', 'opn', 'par', 'aP', 'aL', 'nP', 'nL'];       // 画面に出す指標
  const HID = ['res', 'crt', 'ctl', 'mil', 'quag', 'grudge', 'war', 'stam', 'home', 'peace', 'resist'];     // 画面に出さない値。戦時の値（war〜resist）は、戦時だけ、別の欄に出す                                          // 画面に出さない値（prs は計算で出す）
  const LEAN = { aL: 1, nL: 1 };                                                     // −100〜100。ほかは 0〜100
  const RELS = ['us', 'uk', 'cn', 'su'];
  const P = DATA_PERIODS;
  const EV = {};
  DATA_EVENTS.forEach((e) => { EV[e.id] = e; });
  const LAST = P.length - 1;
  const VER = 9;                                             // 保存データの版。形が変わったら上げる（古い保存は、開始画面に戻る）
  let R = null;

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const snap = (S) => { const o = {}; VIS.concat(HID, ['prs']).forEach((k) => { o[k] = S[k]; }); RELS.forEach((k) => { o['rel_' + k] = S.rel[k]; }); return o; };

  function normalize(S) {
    VIS.concat(HID).forEach((k) => { S[k] = LEAN[k] ? clamp(S[k], -100, 100) : clamp(S[k], 0, 100); });
    RELS.forEach((k) => { S.rel[k] = clamp(S.rel[k], -100, 100); });
  }
  function addFx(S, fx) { if (fx) for (const k in fx) S[k] += fx[k]; }
  // 関係の改善は、すでに良い関係では、効きが落ちる（収穫逓減）。悪化は、そのまま
  function addRel(S, rel) { if (rel) for (const k in rel) S.rel[k] += rel[k] > 0 && S.rel[k] > 20 ? rel[k] * Math.max(0.25, 1 - S.rel[k] / 120) : rel[k]; }

  /* 開戦圧力（計算で出す。画面には出さない）。軍の強硬さ・対米・対中の関係・世論の熱・資源から。
   * 設計値：開始時にちょうど10になるよう、基準を引いている。重みは、実装のあとの検査で調整する（仕様書3章）。 */
  function calcPressure(S) {
    const lean = ((S.aL + S.nL) / 2 + 100) / 2;
    const raw = 0.30 * lean + 0.25 * (100 - S.rel.us) / 2 + 0.20 * (100 - S.rel.cn) / 2 + 0.15 * S.opn + 0.10 * (100 - S.res) + 0.15 * S.quag;
    return Math.max(0, Math.round(raw - 40));
  }

  /* ---- 条件 ---- */
  function whenOk(S, w) {
    if (!w) return true;
    if (w.pMin != null && S.p < w.pMin) return false;
    if (w.pMax != null && S.p > w.pMax) return false;
    for (const k in (w.min || {})) if (S[k] < w.min[k]) return false;
    for (const k in (w.max || {})) if (S[k] > w.max[k]) return false;
    for (const k in (w.relMin || {})) if (S.rel[k] < w.relMin[k]) return false;
    for (const f of (w.flags || [])) if (!S.flags[f]) return false;
    for (const f of (w.notFlags || [])) if (S.flags[f]) return false;
    return true;
  }
  // 財政が足りないと選べない選択肢：財政を大きく減らす（6以上）選択肢は、財政がそれ以上ないと選べない。ただし、史実の道（hist）の選択肢は、国債などでまかなわれたものとして、いつでも選べる
  function finCost(ch) {
    const f = (r) => -((r && r.fx && r.fx.fin) || 0);
    return ch.check ? Math.max(f(ch.win), f(ch.lose)) : f(ch);
  }
  function choiceGate(ch) {
    const c = finCost(ch);
    if (ch.hist || c < 6 || (ch.gate || []).some((x) => x.stat === 'fin')) return ch.gate;
    return (ch.gate || []).concat([{ stat: 'fin', min: c, reason: '財政が足りず、選べない' }]);
  }
  // 統帥権の仕組み：軍の力や統制力が足りないと、選べない選択肢がある
  function gateFail(S, gate) {
    for (const c of (gate || [])) {
      if (c.min != null && S[c.stat] < c.min) return c.reason;
      if (c.max != null && S[c.stat] > c.max) return c.reason;
    }
    return null;
  }

  /* ---- 期の進行 ---- */
  function startPeriod(S, idx) {
    S.p = idx;
    S.queue = DATA_EVENTS.filter((e) => e.kind === 'fixed' && e.p === idx)
      .map((e, i) => ({ id: e.id, d: e.date, i })).sort((a, b) => (a.d < b.d ? -1 : a.d > b.d ? 1 : a.i - b.i)).map((x) => x.id);
    S.drawnTried = false;
    S.cur = null;
    S.phase = 'policy';
  }
  function drawEvent(S) {
    const pool = DATA_EVENTS.filter((e) => e.kind === 'draw' && !(e.once && S.done[e.id]) && !(S.cd[e.id] && S.p < S.cd[e.id]) && whenOk(S, e.when));
    if (!pool.length || !R.chance(0.6)) return null;
    return R.weighted(pool, (e) => e.weight || 1).id;
  }
  function advance(S) {
    for (;;) {
      while (S.queue.length) {
        const id = S.queue.shift();
        const ev = EV[id];
        if (!ev || !whenOk(S, ev.when) || (ev.once && S.done[id])) continue;
        S.cur = id; S.phase = 'event'; return;
      }
      if (!S.drawnTried) {
        S.drawnTried = true;
        const id = drawEvent(S);
        if (id) S.queue.push(id);
        continue;
      }
      return endPeriod(S);
    }
  }
  /* 値が限界に達したときの代償（毎期の終わりに。設計値。仕様書23章）。史実の道の、事件の起き方を変えないよう、開戦圧力に効く値（軍の傾き）への影響は、最小限にしている */
  const HOT_ECO = 75, BUST_ECO = 85, BUST_CHANCE = 0.3;
  const hot = (S) => S.eco >= HOT_ECO && !S.flags.china_war && !S.flags.war_us;
  const LIMITS = [
    { w: (S) => S.eco <= 5, fx: { fin: -2, life: -2 }, msg: '景気が底をついている：毎期、財政と暮らしが傷つく。' },
    { w: (S) => S.life <= 5, fx: { par: -2 }, msg: '暮らしが限界に達している：毎期、政党への信頼が下がる。' },
    { w: (S) => S.par <= 5, fx: { ctl: -1, crt: -1 }, msg: '' },
    { w: (S) => S.opn >= 90, fx: { ctl: -2 }, msg: '世論が熱狂している：政府は、世論に引きずられ、軍を抑えにくくなる。' },
    { w: (S) => S.aP <= 10 || S.nP <= 10, fx: { opn: 3, grudge: 2 }, msg: '軍が弱体化している：国防への不安が高まり、軍の不満が積もる。' },
    { w: (S) => S.ctl <= 0, fx: { crt: -2 }, msg: '' },
    { w: (S) => S.crt <= 10, fx: { par: -1 }, msg: '' },
    { w: (S) => S.rel.us <= -60, fx: { res: -2 }, msg: '米国との関係が、極度に悪い：資源の確保が、難しくなる。' },
    { w: (S) => S.rel.uk <= -60, fx: { res: -1 }, msg: '英国との関係が、極度に悪い：資源の確保が、難しくなる。' },
    { w: (S) => S.rel.cn <= -90, fx: { fin: -1 }, msg: '中国との関係が、極度に悪い：中国市場を失い、財政が傷つく。' },
    { w: (S) => S.rel.su <= -60, fx: { mil: 1 }, msg: '' },
    // 景気の過熱（設計値。仕様書25章）：物価が上がり、暮らしが苦しくなる。戦時の軍需による押し上げは、別の仕組み（統制と物資不足）で扱うので、ここには含めない
    { w: (S) => hot(S) && S.eco < BUST_ECO, fx: { life: -1 }, msg: '景気が過熱している：物価が上がり、暮らしが苦しくなる。このままでは、反動が来る。' },
    { w: (S) => hot(S) && S.eco >= BUST_ECO, fx: { life: -1 }, msg: '景気が過熱しすぎている：物価の上昇が続き、反動の恐慌が、いつ起きてもおかしくない。' },
  ];
  function applyLimits(S) { LIMITS.forEach((l) => { if (l.w(S)) addFx(S, l.fx); }); }
  /* 景気・生活が高いことの見返り（毎期。設計値。仕様書24章）。昭和恐慌と農村の窮乏は、青年将校や右翼の不満の背景だった。暮らしが安定していれば、その動きは広がりにくい */
  const BONUSES = [
    { w: (S) => S.eco >= 60, fx: { fin: 2, par: 1 }, msg: '景気が好調：毎期、財政が潤い、政党への信頼が高まる。' },
    { w: (S) => S.life >= 60, fx: { grudge: -1, ctl: 1 }, msg: '暮らしが安定している：軍や右翼の不満が積もりにくく、政府は、軍を抑えやすい。' },
  ];
  function applyBonuses(S) {
    BONUSES.forEach((b) => { if (b.w(S)) addFx(S, b.fx); });
    if (S.life >= 60) { if (S.aL > 0) S.aL -= 1; if (S.nL > 0) S.nL -= 1; }          // 軍の傾きが、強硬になりにくい
    if (S.eco >= 60 && S.life >= 60 && S.opn > 35) S.opn -= 2;                         // 景気と暮らしがよいと、世論は、熱狂しにくい
  }
  // いま働いている代償の説明（画面に出す。隠れた値の限界は、出さない）
  function limitMsgs(S) {
    const a = S.fin <= 0 ? [{ t: '財政が尽きている：毎期、生活と政党への信頼が下がる（緊縮財政で、立て直せる）。', good: false }] : [];
    // 軍の不満の度合い（数字は出さない。段階を、言葉で）
    const gr = S.grudge;
    if (gr >= 26) a.push({ t: '軍の不満が、極めて高い：政府を倒そうとする動きが、現実味を帯びている。', good: false });
    else if (gr >= 16) a.push({ t: '軍の不満が、高まっている：政府への反発が、強まっている。', good: false });
    else if (gr >= 8) a.push({ t: '軍の内部に、不満がくすぶっている。', good: false });
    if (S.bust === S.p) a.unshift({ t: '反動恐慌が起きた：過熱した景気が急に冷え込み、財政と暮らしが傷ついた。', good: false });
    return a.concat(LIMITS.filter((l) => l.msg && l.w(S)).map((l) => ({ t: l.msg, good: false })), BONUSES.filter((b) => b.w(S)).map((b) => ({ t: b.msg, good: true })));
  }
  function endPeriod(S) {
    // 毎期の自然な動き（設計値。仕様書17章）。値が上限・下限に張りつかないようにするための、平均への戻りを含む
    S.life = S.life + Math.round((S.eco - 50) / 20);          // 景気が暮らしに響く
    if (S.life < 35) S.par -= 1;                              // 暮らしが苦しいと、政党への不信が積もる
    // 財政：景気が支え、軍事費の比率が重くのしかかる。ただし、戦時の臨時軍事費は、国債でまかなわれたので、一般の財政への負担は、毎期 2 までとする
    S.fin += Math.round((S.eco - 40) / 8) - Math.min(2, Math.round((S.mil - 40) / 15));
    if (S.fin <= 0) { S.life -= 2; S.par -= 2; S.broke = (S.broke || 0) + 1; }   // 財政が尽きた期は、暮らしと政党への信頼が、傷つく（財政の破綻の代償。仕様書22章）
    applyLimits(S);
    // 戦時の景気と暮らし（設計値。仕様書24章）：軍需で景気は押し上げられる（1943年まで）が、統制と物資不足で、暮らしは苦しくなる。暮らしは、底を打つと、ある程度、持ちこたえる
    if (S.life < 30) S.life += Math.round((30 - S.life) / 12);
    if (S.flags.china_war) S.life -= 1;
    if (S.flags.war_us) S.life -= 1;
    if (S.home >= 45) S.life -= 1;
    if (S.flags.war_us && S.stam < 30) { S.life -= 1; S.eco -= 2; }
    if (S.flags.china_war && S.p <= 43) S.eco += 2;
    applyBonuses(S);
    // 過熱しすぎた景気は、反動の恐慌を起こすことがある（1920年の反動恐慌のように。設計値。仕様書25章）。次の期の画面に、知らせる
    if (hot(S) && S.eco >= BUST_ECO && R.chance(BUST_CHANCE)) { S.eco -= 25; S.fin -= 5; S.life -= 4; S.bust = S.p + 1; }
    // 軍事費の比率（帝国書院の統計表に合わせた、設計値。仕様書21章）：日中戦争で臨時軍事費が膨らみ、太平洋戦争でさらに膨らむが、国家財政に占める比率は、8割台で頭打ちになる
    if (S.flags.china_war && S.mil < 75) S.mil += 2;
    if (S.flags.war_us) S.mil += 1;
    if (S.mil > 78) S.mil -= Math.round((S.mil - 78) / 3);
    S.eco += Math.round((50 - S.eco) / 25);                   // 景気は、ゆっくり平均へ戻る
    if (S.flags.china_war) S.quag += 4;                       // 日中戦争が続くと、戦いは、泥沼になっていく（泥沼度。画面には出さない）
    if (S.flags.war_us) {                                     // 戦時の、毎期の消耗（設計値。仕様書19章）
      S.war -= 3 + (S.stam < 30 ? 2 : 0);                    // 戦局は、少しずつ悪化し、継戦力が尽きると、さらに悪化する
      S.stam -= 4;
      S.resist -= Math.round(S.home / 30);                   // 本土の被害が重なると、降伏への抵抗は、弱まる
    }
    // 軍の不満の積み重ね（隠れた値。仕様書21章）：軍の傾き・協調や軍縮の方針・良い対米関係が、軍と右翼の不満をためる。毎期、少し冷める
    S.grudge += Math.round(Math.max(0, (S.aL + S.nL) / 2) / 10) + (S.policyLast === 'coop' || S.policyLast === 'disarm' ? 2 : 0) + (S.rel.us > 40 ? 1 : 0) - 2;
    S.opn -= Math.round((S.opn - 35) / 10);                   // 世論の熱は、冷めていく
    S.aL -= Math.round(S.aL / 12); S.nL -= Math.round(S.nL / 12);      // 軍の傾きも、放っておけば、少しずつ戻る
    normalize(S);
    S.prs = calcPressure(S);
    if (S.p === 0) S.snap0 = { us: S.rel.us };                // ワシントン会議の直後の対米関係（終了時の検査で、あとの低下を測る）
    if (S.p >= LAST) return finish(S);
    startPeriod(S, S.p + 1);
  }
  /* ---- 結末の判定（全員が1945年まで進み、そこで判定する。仕様書2章） ---- */
  function judge(S) {
    const f = S.flags;
    let id;
    if (f.war_us) id = f.early_peace ? 'E03' : (f.honto_kessen || !f.accepted) ? 'E02' : 'E01';
    else if (f.coup_success) id = 'E10';
    else if (f.north_attack) id = 'E09';
    else if (f.ally_join) id = 'E08';
    else if (f.china_war) id = f.china_settled ? 'E05' : 'E04';
    else if (f.manchu_war) id = 'E06';
    else id = 'E07';
    const e = DATA_ENDINGS.find((x) => x.id === id);
    // タグ：体制と、記録（被害を、評価や得点にはしない。起きたことを、事実として記す）
    const tags = [];
    tags.push(f.party_keep ? '政党政治：新体制のなかに存続' : f.yokusan ? '政党政治：解散（翼賛体制）' : '政党政治：存続');
    if (f.coup_success) tags.push('軍事政権（クーデターのあと）');
    if (S.broke >= 3) tags.push('財政が尽きた期：' + S.broke + '期');
    if (f.war_us) {
      const h = S.home;
      tags.push('本土が受けた被害：' + (h < 15 ? '小さい' : h < 45 ? '中程度' : h < 75 ? '大きい' : '極めて大きい'));
      if (f.add_conditions) tags.push('降伏：追加の条件を求めたため、決定が遅れた');
      if (f.potsdam_ignore) tags.push('ポツダム宣言：当初は、重く受け止めなかった');
      if (f.peace_soviet || f.peace_swiss || f.peace_cq || f.peace_seek) tags.push('終戦の模索：水面下の接触があった');
    }
    if (f.rumor_probe) tags.push('震災直後の流言：徹底した責任の追及を命じた');
    if (f.rumor_limited) tags.push('震災直後の流言：責任の追及は、限られた範囲にとどまった');
    if (f.nanjing_probe) tags.push('南京事件：徹底した事実の究明を求めた');
    if (f.nanjing_internal) tags.push('南京事件：調査は、軍の内部にとどまった');
    if (f.hiroshima_relief && f.nagasaki_relief) tags.push('原子爆弾の被害：救護と調査に、全力をあげた');
    if (f.civilians_first) tags.push('ソ連参戦：民間人の保護と引き揚げを優先した');
    return { id, name: e.name, desc: e.desc, tags };
  }
  function finish(S) {
    const checks = DATA_CHECKS.map((c) => ({ t: c.t, ok: !!c.f(S) }));      // 史実の方向と合っているかの確認（data/base.js）
    S.phase = 'ended';
    S.result = { checks, endLabel: P[LAST].label, title: DATA_MILESTONE.title, ending: judge(S) };
  }

  /* ---- 方針 ---- */
  function policies(S) {
    // 軍の不満が高いときに、協調外交・軍縮を選ぶと、さらに積もる。選ぶ前に、知らせる（数字は出さない）
    return DATA_POLICIES.map((p) => { const why = gateFail(S, p.gate); return { id: p.id, label: p.label, desc: p.desc + ((p.id === 'coop' || p.id === 'disarm') && S.grudge >= 10 ? '　※軍の不満が高い間は、さらに積もる' : ''), ok: !why, reason: why }; });
  }
  function doPolicy(S, id) {
    if (S.phase !== 'policy') return false;
    const p = DATA_POLICIES.find((x) => x.id === id);
    if (!p || gateFail(S, p.gate)) return false;
    S.prev = snap(S);                                  // チップの変化は、直前の1つの行動（方針・事件）による分を出す
    addFx(S, p.fx); addRel(S, p.rel);
    if (id === 'coop') S.coop++;
    S.policyLast = id;
    normalize(S);
    S.prs = calcPressure(S);
    advance(S);
    S.rc = R.calls();
    return true;
  }

  /* ---- 事件 ---- */
  function checkInfo(S, ch) {
    if (!ch.check) return null;
    const have = S[ch.check.stat], need = ch.check.dc, d = have - need;
    const label = d >= 10 ? '確実に勝てる' : d >= 3 ? '有利' : d >= -3 ? '互角' : d >= -10 ? '不利' : '勝ち目はない';
    return { label, stat: ch.check.stat };                // 統制力などの実数は、出さない（隠れた値）
  }
  const sum = (a, b) => { const o = Object.assign({}, a || {}); for (const k in (b || {})) o[k] = (o[k] || 0) + b[k]; return o; };
  // ボタンの予告に出す変化：事件そのものの影響（base・baseIf）も含める。結果の画面の数字と、食い違わないように
  function baseOf(S, ev) {
    let fx = ev.base, rel = ev.baseRel;
    (ev.baseIf || []).forEach((b) => { if (whenOk(S, b.when)) { fx = sum(fx, b.fx); rel = sum(rel, b.rel); } });
    return { fx, rel };
  }
  function currentEvent(S) {
    if (!S.cur) return null;
    const ev = EV[S.cur];
    const bs = baseOf(S, ev);
    return {
      id: ev.id, title: ev.title, cat: ev.cat, text: ev.text, solemn: !!ev.solemn, v: ev.v,
      choices: ev.choices.map((ch, i) => {
        const why = gateFail(S, choiceGate(ch));
        return { i, label: ch.label, ok: !why, reason: why, check: checkInfo(S, ch), fx: ev.solemn ? null : sum(bs.fx, ch.fx), rel: ev.solemn ? null : sum(bs.rel, ch.rel),
          win: ch.win ? sum(bs.fx, ch.win.fx) : null, lose: ch.lose ? sum(bs.fx, ch.lose.fx) : null };
      }),
    };
  }
  // 年代記に残す日付。固定の事件は、その月。条件つきの事件は、起きた期の範囲（正確な日は決まらないので、月は書かない）
  function periodShort(p) {
    const a = P[p].start, b = P[p].end, sy = a.slice(0, 4), ey = b.slice(0, 4), sm = +a.slice(5), em = +b.slice(5);
    return sy === ey ? sy + '年' + sm + '〜' + em + '月' : sy + '年' + sm + '月〜' + ey + '年' + em + '月';
  }
  const ymdOf = (S, ev) => ev.ymd || periodShort(S.p);
  function doChoice(S, idx) {
    if (S.phase !== 'event' || !S.cur) return false;
    const ev = EV[S.cur];
    const ch = ev.choices[idx];
    if (!ch || gateFail(S, choiceGate(ch))) return false;
    const before = snap(S);
    S.prev = before;
    // 事件そのものの影響（選択に関わらず起きる）
    addFx(S, ev.base); addRel(S, ev.baseRel); addFx(S, ev.war);      // war: 被害に関わる事件でも、戦時の値だけは、別に足す（画面の変化には、出さない）
    (ev.baseIf || []).forEach((b) => { if (whenOk(S, b.when)) { addFx(S, b.fx); addRel(S, b.rel); } });
    let res = ch, success = null;
    if (ch.check) {
      const roll = S[ch.check.stat] + R.int(-10, 10);
      success = roll >= ch.check.dc;
      res = success ? ch.win : ch.lose;
    }
    addFx(S, res.fx); addFx(S, res.war); addRel(S, res.rel);
    (res.flags || ch.flags || []).forEach((f) => { S.flags[f] = 1; });
    (res.clear || []).forEach((f) => { delete S.flags[f]; });
    if (ev.cab) S.cab = ev.cab;
    if (res.cab) S.cab = res.cab;
    normalize(S);
    S.prs = calcPressure(S);
    const text = res.chron || ch.chron || '';
    if (text) S.log.push({ ymd: ymdOf(S, ev), t: text, id: ev.id });
    S.done[ev.id] = 1;
    S.picks[ev.id] = idx;                                // 図鑑に記録する、選んだ分岐
    if (ev.cd) S.cd[ev.id] = S.p + ev.cd;
    const after = snap(S), deltas = {}, relDeltas = {};
    VIS.forEach((k) => { if (after[k] !== before[k]) deltas[k] = after[k] - before[k]; });
    RELS.forEach((k) => { if (after['rel_' + k] !== before['rel_' + k]) relDeltas[k] = after['rel_' + k] - before['rel_' + k]; });
    S.outcome = { id: ev.id, title: ev.title, choice: ch.label, success, text, solemn: !!ev.solemn,
      deltas: ev.solemn ? {} : deltas, relDeltas: ev.solemn ? {} : relDeltas,
      head: ch.head || ev.head, sub: ch.head ? (ch.sub || '') : ev.sub };
    S.cur = null;
    S.phase = 'result';
    S.rc = R.calls();
    return true;
  }
  function ack(S) {
    if (S.phase === 'result') { S.outcome = null; advance(S); }
    S.rc = R.calls();
  }

  /* ---- 表示用 ---- */
  // 期の見出し・導入文。起きていない出来事を書かないように、条件に合う別の版（data/periods_alt.js）があれば、そちらを使う
  function periodText(S) {
    const p = P[S.p], a = (p.alt || []).find((x) => whenOk(S, x.when));
    return { head: a ? a.head : p.head, sub: a ? a.sub : p.sub, intro: a ? a.intro : p.intro };
  }
  // 新聞の欄に出す見出し
  function news(S) {
    if (S.phase === 'policy') { const p = periodText(S); return { head: p.head, sub: p.sub, date: P[S.p].label }; }
    // fiction: 史実の事件ではなく、「起こりうる出来事」（創作）。新聞の欄に、その印を出す
    if (S.phase === 'event' && S.cur) { const ev = EV[S.cur]; return { head: ev.head, sub: ev.sub, date: ev.ymd || P[S.p].label, fiction: ev.kind === 'draw' || !!ev.alt }; }
    if (S.phase === 'result' && S.outcome) { const ev = EV[S.outcome.id]; return { head: S.outcome.head, sub: S.outcome.sub, date: ev.ymd || P[S.p].label, fiction: ev.kind === 'draw' || !!ev.alt }; }
    return { head: '', sub: '', date: '' };
  }
  // 元号：昭和は1926年12月25日から。1926年1〜11月は大正15年、12月は昭和元年とする
  function eraOf(y, m) {
    if (y < 1926 || (y === 1926 && m < 12)) return '大正' + (y - 1911);
    return '昭和' + (y - 1925 === 1 ? '元' : y - 1925);
  }
  // 日付の文の中の「1921年11月」「1922年4〜9月」を、和暦にする（例：1921年11月 → 大正10年11月）
  function eraDate(t) { return String(t || '').replace(/(\d{4})年(\d{1,2})?/g, (all, y, m) => eraOf(+y, m ? +m : 1) + '年' + (m || '')); }

  /* ---- 外部向けAPI ---- */
  function begin(seed) {
    R = RNG.make(seed);
    const st = DATA_START;
    const S = { ver: VER, seed: String(seed), p: 0, phase: 'policy', queue: [], cur: null, outcome: null, log: [], flags: {}, done: {}, cd: {},
      cab: Object.assign({}, st.cab), rel: Object.assign({}, st.rel), coop: 0, broke: 0, picks: {}, drawnTried: false, policyLast: null, prev: null, rc: 0, result: null, prs: 0 };
    VIS.concat(HID).forEach((k) => { S[k] = st[k]; });
    S.prs = calcPressure(S);
    startPeriod(S, 0);
    S.prev = snap(S);
    S.rc = R.calls();
    return S;
  }
  // 保存データの確かめ。壊れていたら例外を投げる（呼び出し側が、開始画面に戻す）。rc が巨大だと、乱数の空回しで固まるので、先に弾く。
  function attach(S) {
    const ok = S && S.ver === VER && typeof S.seed === 'string' && Number.isInteger(S.rc) && S.rc >= 0 && S.rc < 1e6 &&
      Array.isArray(S.queue) && Array.isArray(S.log) && S.flags && S.done && S.cd && S.rel && S.cab && S.picks && S.prev && Number.isInteger(S.p) && typeof S.coop === 'number' && P[S.p] &&
      ['policy', 'event', 'result', 'ended'].includes(S.phase) && (S.phase !== 'event' || EV[S.cur]) && (S.phase !== 'result' || (S.outcome && EV[S.outcome.id])) &&
      VIS.concat(HID).every((k) => typeof S[k] === 'number' && !isNaN(S[k])) && RELS.every((k) => typeof S.rel[k] === 'number');
    if (!ok) throw new Error('保存データが壊れている');
    R = RNG.make(S.seed, S.rc);
    return S;
  }
  // 史実の道を歩く bot 用：史実どおりの選択肢（無ければ、最初に選べるもの）
  function histChoice(S) {
    const ev = currentEvent(S);
    const h = ev.choices.find((c) => c.ok && EV[ev.id].choices[c.i].hist);
    return (h || ev.choices.find((c) => c.ok)).i;
  }

  // 経験からの予感：この期に起きる固定の事件のうち、以前に見たことのあるもの（図鑑に記録された事件）の題名。能力値には、効かない。
  function omens(S, seen) {
    if (!seen) return [];
    // 能力値（開戦圧力など）で起きるかが決まる事件と、被害に関わる事件は、予感に載せない（隠れた値を漏らさないため、被害を予告しないため）
    const statWhen = (w) => !!w && (Object.keys(w.min || {}).length || Object.keys(w.max || {}).length);
    return DATA_EVENTS.filter((e) => e.kind === 'fixed' && e.p === S.p && !e.alt && !e.solemn && !statWhen(e.when) && seen[e.id] && whenOk(S, e.when)).map((e) => e.title);
  }
  g.Engine = { limitMsgs, periodText, omens, judge, VIS, HID, RELS, begin, attach, doPolicy, doChoice, ack, policies, currentEvent, news, eraDate, calcPressure, histChoice, snap, LAST };
})(typeof window !== 'undefined' ? window : globalThis);
