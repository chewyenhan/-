// 计分：星星只来自课文任务；人物结局只看个人选择；与国王的对话不计分。
// 纯函数，浏览器与 Node 测试共用
const Scoring = (() => {
  const PATHS = ['A', 'B', 'C'];
  const START_METERS = { anger: 40, revolution: 30, royal: 80 };
  const METER_NAMES = { anger: '愤怒', revolution: '革命', royal: '王权' };
  const POINT_EFFECT = { anger: -3, revolution: 6, royal: -8 }; // 对国王每说到一个重点
  const OUTCOMES = ['国王没听明白', '国王听见了，却不肯改', '国王动摇了', '国王无话可说'];

  const same = (a, b) => Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((v, i) => v === b[i]);
  const clamp = n => Math.max(0, Math.min(100, Math.round(n)));

  function checkAnswer(task, response) {
    if (!task) return false;
    if (task.type === 'single') return response === task.answer;
    if (task.type === 'multi') {
      if (!Array.isArray(response)) return false;
      const sort = arr => [...new Set(arr)].sort((x, y) => x - y);
      return same(sort(response), sort(task.answer));
    }
    return ['order', 'match', 'judge'].includes(task.type) && same(response, task.answer);
  }

  // 第一次答对 3 星；看提示后答对 2 星；两次都错（或不重做）看答案后继续，0 星
  const starsFor = attempt => (attempt === 1 ? 3 : attempt === 2 ? 2 : 0);
  const RESULTS = { 1: '第一次就对', 2: '看提示后对', 3: '没答对' };

  // 选得最多的一条路决定结局；同分看最近一次选了谁
  function decideEnding(paths) {
    const count = {}, last = {};
    PATHS.forEach(p => { count[p] = 0; last[p] = -1; });
    (paths || []).forEach((p, i) => { if (p in count) { count[p]++; last[p] = i; } });
    const best = PATHS.slice().sort((a, b) => count[b] - count[a] || last[b] - last[a])[0];
    return count[best] > 0 ? best : 'C';
  }

  // 三个模拟数值：由已做的选择推算，只影响国王的态度
  function metersFrom(paths, effects) {
    const m = { ...START_METERS };
    (paths || []).forEach(p => {
      const e = effects && effects[p];
      if (e) Object.keys(m).forEach(k => { m[k] = clamp(m[k] + (e[k] || 0)); });
    });
    return m;
  }

  const applyPoints = (m, n) => { const r = { ...m }; Object.keys(r).forEach(k => { r[k] = clamp(r[k] + POINT_EFFECT[k] * n); }); return r; };

  // 目前的三个数值：依次算入每次选择，以及对国王说到的重点
  function metersNow(g, effects) {
    const paths = ((g && g.choices) || []).map(c => c.path), d = g && g.debate;
    if (!d || !Array.isArray(d.covered)) return metersFrom(paths, effects);
    const at = Number.isInteger(d.at) ? d.at : paths.length;
    let m = applyPoints(metersFrom(paths.slice(0, at), effects), d.covered.length);
    paths.slice(at).forEach(p => { const e = effects[p]; if (e) Object.keys(m).forEach(k => { m[k] = clamp(m[k] + (e[k] || 0)); }); });
    return m;
  }

  // 觐见结果：看说到几个重点；国王再怎样动摇，也不会改变历史
  const outcomeFrom = n => OUTCOMES[Math.max(0, Math.min(OUTCOMES.length - 1, n))];

  function moodFrom(m) {
    if (m.revolution >= 80) return 'fear';
    if (m.royal >= 90) return 'proud';
    if (m.anger >= 70) return 'angry';
    return 'weary';
  }

  function computeReport(state, story) {
    const results = (state && state.tasks) || {};
    const rows = story.scenes.filter(s => s.task).map(s => {
      const attempt = results[s.task.id] ? Number(results[s.task.id].attempt) || 3 : 0; // 0＝还没做
      return { id: s.task.id, label: s.task.label, attempt, stars: attempt ? starsFor(attempt) : 0, result: RESULTS[attempt] || '还没做' };
    });
    return {
      rows,
      firstTry: rows.filter(r => r.attempt === 1).length,
      second: rows.filter(r => r.attempt === 2).length,
      missed: rows.filter(r => r.attempt === 3).length,
      stars: rows.reduce((n, r) => n + r.stars, 0),
      maxStars: rows.length * 3,
      endingKey: decideEnding(((state && state.choices) || []).map(c => c.path))
    };
  }

  return { PATHS, START_METERS, clamp, checkAnswer, starsFor, decideEnding, metersFrom, metersNow, applyPoints, outcomeFrom, METER_NAMES, moodFrom, computeReport };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = Scoring;
