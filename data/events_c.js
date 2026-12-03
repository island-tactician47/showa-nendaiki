/* 事件のデータ 第20〜31期（1931年10月〜1937年9月）。区切り2：日中戦争の始まりまで。
 * 書式と印の意味は data/events.js・events_b.js の先頭を見る。
 * 五・一五事件・二・二六事件・盧溝橋事件（日中戦争）は、開戦圧力（prs）の閾値で起きるかどうかが決まる（コインでは決めない）。閾値は、tools/verify.py の分布と、単独の選択の検査で決めた。
 * 満洲事変を避けた場合（manchu_averted）や、五・一五・二・二六が起きなかった場合の内容は、薄い（仕様書15・16章）。 */
(function (g) {
  const F = 'fixed';
  g.MAY15_PRS = 8;       // 五・一五事件が起きる、開戦圧力の閾値（tools/verify.py の分布と、単独の選択の検査で決めた。仕様書16章）
  g.FEB26_PRS = 12;       // 二・二六事件
  g.MARCO_PRS = 14;       // 盧溝橋事件（日中戦争）
  g.DATA_EVENTS.push(
    /* ===== 第20期 1931年10月〜1932年3月 ===== */
    { id: 'manchu_spread', kind: F, p: 20, date: '1931-11-19', ymd: '1931年11月', v: '△', cat: '軍事', title: '満洲での戦いの拡大',
      head: '関東軍、満洲の各地へ　連盟は撤兵を求める', sub: '政府の統制が問われる',
      when: { flags: ['manchu_war'] },
      text: '関東軍は、満洲の各地へ、行動を広げている。国際連盟は、日本の撤兵を求める動きを見せている。政府は、軍の行動を抑える手立てを、迫られている。',
      choices: [
        { label: '軍の行動の拡大を、黙認する', hist: true, fx: { aL: 3, opn: 4, ctl: -3, mil: 2 }, rel: { cn: -6, us: -3 }, flags: ['spread_condone'],
          chron: '関東軍は、満洲の各地へ行動を広げた。政府は、これを黙認した。' },
        { label: '拡大に歯止めをかける', check: { stat: 'ctl', dc: 62 },
          win: { fx: { ctl: 2, aL: 1, opn: -2 }, rel: { cn: -1 }, flags: ['spread_halt'], chron: '政府は、軍の行動の拡大に歯止めをかけ、関東軍は、動きを抑えた。' },
          lose: { fx: { ctl: -5, aL: 5, opn: 3 }, rel: { cn: -6 }, flags: ['spread_defied'], chron: '政府は、軍の行動の拡大に歯止めをかけようとしたが、関東軍は、従わなかった。' } },
      ] },
    { id: 'gold_ban_inukai', kind: F, p: 20, date: '1931-12-13', ymd: '1931年12月', v: '△', cat: '内政', title: '犬養内閣と、金輸出の再禁止',
      head: '犬養内閣が発足　金輸出を再び禁止へ', sub: '政友会内閣、不況対策に着手',
      text: '12月、若槻内閣は、内閣の足並みの乱れから総辞職し、政友会の犬養毅が組閣した。新内閣は、不況への対策として、金の輸出を再び禁止する運びとなった。',
      cab: { name: '犬養毅内閣', type: '政党（政友会）', pm: '犬養毅' },
      choices: [
        { label: '金の輸出を再び禁止し、景気の回復を図る', hist: true, fx: { eco: 6, fin: -2, life: 2, par: 1 }, flags: ['gold_ban'], chron: '犬養内閣は、金の輸出を再び禁止し、景気の回復を図った。' },
        { label: '金本位制を守り、緊縮を続ける', fx: { eco: -5, life: -3, par: -2 }, flags: ['gold_keep'], chron: '犬養内閣は、金本位制を守り、緊縮を続けた。' },
      ] },
    { id: 'shanghai1', kind: F, p: 20, date: '1932-01-28', ymd: '1932年1月', v: '△', cat: '軍事', title: '第1次上海事変',
      head: '上海で日中両軍が衝突　列国の目が集まる', sub: '拡大か、停戦か',
      when: { flags: ['manchu_war'] },
      text: '1月、上海で、日中両軍が衝突した。列国の目が、上海に集まっている。',
      choices: [
        { label: '拡大を避け、早期の停戦を探る', hist: true, fx: { opn: -1, ctl: 1, mil: 1 }, rel: { us: 2, uk: 2 }, flags: ['shanghai_truce'], chron: '政府は、上海での拡大を避け、停戦を探った。' },
        { label: '増援を送り、戦いを広げる', fx: { aL: 3, nL: 3, opn: 4, fin: -3, mil: 2 }, rel: { us: -4, uk: -4, cn: -6 }, flags: ['shanghai_wide'], chron: '政府は、上海に増援を送り、戦いを広げた。' },
      ] },
    { id: 'manchukuo', kind: F, p: 20, date: '1932-03-01', ymd: '1932年3月', v: '◎', cat: '外交', title: '満洲国の建国',
      head: '満洲国の建国を宣言　承認を求める声', sub: '列国は、傀儡と見る向きが多い',
      when: { flags: ['manchu_war'] },
      text: '3月1日、満洲国の建国が宣言された。陸軍は、日本政府の承認を求めている。連盟や列国には、満洲国を、日本の傀儡と見る向きが多い。',
      choices: [
        { label: '承認を急ぐ', fx: { aL: 3, opn: 4, ctl: -2 }, rel: { us: -4, uk: -3, cn: -6 }, flags: ['manchukuo_fast'], chron: '政府は、満洲国の承認を急ぐ姿勢を示した。' },
        { label: '承認には、慎重な姿勢をとる', hist: true, fx: { opn: -1, aL: 1 }, rel: { us: 1 }, flags: ['manchukuo_cautious'], chron: '政府は、満洲国の承認には、慎重な姿勢をとった。' },
      ] },

    /* ===== 第21期 1932年4月〜9月 ===== */
    { id: 'may15', kind: F, p: 21, date: '1932-05-15', ymd: '1932年5月', v: '◎', cat: '内政', title: '五・一五事件',
      head: '首相官邸を襲撃　犬養首相が暗殺される', sub: '海軍の青年将校ら',
      when: { min: { prs: g.MAY15_PRS } },
      base: { par: -6, ctl: -4, crt: -2 },
      text: '5月15日、海軍の青年将校らが首相官邸などを襲い、犬養毅首相が暗殺された。政党内閣は、重大な危機に立たされている。',
      choices: [
        { label: '憲政の常道に従い、政党の総裁による内閣を求める', fx: { par: 4, aL: 4, ctl: -3 }, flags: ['may15', 'succ_party'], chron: '5月15日、海軍の青年将校らが首相官邸などを襲い、犬養首相が暗殺された（五・一五事件）。政党の総裁による後継内閣を求める声があった。' },
        { label: '政党に限らない、挙国一致の内閣を認める', hist: true, fx: { par: -4, aL: -1, ctl: 1 }, flags: ['may15', 'succ_national'], chron: '5月15日、海軍の青年将校らが首相官邸などを襲い、犬養首相が暗殺された（五・一五事件）。政党に限らない、挙国一致の内閣が、後継となった。' },
      ] },
    { id: 'may15_averted', kind: F, alt: true, p: 21, date: '1932-05-15', ymd: '1932年5月', v: '△', cat: '内政', title: '青年将校らの動き、未遂に終わる',
      head: '海軍に不穏な動き　上層が事前に抑える', sub: '政党内閣は、持ちこたえる',
      when: { max: { prs: g.MAY15_PRS - 1 }, notFlags: ['may15'] },
      text: '海軍の青年将校の一部に、不穏な動きがあったが、憲兵と海軍の上層が事前に察知し、抑えた。犬養内閣は、政権を保っている。',
      choices: [{ label: '事態を見守る', hist: true, fx: { ctl: 3, crt: 1, par: 1 }, flags: ['may15_averted'], chron: '5月、海軍の青年将校の一部に不穏な動きがあったが、事前に抑えられた。犬養内閣は、政権を保った。' }] },
    { id: 'saito_cab', kind: F, p: 21, date: '1932-05-26', ymd: '1932年5月', v: '◎', cat: '内政', title: '斎藤実内閣の成立',
      head: '斎藤内閣が発足　政党内閣は、ここで途切れる', sub: '挙国一致の内閣',
      when: { flags: ['succ_national'] },
      text: '5月26日、海軍出身の斎藤実が、政党に限らない、挙国一致の内閣を組織した。政党内閣は、ここで途切れた。',
      cab: { name: '斎藤実内閣', type: '挙国一致（海軍出身）', pm: '斎藤実' },
      choices: [{ label: '組閣を見守る', hist: true, fx: { par: -2, ctl: 1 }, chron: '5月26日、斎藤実が、挙国一致の内閣を組織した。政党内閣は、ここで途切れた。' }] },
    { id: 'party_succ', kind: F, alt: true, p: 21, date: '1932-05-26', ymd: '1932年5月', v: '△', cat: '内政', title: '政党内閣の継続',
      head: '政党の総裁が組閣　軍の一部は強い不満', sub: '憲政の常道は、守られた',
      when: { flags: ['succ_party'] },
      text: '政党の総裁が、後継の首相として、内閣を組織した。軍の一部は、強い不満を示している。',
      cab: { name: '政友会内閣（後継）', type: '政党（政友会）', pm: '—' },
      choices: [{ label: '組閣を見守る', hist: true, fx: { par: 2, aL: 2 }, chron: '政党の総裁が、後継の首相として組閣した。軍の一部は、強い不満を示した。' }] },
    { id: 'manchukuo_recog', kind: F, p: 21, date: '1932-09-15', ymd: '1932年9月', v: '◎', cat: '外交', title: '日満議定書と、満洲国の承認',
      head: '日満議定書に調印　満洲国を承認', sub: '連盟の調査団の報告が近づく',
      when: { flags: ['manchu_war'] },
      text: '9月15日、日本は、日満議定書を結び、満洲国を承認する運びとなった。国際連盟の調査団の報告が、近く公表される見通しである。',
      choices: [
        { label: '満洲国を承認する', hist: true, fx: { aL: 3, opn: 5, ctl: -2, mil: 1 }, rel: { us: -5, uk: -4, cn: -8 }, flags: ['manchukuo_recog'], chron: '9月15日、日本は、日満議定書を結び、満洲国を承認した。' },
        { label: '承認を見送り、連盟の結論を待つ', fx: { aL: 4, opn: -2, ctl: -2 }, rel: { us: 2, uk: 2 }, flags: ['manchukuo_wait'], chron: '政府は、満洲国の承認を見送り、連盟の結論を待つ姿勢を示した。' },
      ] },

    /* ===== 第22期 1932年10月〜1933年3月 ===== */
    { id: 'lytton', kind: F, p: 22, date: '1932-10-02', ymd: '1932年10月', v: '△', cat: '外交', title: 'リットン報告書',
      head: '連盟の調査団、報告書を公表　日本の行動を厳しく批判', sub: '満洲の権益には、配慮も',
      when: { flags: ['manchu_war'] },
      text: '10月、国際連盟の調査団（リットン調査団）の報告書が公表された。日本の軍事行動を、自衛とは認めない内容である。一方で、満洲における日本の権益には、配慮を示している。',
      choices: [
        { label: '報告書を受け入れ、連盟の枠内で解決を探る', fx: { opn: -3, aL: 3, ctl: 1, par: 1 }, rel: { us: 5, uk: 4, cn: 2 }, flags: ['lytton_accept'], chron: '日本は、報告書を受け入れ、連盟の枠内での解決を探った。' },
        { label: '報告書に反発し、独自の立場を貫く', hist: true, fx: { opn: 5, aL: 2 }, rel: { us: -4, uk: -3 }, flags: ['lytton_reject'], chron: '日本は、報告書に反発し、独自の立場を貫く姿勢を示した。' },
      ] },
    { id: 'league_exit', kind: F, p: 22, date: '1933-03-27', ymd: '1933年3月', v: '◎', cat: '外交', title: '国際連盟からの脱退',
      head: '連盟総会が撤退勧告案を可決　日本は脱退へ', sub: '孤立の道か',
      when: { flags: ['manchu_war'] },
      text: '国際連盟の総会は、日本に満洲からの撤退を求める勧告案を可決した。日本は、連盟に、とどまるか、去るか、決断を迫られている。',
      choices: [
        { label: '連盟からの脱退を通告する', hist: true, fx: { opn: 6, aL: 3, par: -1 }, rel: { us: -6, uk: -5, cn: -3 }, flags: ['league_exit'], chron: '1933年3月、日本は、国際連盟からの脱退を通告した。' },
        { label: '連盟にとどまり、妥協の道を探る', fx: { opn: -4, aL: 4, ctl: -2, par: 1 }, rel: { us: 3, uk: 3 }, flags: ['league_stay'], chron: '日本は、連盟にとどまり、妥協の道を探った。' },
      ] },

    /* ===== 第23期 1933年4月〜9月 ===== */
    { id: 'tanggu', kind: F, p: 23, date: '1933-05-31', ymd: '1933年5月', v: '△', cat: '軍事', title: '塘沽停戦協定',
      head: '塘沽で停戦協定　華北に非武装の地帯', sub: '満洲の外へ、影響が及ぶ',
      when: { flags: ['manchu_war'] },
      text: '5月、塘沽で、日中両軍の停戦協定が結ばれる運びとなった。満洲の外にある華北は、日本の影響が強まりやすい地域になる。',
      choices: [
        { label: '停戦協定を結ぶ', hist: true, fx: { opn: 1, aL: 1 }, rel: { cn: -2 }, flags: ['tanggu'], chron: '5月、塘沽で、日中両軍の停戦協定が結ばれた。' },
        { label: '協定を拒み、華北への進出を続ける', fx: { aL: 4, opn: 3, fin: -2 }, rel: { cn: -8 }, flags: ['north_push'], chron: '日本は、停戦協定を拒み、華北への進出を続けた。' },
      ] },

    /* ===== 第24期 1933年10月〜1934年3月 ===== */
    { id: 'military_budget', kind: F, p: 24, date: '1933-12-20', ymd: '1933年12月', v: '△', cat: '内政', title: '軍事予算の増額',
      head: '景気は上向く　陸海軍が予算の大幅増を要求', sub: '国債の発行が重なる',
      text: '金輸出の再禁止のあと、景気は持ち直しつつある。蔵相は、国債の発行で財政を支えてきたが、陸海軍は、予算の大幅な増額を求めている。',
      choices: [
        { label: '軍事予算を、大幅に認める', hist: true, fx: { mil: 4, eco: 3, aP: 3, nP: 3, fin: -4, aL: -1, nL: -1 }, flags: ['mil_big'], chron: '政府は、陸海軍の予算を、大幅に認めた。' },
        { label: '軍事予算を、抑える', fx: { mil: -2, eco: 1, aL: 3, nL: 3, ctl: -3, fin: 1 }, flags: ['mil_hold'], chron: '政府は、陸海軍の予算の増額を、抑えた。' },
      ] },

    /* ===== 第25期 1934年4月〜9月 ===== */
    { id: 'okada_cab', kind: F, p: 25, date: '1934-07-08', ymd: '1934年7月', v: '◎', cat: '内政', title: '岡田啓介内閣の成立',
      head: '斎藤内閣が総辞職　岡田啓介が組閣', sub: '海軍出身の首相が、再び',
      when: { flags: ['succ_national'] },
      text: '7月8日、海軍出身の岡田啓介が、挙国一致の内閣を組織した。',
      cab: { name: '岡田啓介内閣', type: '挙国一致（海軍出身）', pm: '岡田啓介' },
      choices: [{ label: '組閣を見守る', hist: true, fx: { par: -1, ctl: 1 }, chron: '7月8日、岡田啓介が、挙国一致の内閣を組織した。' }] },
    { id: 'party_hold', kind: F, alt: true, p: 25, date: '1934-07-08', ymd: '1934年7月', v: '△', cat: '内政', title: '政党内閣の持久',
      head: '政党内閣が持ちこたえる　軍との緊張は続く', sub: '議会は、予算と軍の要求の間で',
      when: { notFlags: ['succ_national'] },
      text: '政党内閣は、軍との緊張が続く中で、政権を保っている。議会は、予算と、軍の要求の間で、揺れている。',
      choices: [{ label: '情勢を見守る', hist: true, fx: { par: 1, aL: 1 }, chron: '政党内閣は、軍との緊張の中で、政権を保った。' }] },

    /* ===== 第26期 1934年10月〜1935年3月 ===== */
    { id: 'wash_denounce', kind: F, p: 26, date: '1934-12-29', ymd: '1934年12月', v: '△', cat: '外交', title: 'ワシントン海軍軍縮条約の廃棄',
      head: '軍縮条約の廃棄を通告へ　期限は1936年末', sub: '海軍内にも継続を求める声',
      text: '12月、政府は、ワシントン海軍軍縮条約の廃棄を、米国などに通告する運びとなった。条約の期限は、1936年末に切れる。海軍の内部には、条約の継続を主張する声もある。',
      choices: [
        { label: '廃棄を通告する', hist: true, fx: { nP: 3, mil: 2, nL: -2, fin: -2 }, rel: { us: -6, uk: -5 }, flags: ['wash_denounce'], chron: '12月、日本は、ワシントン海軍軍縮条約の廃棄を通告した。' },
        { label: '条約の継続を探る', fx: { nL: 4, ctl: -2 }, rel: { us: 2, uk: 2 }, flags: ['wash_keep'], chron: '日本は、ワシントン海軍軍縮条約の継続を探った。' },
      ] },
    { id: 'organ_theory', kind: F, p: 26, date: '1935-02-18', ymd: '1935年2月', v: '△', cat: '内政', title: '天皇機関説をめぐる攻撃',
      head: '憲法学説を貴族院で攻撃　軍と右翼が同調', sub: '「国体」をめぐる議論が過熱',
      text: '2月、貴族院で、憲法学者の美濃部達吉の学説（天皇機関説）が、国体に反するとして攻撃された。軍と右翼が、これに同調している。政府は、どう対応するのか。',
      choices: [
        { label: '攻撃に同調し、国体を明らかにする声明を出す', hist: true, fx: { aL: 3, opn: 3, ctl: -2, par: -3, crt: 1 }, flags: ['organ_attack'], chron: '政府は、天皇機関説への攻撃に同調し、国体を明らかにする声明を出した。' },
        { label: '学問の自由に配慮し、学説を擁護する', fx: { opn: -2, ctl: -1, aL: 4, par: 1 }, flags: ['organ_defend'], chron: '政府は、学問の自由に配慮し、学説を擁護しようとした。' },
      ] },

    /* ===== 第27期 1935年4月〜9月 ===== */
    { id: 'north_china', kind: F, p: 27, date: '1935-06-10', ymd: '1935年6月', v: '△', cat: '軍事', title: '華北での交渉',
      head: '華北で現地の日本軍が交渉　中国側の撤退を要求', sub: '政府の方針との食い違い',
      when: { flags: ['manchu_war'] },
      text: '6月、華北で、現地の日本軍が、中国側に、軍の撤退などを求める交渉を進めた。政府の方針と、現地の軍の行動は、必ずしも一致していない。',
      choices: [
        { label: '現地の軍の交渉を、後から認める', hist: true, fx: { aL: 3, opn: 3, ctl: -3 }, rel: { cn: -6 }, flags: ['north_china_condone'], chron: '政府は、華北での現地の軍の交渉を、後から認めた。' },
        { label: '政府の方針に沿った交渉に、改めさせる', check: { stat: 'ctl', dc: 60 },
          win: { fx: { ctl: 2, aL: 1 }, rel: { cn: -1 }, flags: ['north_china_control'], chron: '政府は、現地の軍の交渉を、政府の方針に沿ったものに改めさせた。' },
          lose: { fx: { ctl: -4, aL: 4, opn: 2 }, rel: { cn: -6 }, flags: ['north_china_defied'], chron: '政府は、現地の軍の交渉を改めさせようとしたが、従われなかった。' } },
      ] },

    /* ===== 第28期 1935年10月〜1936年3月 ===== */
    { id: 'london2', kind: F, p: 28, date: '1936-01-15', ymd: '1936年1月', v: '△', cat: '外交', title: '第2次ロンドン海軍軍縮会議',
      head: '海軍軍縮会議で、日本の主張は通らず　脱退も議論に', sub: '条約の枠組みが失われる',
      text: '1936年1月、第2次ロンドン海軍軍縮会議で、日本は、各国と同じ水準の保有を求めたが、認められなかった。会議からの脱退が、議論されている。',
      choices: [
        { label: '会議から脱退する', hist: true, fx: { nP: 3, mil: 2, nL: -2, opn: 3, fin: -2 }, rel: { us: -5, uk: -5 }, flags: ['london2_exit'], chron: '1936年1月、日本は、第2次ロンドン海軍軍縮会議から脱退した。' },
        { label: '会議にとどまり、妥協を探る', fx: { nL: 4, ctl: -2 }, rel: { us: 2, uk: 2 }, flags: ['london2_stay'], chron: '日本は、会議にとどまり、妥協を探った。' },
      ] },
    { id: 'feb26', kind: F, p: 28, date: '1936-02-26', ymd: '1936年2月', v: '◎', cat: '内政', title: '二・二六事件',
      head: '雪の帝都で兵が蜂起　政府中枢の一帯を占拠', sub: '皇道派の青年将校ら',
      when: { min: { prs: g.FEB26_PRS } },
      base: { par: -4, ctl: -4, crt: -2 },
      text: '2月26日の未明、雪の降る帝都で、皇道派の青年将校らが、兵を率いて、政府要人らを襲撃し、複数の要人が命を落とした。政府中枢の一帯は、占拠された。',
      choices: [
        { label: '断固として、鎮圧する', hist: true, fx: { ctl: 3, aL: -1, crt: 3, par: -1 }, flags: ['feb26', 'suppressed'],
          chron: '2月26日、皇道派の青年将校らが蜂起し、政府要人らを襲撃した（二・二六事件）。反乱は、鎮圧された。' },
        { label: '反乱将校らの主張に、耳を傾ける', fx: { ctl: -6, aL: 6, crt: -4 }, flags: ['feb26', 'compromised'],
          chron: '2月26日、皇道派の青年将校らが蜂起し、政府要人らを襲撃した（二・二六事件）。政府は、反乱将校らの主張に耳を傾けた。' },
      ] },
    { id: 'feb26_averted', kind: F, alt: true, p: 28, date: '1936-02-26', ymd: '1936年2月', v: '△', cat: '内政', title: '青年将校らの動き、未遂に終わる',
      head: '陸軍に不穏な動き　上層が人事で抑える', sub: '軍の発言力は、なお増している',
      when: { max: { prs: g.FEB26_PRS - 1 }, notFlags: ['feb26'] },
      text: '陸軍の青年将校らの動きは、軍の上層が事前に察知し、人事の異動で抑えられた。ただし、軍の発言力は、増している。',
      choices: [{ label: '事態を見守る', hist: true, fx: { ctl: 3, aL: -2 }, flags: ['feb26_averted'], chron: '陸軍の青年将校らの不穏な動きは、軍の上層が人事の異動で抑えた。' }] },
    { id: 'hirota_cab', kind: F, p: 28, date: '1936-03-09', ymd: '1936年3月', v: '◎', cat: '内政', title: '広田弘毅内閣の成立',
      head: '広田内閣が発足　事件のあとの組閣', sub: '軍の発言力が強まる',
      when: { flags: ['feb26'] },
      text: '事件の収拾のあと、3月、広田弘毅が組閣した。陸軍は、内閣に、軍の意向を強く反映させようとしている。',
      cab: { name: '広田弘毅内閣', type: '挙国一致（外務省出身）', pm: '広田弘毅' },
      choices: [{ label: '組閣を見守る', hist: true, fx: { par: -2, ctl: -2 }, chron: '3月、広田弘毅が組閣した。' }] },
    { id: 'okada_cont', kind: F, alt: true, p: 28, date: '1936-03-09', ymd: '1936年3月', v: '△', cat: '内政', title: '内閣の継続',
      head: '内閣は事件を防ぎ、政権を保つ', sub: '軍との関係は、なお緊張',
      when: { flags: ['feb26_averted'] },
      text: '内閣は、事件を未然に防ぎ、政権を保っている。ただし、軍との関係は、緊張が続いている。',
      choices: [{ label: '情勢を見守る', hist: true, fx: { par: 1, ctl: 1 }, chron: '内閣は、軍との緊張が続くなか、政権を保った。' }] },

    /* ===== 第29期 1936年4月〜9月 ===== */
    { id: 'gunbu_rev', kind: F, p: 29, date: '1936-05-18', ymd: '1936年5月', v: '◎', cat: '内政', title: '軍部大臣現役武官制の復活',
      head: '軍部大臣を、現役の大将・中将に限る制度が復活', sub: '内閣の死活を、軍が握る',
      when: { flags: ['feb26'] },
      text: '5月、陸軍は、軍部大臣を、現役の大将・中将に限る制度の復活を、求めている。この制度のもとでは、軍が大臣を出さなければ、内閣は成り立たない。',
      choices: [
        { label: '制度の復活を認める', hist: true, fx: { aP: 3, nP: 2, ctl: -5, par: -3, aL: 2 }, flags: ['gunbu_rev'], chron: '5月、軍部大臣現役武官制が復活した。' },
        { label: '制度の復活を拒む', check: { stat: 'ctl', dc: 58 },
          win: { fx: { ctl: 2, aL: 2 }, flags: ['gunbu_denied'], chron: '政府は、軍部大臣現役武官制の復活を拒んだ。' },
          lose: { fx: { ctl: -6, aL: 4, par: -2 }, flags: ['gunbu_rev'], chron: '政府は、制度の復活を拒もうとしたが、陸軍に押し切られ、軍部大臣現役武官制が復活した。' } },
      ] },
    { id: 'national_policy', kind: F, p: 29, date: '1936-08-07', ymd: '1936年8月', v: '△', cat: '外交', title: '国策の基準',
      head: '五相会議、国策の基準を議論　北は守り、南へ進むか', sub: '陸軍は北、海軍は南を重んじる',
      text: '8月、首相・外相・陸相・海相・蔵相の五人の大臣が集まり、国策の基準を決めようとしている。陸軍は、北方のソ連への備えを、海軍は、南方への進出を、それぞれ重んじている。',
      choices: [
        { label: '国策の基準を定める（北方は守り、南方へ進む。軍備も拡充する）', hist: true, fx: { aL: 3, nL: 3, mil: 1, fin: -3, aP: 2, nP: 2 }, flags: ['kokusaku36'], chron: '8月、五相会議は、北方を守り南方へ進む方針と、軍備の拡充を含む、国策の基準を決めた。' },
        { label: '基準は定めず、陸海軍の調整にとどめる', fx: { ctl: -2, aL: 1, nL: 1 }, flags: ['no_kokusaku'], chron: '政府は、国策の基準を定めず、陸海軍の調整にとどめた。' },
      ] },

    /* ===== 第30期 1936年10月〜1937年3月 ===== */
    { id: 'anticomintern', kind: F, p: 30, date: '1936-11-25', ymd: '1936年11月', v: '◎', cat: '外交', title: '日独防共協定',
      head: '日独、防共協定に調印へ　ソ連との関係は冷え込む', sub: '国際関係の組み替わり',
      text: '11月、日本とドイツは、共産主義の国際組織に対抗する協定に、調印する運びとなった。ソ連との関係は、さらに冷え込むとみられる。',
      choices: [
        { label: '調印する', hist: true, fx: { aL: 2, opn: 2 }, rel: { su: -8, us: -2, uk: -3 }, flags: ['anticomintern'], chron: '11月、日本は、ドイツと、日独防共協定に調印した。' },
        { label: '調印を見送る', fx: { aL: 2, ctl: -1 }, rel: { su: 1 }, flags: ['no_anticomintern'], chron: '日本は、ドイツとの防共協定への調印を見送った。' },
      ] },
    { id: 'hayashi_cab', kind: F, p: 30, date: '1937-02-02', ymd: '1937年2月', v: '△', cat: '内政', title: '林銑十郎内閣',
      head: '広田内閣が総辞職　陸軍出身の林銑十郎が組閣', sub: '短命の見方も',
      when: { flags: ['feb26'] },
      text: '1937年2月、広田内閣は総辞職し、陸軍出身の林銑十郎が組閣した。',
      cab: { name: '林銑十郎内閣', type: '軍人（陸軍出身）', pm: '林銑十郎' },
      choices: [{ label: '組閣を見守る', hist: true, fx: { par: -2, ctl: -1 }, chron: '1937年2月、広田内閣が総辞職し、陸軍出身の林銑十郎が組閣した。' }] },

    /* ===== 第31期 1937年4月〜9月：日中戦争の始まり ===== */
    { id: 'konoe1', kind: F, p: 31, date: '1937-06-04', ymd: '1937年6月', v: '△', cat: '内政', title: '第1次近衛文麿内閣',
      head: '林内閣が短命に終わる　人気の近衛文麿が組閣', sub: '公家出身、国民の期待',
      when: { flags: ['feb26'] },
      text: '6月、林内閣は短命に終わり、公家出身で、国民の人気が高い、近衛文麿が組閣した。',
      cab: { name: '第1次近衛文麿内閣', type: '挙国一致（公家出身）', pm: '近衛文麿' },
      choices: [{ label: '組閣を見守る', hist: true, fx: { par: -1, opn: 2 }, chron: '6月、林内閣が総辞職し、近衛文麿が組閣した。' }] },
    { id: 'marco_polo', kind: F, p: 31, date: '1937-07-07', ymd: '1937年7月', v: '◎', cat: '軍事', title: '盧溝橋事件',
      head: '北京郊外の盧溝橋で、日中両軍が衝突', sub: '現地では、停戦の交渉も',
      when: { min: { prs: g.MARCO_PRS } },
      text: '7月7日の夜、北京郊外の盧溝橋で、日中両軍の衝突が起きた。現地では、停戦の交渉が進んでいるが、陸軍の内部には、この機会に、中国に打撃を与えるべきだという声も強い。',
      choices: [
        { label: '不拡大を掲げつつ、増派を決める', hist: true, fx: { aL: 4, opn: 5, ctl: -3, fin: -2, mil: 12 }, rel: { cn: -8, us: -3 }, flags: ['china_war', 'reinforce'],
          chron: '7月7日、盧溝橋で日中両軍が衝突した（盧溝橋事件）。政府は、不拡大を掲げながら、増派を決めた。' },
        { label: '不拡大を貫き、現地での停戦を急ぐ', check: { stat: 'ctl', dc: 64 },
          win: { fx: { ctl: 2, aL: 2, opn: -2 }, rel: { cn: -2 }, flags: ['china_local'], chron: '7月7日、盧溝橋で日中両軍が衝突した（盧溝橋事件）。政府は、不拡大を貫き、現地での停戦を急がせ、衝突は、現地で収まった。' },
          lose: { fx: { ctl: -6, aL: 6, opn: 4, mil: 12 }, rel: { cn: -8 }, flags: ['china_war', 'reinforce_forced'], chron: '7月7日、盧溝橋で日中両軍が衝突した（盧溝橋事件）。政府は不拡大を貫こうとしたが、軍に押し切られ、増派を認めた。' } },
        { label: '中国に打撃を与えるため、大規模に派兵する', fx: { aL: 6, opn: 8, ctl: -6, fin: -4, mil: 14 }, rel: { cn: -12, us: -6 }, flags: ['china_war', 'full_escalate'],
          chron: '7月7日、盧溝橋で日中両軍が衝突した（盧溝橋事件）。政府は、中国に打撃を与えるため、大規模な派兵を決めた。' },
      ] },
    { id: 'marco_averted', kind: F, alt: true, p: 31, date: '1937-07-07', ymd: '1937年7月', v: '△', cat: '軍事', title: '現地の衝突、収まる',
      head: '北京郊外で衝突　現地で、速やかに収まる', sub: '日中の話し合いが続く',
      when: { max: { prs: g.MARCO_PRS - 1 }, notFlags: ['china_war'] },
      text: '北京郊外で、日中両軍の小さな衝突があったが、現地の話し合いで、速やかに収まった。',
      choices: [{ label: '事態を見守る', hist: true, fx: { ctl: 2, aL: -1 }, rel: { cn: 2 }, flags: ['china_averted'], chron: '7月、北京郊外で日中両軍の小さな衝突があったが、現地の話し合いで、収まった。' }] },
    { id: 'shanghai2', kind: F, p: 31, date: '1937-08-13', ymd: '1937年8月', v: '◎', cat: '軍事', title: '第2次上海事変',
      head: '上海でも日中両軍が衝突　戦いは華中へ', sub: '全面戦争の様相',
      when: { flags: ['china_war'] },
      text: '8月、上海でも、日中両軍が衝突し、戦いは、華中へも広がった。',
      choices: [
        { label: '戦いの拡大を、追認する', hist: true, fx: { aL: 3, nL: 3, opn: 4, fin: -3, mil: 6 }, rel: { cn: -6, us: -4, uk: -4 }, flags: ['shanghai2_condone'], chron: '8月、上海でも日中両軍が衝突し、戦いは華中へ広がった（第2次上海事変）。政府は、戦いの拡大を追認した。' },
        { label: '拡大を抑え、早期の収拾を図る', check: { stat: 'ctl', dc: 62 },
          win: { fx: { ctl: 2, aL: 1, opn: -2 }, rel: { cn: -2, us: 1 }, flags: ['shanghai2_limited'], chron: '8月、上海でも日中両軍が衝突した（第2次上海事変）。政府は、拡大を抑え、早期の収拾を図った。' },
          lose: { fx: { ctl: -5, aL: 5, opn: 4 }, rel: { cn: -6, us: -3 }, flags: ['shanghai2_wide'], chron: '8月、上海でも日中両軍が衝突し、戦いは華中へ広がった（第2次上海事変）。政府は、拡大を抑えようとしたが、軍は従わなかった。' } },
      ] },

    /* ===== 条件つきの事件（この区切りで足したもの） ===== */
    { id: 'faction_strife', kind: 'draw', v: '△', cat: '軍事', title: '陸軍内部の派閥の対立', weight: 5, cd: 3,
      when: { pMin: 25, pMax: 31, min: { aL: 12 } },
      head: '陸軍内部で派閥の対立　人事をめぐる争い', sub: '統制か、直接行動か',
      text: '陸軍の内部で、人事や、国の進む方向をめぐる派閥の対立が、表に出ている。',
      choices: [
        { label: '人事に介入して、調停する', check: { stat: 'ctl', dc: 55 },
          win: { fx: { aL: -2, ctl: 2 }, chron: '政府は、陸軍の人事に介入して、派閥の対立を調停した。' },
          lose: { fx: { aL: 3, ctl: -4 }, chron: '政府は、陸軍の派閥の対立を調停しようとしたが、軍の反発を招いた。' } },
        { label: '静観する', hist: true, fx: { aL: 2 }, chron: '政府は、陸軍内部の派閥の対立を、静観した。' },
        { label: '一方の派閥を、支持する', fx: { aL: 4, ctl: -3 }, chron: '政府は、陸軍内部の一方の派閥を、支持した。' },
      ] },
    { id: 'navy_split', kind: 'draw', v: '△', cat: '軍事', title: '海軍内部の対立', weight: 5, cd: 3,
      when: { pMin: 22, pMax: 29, min: { nL: 10 } },
      head: '海軍内部で対立　条約を守るか、縛られぬ艦隊か', sub: '艦隊の整備をめぐる議論',
      text: '海軍の内部で、条約の枠を守るべきだという声と、条約に縛られない艦隊を求める声が、対立している。',
      choices: [
        { label: '条約を守る立場の人事を、支える', fx: { nL: -2, ctl: 1, fin: -1 }, chron: '政府は、条約を守る立場を支える人事を進めた。' },
        { label: '静観する', hist: true, fx: { nL: 3 }, chron: '政府は、海軍内部の対立を、静観した。' },
        { label: '艦隊の整備を、優先する', fx: { nL: 1, mil: 3, nP: 3, fin: -3 }, chron: '政府は、艦隊の整備を優先する姿勢を示した。' },
      ] },
    { id: 'budget_fight', kind: 'draw', v: '△', cat: '軍事', title: '陸海軍の予算の争い', weight: 5, cd: 3,
      when: { pMin: 24, pMax: 31 },
      head: '陸軍と海軍が予算の取り分を争う', sub: '蔵相の調整が難航',
      text: '陸軍と海軍が、予算の取り分をめぐって、争っている。',
      choices: [
        { label: '両方に、均等に配分する', hist: true, fx: { fin: -2, aL: -1, nL: -1 }, chron: '政府は、陸海軍の予算を、均等に配分した。' },
        { label: '陸軍を優先する', fx: { aP: 2, aL: -2, nL: 2, fin: -1 }, chron: '政府は、陸軍を優先して、予算を配分した。' },
        { label: '海軍を優先する', fx: { nP: 2, nL: -2, aL: 2, fin: -1 }, chron: '政府は、海軍を優先して、予算を配分した。' },
      ] },
  );
})(typeof window !== 'undefined' ? window : globalThis);
