/* 事件のデータ：避けることの代償（反動）と、開戦を避けた世界の内容。仕様書21章。
 * 反動：協調や軍縮を進めると、軍の不満（grudge。隠れた値）が積もる。閾値を超えると、政府要人への襲撃（backlash_attack）、さらに、クーデターの企て（coup_attempt）が起こりうる。
 *   史実の道では、五・一五事件・二・二六事件（固定の事件）がこの役を果たすので、ここでは、起きない（notFlags）。
 *   避けた道ほど、別の形の反動が、来る（浜口首相の狙撃・犬養首相の暗殺・二・二六事件は、いずれも、協調や軍縮への反発だった）。
 * 開戦を避けた世界：日中戦争を避けた1937〜41年、日米開戦を避けた1942〜45年の内容。すべて創作（起こりうる出来事）で、新聞の欄に、その印が出る。実在の人物の言葉は、作らない。 */
(function (g) {
  const D = 'draw', F = 'fixed';
  g.GRUDGE_ATTACK = 16;       // 政府要人への襲撃が起こりうる、軍の不満の閾値（tools/verify.py の分布で決める）
  g.GRUDGE_COUP = 36;         // クーデターの企てが起こりうる、閾値
  g.DATA_EVENTS.push(
    /* ===== 反動 ===== */
    { id: 'backlash_attack', kind: D, v: '△', cat: '内政', title: '政府要人への襲撃', weight: 9, once: true,
      when: { pMin: 12, pMax: 44, min: { grudge: g.GRUDGE_ATTACK }, notFlags: ['may15', 'feb26'] },
      head: '政府要人を狙う襲撃　軍と右翼の不満が噴き出す', sub: '協調と軍縮への反発',
      text: '協調と軍縮を進める政府に対して、軍の一部と右翼の不満が、募っている。政府の要人が襲われる事件が起きた。',
      choices: [
        { label: '襲撃を、厳しく取り締まり、方針を貫く', check: { stat: 'ctl', dc: 50 },
          win: { fx: { ctl: 2, aL: 1, par: 1, grudge: -12 }, flags: ['backlash_held'], chron: '政府は、襲撃を厳しく取り締まり、方針を貫いた。' },
          lose: { fx: { ctl: -6, aL: 6, par: -6, opn: 3 }, flags: ['backlash'], chron: '政府は、襲撃を取り締まろうとしたが、軍の反発で、統制を失った。' } },
        { label: '軍の不満をなだめるため、方針を修正する', fx: { aL: -3, opn: 3, ctl: -3, par: -3, grudge: -14 }, rel: { us: -8, uk: -6 }, flags: ['backlash', 'retreat'], chron: '政府は、軍の不満をなだめるため、協調の方針を修正した。' },
        { label: '静観する', hist: true, fx: { ctl: -3, grudge: 4, aL: 2 }, chron: '政府は、襲撃を、静観した。' },
      ] },
    { id: 'coup_attempt', kind: D, v: '△', cat: '内政', title: 'クーデターの企て', weight: 12, once: true,
      when: { pMin: 14, pMax: 44, min: { grudge: g.GRUDGE_COUP }, notFlags: ['feb26'] },
      head: '軍の一部が蜂起　政府を倒そうと動く', sub: '不満が極まる',
      text: '軍の不満が極まり、一部の部隊が、政府を倒そうと、動き出した。政府は、決断を迫られている。',
      choices: [
        { label: '断固として、鎮圧する', check: { stat: 'ctl', dc: 48 },
          win: { fx: { ctl: 3, crt: 3, aL: -2, grudge: -25 }, flags: ['coup_failed'], chron: '政府は、軍の一部の蜂起を、鎮圧した。' },
          lose: { fx: { ctl: -12, par: -12, aL: 8, nL: 5, crt: -4 }, flags: ['coup_success'], cab: { name: '軍人の政権（クーデターのあと）', type: '軍人', pm: '—' },
            chron: '政府は、軍の一部の蜂起を鎮圧できず、政権は、軍人の手に移った。' } },
        { label: '要求を容れて、政権を譲る', fx: { ctl: -15, par: -15, aL: 10, nL: 6, crt: -5 }, flags: ['coup_success', 'handover'], cab: { name: '軍人の政権（クーデターのあと）', type: '軍人', pm: '—' },
          chron: '政府は、軍の一部の要求を容れ、政権を譲った。' },
      ] },

    /* ===== 反動の予兆（創作。仕様書26章）：軍の不満が積もる段階ごとに、軍・世論・政府の反応が、事件として見える。実在の人物は出さず、役職だけにする ===== */
    { id: 'army_murmur', kind: D, v: '△', cat: '内政', title: '軍の内部の不満の声', weight: 14, once: true,
      when: { pMin: 3, pMax: 40, min: { grudge: 6 }, max: { grudge: 15 }, notFlags: ['may15', 'feb26'] },
      head: '「軍縮は国防を危うくする」　軍内部に不満の声', sub: '職を失う将校、削られる予算',
      text: '軍縮と協調の方針のもとで、軍の内部に、不満の声が広がっている。職を失う将校が増え、「軍縮は、国防を危うくする」という論調も強まっている。',
      choices: [
        { label: '軍の幹部に、方針の必要を説いて回る', check: { stat: 'ctl', dc: 42 },
          win: { fx: { grudge: -4, ctl: 1 }, chron: '政府は、軍の幹部に、方針の必要を説いて回り、不満は、やわらいだ。' },
          lose: { fx: { grudge: 2, aL: 2, ctl: -1 }, chron: '政府は、軍の幹部を説得しようとしたが、聞き入れられなかった。' } },
        { label: '予算の一部を戻して、不満を和らげる', fx: { mil: 2, fin: -3, aP: 1, nP: 1, grudge: -5 }, chron: '政府は、削った予算の一部を戻して、軍の不満を和らげた。' },
        { label: '静観する', hist: true, fx: { grudge: 1 }, chron: '政府は、軍内部の不満を、静観した。' },
      ] },
    { id: 'tosui_dispute', kind: D, v: '△', cat: '内政', title: '統帥権をめぐる論争', weight: 12, once: true,
      when: { pMin: 8, pMax: 40, min: { grudge: 10 }, max: { grudge: 25 }, notFlags: ['may15', 'feb26'] },
      head: '「統帥権の干犯だ」　軍と野党が、政府を批判', sub: '条約と軍の編成をめぐる論争',
      text: '政府が進める軍の編成や条約について、軍と野党が、「天皇の統帥権を犯すものだ」と批判している。議会は、紛糾している。',
      choices: [
        { label: '論争を押し切って、方針を貫く', check: { stat: 'ctl', dc: 45 },
          win: { fx: { par: 2, ctl: 1, opn: -1, grudge: -2 }, chron: '政府は、論争を押し切り、方針を貫いた。' },
          lose: { fx: { ctl: -3, grudge: 4, aL: 2, opn: 3 }, chron: '政府は、論争を押し切れず、軍と世論の反発を招いた。' } },
        { label: '軍の意見を容れて、内容を修正する', fx: { grudge: -6, aL: -1, ctl: -1, opn: 2 }, rel: { us: -3, uk: -3 }, chron: '政府は、軍の意見を容れ、内容を修正した。米英は、不信を抱いた。' },
        { label: '静観する', hist: true, fx: { grudge: 2, ctl: -1 }, chron: '政府は、論争を、静観した。' },
      ] },
    { id: 'threat_warning', kind: D, v: '△', cat: '内政', title: '要人への脅迫', weight: 14, once: true,
      when: { pMin: 10, pMax: 44, min: { grudge: 13 }, max: { grudge: 24 }, notFlags: ['may15', 'feb26'] },
      head: '政府要人に脅迫状　右翼の不穏な動き', sub: '警護が強められる',
      text: '政府の要人に、脅迫状が届いた。軍の一部と右翼が、結びついているという話もある。政府の中でも、「軍に、歩み寄るべきだ」という声が出ている。',
      choices: [
        { label: '要人の警護を、固める', fx: { fin: -2, ctl: 1, grudge: 1 }, chron: '政府は、要人の警護を固めた。' },
        { label: '軍に歩み寄り、方針の一部を和らげる', fx: { grudge: -5, aL: -1, opn: 2, par: -1 }, rel: { us: -2 }, chron: '政府は、軍に歩み寄り、協調の方針の一部を和らげた。' },
        { label: '静観する', hist: true, fx: { grudge: 2, ctl: -1 }, chron: '政府は、脅迫を、静観した。' },
      ] },
    { id: 'coup_rumor', kind: D, v: '△', cat: '内政', title: '政府転覆の計画のうわさ', weight: 14, once: true,
      when: { pMin: 12, pMax: 44, min: { grudge: 26 }, max: { grudge: 40 }, notFlags: ['feb26'] },
      head: '軍と右翼が、政府転覆を計画か　憲兵が動く', sub: '未遂の計画の、うわさ',
      text: '軍の一部と民間の右翼が、政府を倒す計画を練っている、といううわさが広がっている。計画は、まだ、実行に移されていない。',
      choices: [
        { label: '計画の関係者を、取り締まる', check: { stat: 'ctl', dc: 45 },
          win: { fx: { ctl: 2, grudge: -8, aL: -1 }, flags: ['coup_probe'], chron: '政府は、計画の関係者を取り締まり、計画は、未遂に終わった。' },
          lose: { fx: { ctl: -4, par: -3, grudge: 3, aL: 3 }, chron: '政府は、計画の関係者を取り締まろうとしたが、軍の抵抗で、徹底できなかった。' } },
        { label: '軍の首脳に、直接、働きかける', fx: { grudge: -8, aL: 2, par: -2, ctl: -2 }, chron: '政府は、軍の首脳に、直接働きかけ、計画を抑えようとした。' },
        { label: '静観する', hist: true, fx: { grudge: 3, ctl: -2 }, chron: '政府は、うわさを、静観した。' },
      ] },

    /* ===== 日中戦争を避けた1937〜41年（創作） ===== */
    { id: 'peace_rearm', kind: F, alt: true, p: 33, date: '1938-06-10', ymd: '1938年6月', v: '△', cat: '軍事', title: '軍備の拡充をめぐる議論',
      head: '国際情勢の緊張　軍備の拡充をめぐる議論', sub: '予算の取り合い',
      when: { notFlags: ['china_war'] },
      text: '日中の全面戦争は避けられているが、国際情勢は、緊張している。陸海軍は、軍備の拡充を、求めている。',
      choices: [
        { label: '拡充を、一部に限って認める', hist: true, fx: { mil: 2, aL: -1, nL: -1, fin: -2 }, chron: '政府は、軍備の拡充を、一部に限って認めた。' },
        { label: '拡充は、抑える', fx: { mil: -2, aL: 3, nL: 3, ctl: -1, grudge: 3 }, chron: '政府は、軍備の拡充を、抑えた。軍は、不満を示した。' },
        { label: '軍の要求を、大きく認める', fx: { mil: 6, aL: -3, nL: -3, fin: -4, par: -1 }, chron: '政府は、軍の要求を、大きく認めた。' },
      ] },
    { id: 'trade_pact', kind: F, alt: true, p: 34, date: '1939-01-20', ymd: '1939年1月', v: '△', cat: '外交', title: '米国との通商の話し合い',
      head: '米国との通商の話し合い　資源の確保をめぐって', sub: '石油と鉄',
      when: { notFlags: ['china_war'] },
      text: '日中の全面戦争が避けられていることで、米国との通商の話し合いに、余地が生まれている。石油と鉄などの資源の確保が、課題である。',
      choices: [
        { label: '通商の話し合いを、進める', hist: true, fx: { aL: 2, opn: -1, res: 4 }, rel: { us: 6 }, flags: ['trade_talks'], chron: '日本は、米国との通商の話し合いを進めた。' },
        { label: '話し合いは、形だけにとどめる', fx: { aL: -1, opn: 1 }, rel: { us: -1 }, chron: '日本は、米国との通商の話し合いを、形だけにとどめた。' },
      ] },
    { id: 'europe_choice', kind: F, alt: true, p: 36, date: '1939-12-10', ymd: '1939年12月', v: '△', cat: '外交', title: '欧州の戦争への対応',
      head: '欧州の戦争　日本はどちらにつくのか', sub: '不介入か、連合国側か',
      when: { notFlags: ['china_war'] },
      text: '欧州では、戦争が続いている。中国との戦いに手をとられていない日本には、立場を選ぶ余地がある。国内には、ドイツとの提携を求める声と、英米との協調を保つ声が、ある。',
      choices: [
        { label: '不介入を、貫く', hist: true, fx: { opn: -1, ctl: 1 }, flags: ['europe_neutral'], chron: '日本は、欧州の戦争への不介入を、貫いた。' },
        { label: '英米との協調を軸に、連合国側に立つ可能性を探る', fx: { aL: 4, opn: -2, ctl: -2, grudge: 4 }, rel: { uk: 6, us: 4 }, flags: ['ally_probe'], chron: '日本は、英米との協調を軸に、連合国側に立つ可能性を探った。軍と世論の一部は、反発した。' },
      ] },

    /* ===== 日米開戦を避けた世界（創作） ===== */
    { id: 'china_stalemate', kind: F, alt: true, p: 41, date: '1942-05-10', ymd: '1942年5月', v: '△', cat: '軍事', title: '中国戦線の膠着',
      head: '中国での戦い、膠着　負担が重くのしかかる', sub: '出口は見えない',
      when: { flags: ['war_averted', 'china_war'] },
      text: '日米開戦を避けたものの、中国での戦いは、膠着したままである。負担は、国の財政と人々の暮らしに、重くのしかかっている。',
      choices: [
        { label: '戦線を維持する', hist: true, fx: { fin: -3, life: -2, quag: 4 }, chron: '日本は、中国での戦線を維持した。' },
        { label: '一部の部隊を撤収して、負担を軽くする', fx: { aL: 4, opn: -2, fin: 2, quag: -6, grudge: 3 }, rel: { cn: 2 }, flags: ['partial_withdraw'], chron: '日本は、中国から、一部の部隊を撤収して、負担を軽くした。軍は、反発した。' },
      ] },
    { id: 'oil_hunt', kind: F, alt: true, p: 43, date: '1943-06-10', ymd: '1943年6月', v: '△', cat: '外交', title: '石油の確保',
      head: '石油の確保をめぐる模索　蘭印との交渉か、備蓄か', sub: '禁輸は続くのか',
      when: { flags: ['war_averted'] },
      text: '日米開戦を避けたとはいえ、石油の確保は、なお大きな課題である。米国に頼れない部分を、どこから補うのか。',
      choices: [
        { label: '蘭印との通商の交渉を、進める', hist: true, fx: { aL: 2, nL: 2, res: 6, fin: -2 }, rel: { uk: -1 }, chron: '日本は、蘭印との通商の交渉を進め、石油の確保を図った。' },
        { label: '備蓄の節約と、国内の代替燃料の開発に、力を入れる', fx: { res: 3, eco: -2, life: -1, fin: -2 }, chron: '日本は、備蓄の節約と、代替燃料の開発に、力を入れた。' },
        { label: '南方の資源地帯の確保を、軍に任せる', fx: { aL: 3, nL: 4, res: 8, ctl: -4, grudge: -3 }, rel: { us: -6, uk: -6 }, flags: ['south_grab'], chron: '日本は、南方の資源地帯の確保を、軍に任せる方針をとった。' },
      ] },
    { id: 'italy_surrender', kind: F, alt: true, p: 43, date: '1943-09-08', ymd: '1943年9月', v: '△', cat: '外交', title: 'イタリアの降伏',
      head: 'イタリアが連合国に降伏　枢軸の一角が崩れる', sub: '日本の立場は',
      when: { flags: ['war_averted'] },
      text: '9月、イタリアが連合国に降伏した。三国同盟の一角が、崩れた。日本は、世界の戦局の転換を、見つめている。',
      choices: [{ label: '情勢を見守る', hist: true, fx: { opn: -1, ctl: 1 }, chron: '9月、イタリアが連合国に降伏した。日本は、情勢を見守った。' }] },
    { id: 'normandy', kind: F, alt: true, p: 45, date: '1944-06-06', ymd: '1944年6月', v: '△', cat: '外交', title: '連合国の欧州への上陸',
      head: '連合国軍が、欧州大陸に上陸　戦局は大きく動く', sub: 'ドイツの敗色',
      when: { flags: ['war_averted'] },
      text: '6月、連合国軍が、欧州大陸に上陸した。ドイツの敗色は、濃くなっている。日本は、戦後の立場を、考え始めている。',
      choices: [{ label: '情勢を見守る', hist: true, fx: { opn: -1, ctl: 1 }, chron: '6月、連合国軍が欧州大陸に上陸し、ドイツの敗色が濃くなった。' }] },
    { id: 'ally_proposal', kind: F, alt: true, p: 45, date: '1944-08-10', ymd: '1944年8月', v: '△', cat: '外交', title: '連合国側への打診',
      head: '英米が、日本に打診　連合国側に立つ道', sub: '戦後の立場をめぐって',
      when: { flags: ['war_averted'], relMin: { us: 10, uk: 10 } },
      text: '欧州では、連合国が優勢である。英米は、日本が、連合国側に立って、戦争に関わるよう、非公式に打診してきた。日本には、英米との関係を保ってきた、これまでの経緯がある。',
      choices: [
        { label: '連合国側に立ち、対独戦に、関わる', check: { stat: 'ctl', dc: 5 },
          win: { fx: { aL: 5, opn: -3, ctl: -3 }, rel: { us: 6, uk: 8 }, flags: ['ally_join'], chron: '日本は、連合国側に立ち、欧州の戦争に関わる決断をした。軍の一部は、強く反発した。' },
          lose: { fx: { aL: 8, ctl: -6, grudge: 6 }, flags: ['ally_failed'], chron: '日本は、連合国側に立とうとしたが、軍の反発で、決断は覆された。' } },
        { label: '中立を保つ', hist: true, fx: { aL: 1 }, chron: '日本は、中立を保った。' },
      ] },
    { id: 'germany_surrender', kind: F, alt: true, p: 47, date: '1945-05-08', ymd: '1945年5月', v: '△', cat: '外交', title: 'ドイツの降伏',
      head: 'ドイツが降伏　欧州の戦争が終わる', sub: '日本は、戦場に立たなかった',
      when: { flags: ['war_averted'] },
      text: '5月、ドイツが降伏し、欧州の戦争が終わった。日本は、戦場に立たなかったが、中国との関係や、満洲の問題を、抱えている。',
      choices: [{ label: '情勢を見守る', hist: true, fx: { opn: -1 }, chron: '5月、ドイツが降伏し、欧州の戦争が終わった。' }] },
  );
})(typeof window !== 'undefined' ? window : globalThis);
