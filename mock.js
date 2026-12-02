/* 動作確認用のモック（?mock=1 のときだけ使われます）
   ブラウザ内（localStorage）に本番と同じ仕組みを再現し、
   同じブラウザの別タブで index.html と admin.html を開くと連動します。 */
window.MockAPI = (function () {
  const QS = [
    [1, '今年（1〜11月）、ビジターを一番多く招待したメンバーは？', '増渕さん', '郷家さん', '和泉さん', '世一さん', 'D', '世一さん（14名）。2位は増渕さん（10名）、3位は郷家さん（7名）でした。'],
    [2, 'BNIの7つのコアバリューに含まれないものはどれ？', 'Lifelong Learning（生涯学習）', 'Positive Attitude（前向きな姿勢・態度）', 'Trust（信頼）', 'Accountability（責任感・責任ある行動）', 'C', '7つは、Givers Gain・関係構築・生涯学習・伝統＋革新・前向きな姿勢・責任感・承認です。'],
    [3, 'メンバー・サクセス・プログラム（MSP）は、入会から何日以内の受講が「必須」？', '30日以内', '60日以内', '90日以内', '120日以内', 'B', '必須は60日以内。推奨は30日以内です。'],
    [4, '同じ人物が代理出席を務められるのは、直近6か月で何回まで？', '1回', '2回', '3回', '制限なし', 'A', '1回まで。「欠席は6か月に3回まで」と混同しやすいポイントです。'],
    [5, '国内のBNIメンバーが交わしたビジネスのサンキュー金額は？', '110億円超', '550億円超', '1,100億円超', '1兆円超', 'C', '1,100億円超。国内のチャプターは400、メンバーは1万3千人超です。'],
    [6, '発足から10か月間で、NATION DRIVEが招待したビジターの総数は？', '94名', '114名', '134名', '154名', 'B', '114名（月平均10.3名）。リファーラルは1,618件、サンキュー金額は136,685,000円でした。'],
    [7, '今年（1〜11月）のCEUポイントで1位だったメンバーは？', '世一さん', '長野さん', '奥本さん', '加藤さん', 'D', '加藤さん（129ポイント）。2位は世一さん（96）、3位は長野さん（91）でした。'],
    [8, '今年の定例会41回すべてに、欠席・遅刻・代理なしで本人が出席した「完全皆勤」の3人は？', '河嶋さん・山下さん・世一さん', '河嶋さん・山下さん・平林さん', '世一さん・和泉さん・増渕さん', '世一さん・河嶋さん・増渕さん', 'A', '河嶋さん・山下さん・世一さん！ 平林さんも出席した39回すべてで欠席・遅刻ゼロでした。'],
  ].map(r => ({ no: r[0], text: r[1], choices: { A: r[2], B: r[3], C: r[4], D: r[5] }, answer: r[6], note: r[7] }));
  const K = 'ndquiz_mock_db';
  const load = () => { try { return JSON.parse(localStorage.getItem(K)) || null; } catch (_) { return null; } };
  const db = () => load() || { qNo: 0, phase: 'idle', users: {}, logs: [], key: 'demo' };
  const save = d => { try { localStorage.setItem(K, JSON.stringify(d)); } catch (_) {} };
  const state = () => {
    const d = db(); const st = { qNo: d.qNo, phase: d.phase, total: QS.length };
    const q = QS.find(x => x.no === d.qNo);
    if (q && d.phase !== 'idle') { st.question = { no: q.no, text: q.text, choices: q.choices }; if (d.phase === 'reveal' || d.phase === 'ranking') { st.answer = q.answer; st.note = q.note; } }
    return st;
  };
  const ranking = () => {
    const m = {}; db().logs.forEach(l => { const r = m[l.userId] = m[l.userId] || { userId: l.userId, name: l.name, correct: 0, ms: 0 }; if (l.ok) { r.correct++; r.ms += l.ms; } });
    const list = Object.values(m).sort((a, b) => b.correct - a.correct || a.ms - b.ms); let p = null;
    list.forEach((r, i) => { r.rank = p && p.correct === r.correct && p.ms === r.ms ? p.rank : i + 1; p = r; }); return { ranking: list };
  };
  return {
    async get(p) {
      if (p.action === 'ranking') return ranking();
      if (p.action === 'me') return { answers: db().logs.filter(l => l.userId === p.userId).map(l => ({ q: l.q, choice: l.choice, ok: l.ok, ms: l.ms })) };
      return state();
    },
    async post(b) {
      const d = db();
      if (b.action === 'join') { if (!b.name) return { error: '名前を入力してください' }; d.users[b.userId] = b.name; save(d); return { ok: true, name: b.name }; }
      if (b.action === 'answer') {
        if (d.phase !== 'open' || d.qNo !== Number(b.q)) return { error: 'closed', message: 'この問題の回答は締め切られました' };
        if (d.logs.some(l => l.userId === b.userId && l.q === Number(b.q))) return { ok: true, duplicate: true };
        const q = QS.find(x => x.no === d.qNo); d.logs.push({ userId: b.userId, name: b.name, q: d.qNo, choice: b.choice, ok: b.choice === q.answer, ms: b.ms }); save(d); return { ok: true };
      }
      if (b.action === 'admin') {
        if (b.key !== d.key) return { error: 'パスワードが違います（デモは demo）' };
        const c = b.cmd;
        if (c === 'next') { if (d.qNo >= QS.length) return { error: 'これ以上問題はありません' }; d.qNo++; d.phase = 'open'; }
        else if (c === 'close') { if (d.phase !== 'open') return { error: '受付中ではありません' }; d.phase = 'closed'; }
        else if (c === 'reveal') { if (d.phase !== 'closed' && d.phase !== 'open') return { error: '先に締め切ってください' }; d.phase = 'reveal'; }
        else if (c === 'ranking') d.phase = 'ranking';
        else if (c === 'reset') { d.qNo = 0; d.phase = 'idle'; d.logs = []; }
        save(d);
        const logs = d.logs.filter(l => l.q === d.qNo); const dist = { A: 0, B: 0, C: 0, D: 0 }; logs.forEach(l => dist[l.choice]++);
        const q = QS.find(x => x.no === d.qNo);
        return Object.assign(state(), { answered: logs.length, participants: Object.keys(d.users).length, dist, answer: q ? q.answer : null });
      }
      return { error: 'unknown' };
    },
  };
})();
