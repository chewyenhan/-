// 运行：node --test
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ROOT = path.join(__dirname, '..');
const story = require('../js/story.js');
const S = require('../js/scoring.js');
const K = require('../js/king.js');
const loadWorker = () => import('data:text/javascript;base64,' + fs.readFileSync(path.join(ROOT, 'worker.js')).toString('base64'));
const has = f => fs.existsSync(path.join(ROOT, f)) && fs.statSync(path.join(ROOT, f)).size > 1000;
const byId = id => story.scenes.find(s => s.id === id);

// 三个身份各自会走过的场景
function route(role) {
  const out = [];
  let id = story.start;
  while (id !== '@ending') {
    const s = byId(id);
    assert.ok(s, `场景不存在：${id}`);
    assert.ok(!out.includes(s), `场景循环：${id}`);
    out.push(s);
    id = s.next === '@role' ? story.roles[role].first : s.next;
  }
  return out;
}

test('三个身份都能从开场走到结局，各做 8 个任务和 6 次选择', () => {
  for (const role of Object.keys(story.roles)) {
    const r = route(role);
    assert.deepEqual(r.filter(s => s.task).map(s => s.task.id), ['T0', 'T1', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'], role);
    assert.equal(r.filter(s => s.choices).length, 6, role);
    assert.equal(r.filter(s => s.debate).length, 1, role);
  }
});

test('每个选择都有 A/B/C 三条路；字幕与档案不过长', () => {
  for (const s of story.scenes) {
    for (const l of s.lines) assert.ok(l.t.length <= 50, `${s.id}: ${l.t}`);
    if (s.choices) assert.deepEqual(s.choices.map(c => c.p).sort(), ['A', 'B', 'C'], s.id);
    if (s.archive) assert.ok((s.archive.textbook + s.archive.why + s.archive.think).length <= 120, s.id);
  }
});

test('任务答案合法，标准答案得分，错误答案不得分', () => {
  for (const { task: t } of story.scenes.filter(s => s.task)) {
    assert.ok(S.checkAnswer(t, t.answer), t.id);
    assert.ok(t.hint && t.explain && t.label, t.id);
    const idx = [].concat(t.answer).filter(v => typeof v === 'number');
    assert.ok(idx.every(i => i >= 0 && i < t.options.length), t.id);
    if (t.type === 'match') assert.equal(t.answer.length, t.left.length);
    if (t.type === 'order' || t.type === 'judge') assert.equal(t.answer.length, t.options.length);
    const wrong = t.type === 'single' ? t.answer + 1 : t.type === 'multi' ? t.answer.slice(1) : t.type === 'judge' ? t.answer.map(v => !v) : t.answer.slice().reverse();
    if (t.type !== 'match' || JSON.stringify(wrong) !== JSON.stringify(t.answer)) assert.ok(!S.checkAnswer(t, wrong), t.id);
  }
});

test('星星 3/2/0，满分 24；选择不影响星星', () => {
  assert.deepEqual([1, 2, 3].map(S.starsFor), [3, 2, 0]);
  const tasks = Object.fromEntries(['T0', 'T1', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'].map(k => [k, { stars: 3, attempt: 1 }]));
  for (const p of ['A', 'B', 'C']) {
    const r = S.computeReport({ tasks, choices: Array(6).fill({ path: p }) }, story);
    assert.equal(r.stars, 24); assert.equal(r.maxStars, 24); assert.equal(r.endingKey, p);
  }
});

test('成绩单分得出谁第一次就会：全错 0 分、全靠提示 16 分、混合照实算', () => {
  const ids = ['T0', 'T1', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];
  const rep = a => S.computeReport({ tasks: Object.fromEntries(ids.map((k, i) => [k, { attempt: a[i] }])), choices: [] }, story);
  const all = n => rep(Array(8).fill(n));
  assert.deepEqual([all(1).stars, all(2).stars, all(3).stars], [24, 16, 0]);
  const m = rep([1, 1, 1, 2, 2, 3, 3, 3]);
  assert.deepEqual([m.stars, m.firstTry, m.second, m.missed], [13, 3, 2, 3]);
  assert.deepEqual(m.rows.map(r => r.result).slice(2, 6), ['第一次就对', '看提示后对', '看提示后对', '没答对']);
  assert.equal(S.computeReport({ tasks: {}, choices: [] }, story).rows[0].result, '还没做');
});

test('结局：多者胜，同分看最近一次；三身份 × 三结局都有真实历史对照', () => {
  assert.equal(S.decideEnding(['A', 'B', 'B']), 'B');
  assert.equal(S.decideEnding(['A', 'B', 'A', 'B']), 'B');
  assert.equal(S.decideEnding([]), 'C');
  for (const r of Object.keys(story.roles)) for (const p of S.PATHS) assert.ok(story.mirrors[r][p].length > 10);
});

test('选择会改变国王的心情', () => {
  const mood = p => S.moodFrom(S.metersFrom(Array(4).fill(p), story.effects));
  assert.equal(mood('A'), 'fear'); assert.equal(mood('B'), 'weary'); assert.equal(mood('C'), 'proud');
  assert.equal(S.moodFrom(S.metersFrom(['A', 'A', 'A', 'C'], story.effects)), 'angry');
});

test('用到的图片、史料、配乐、语音全部存在', () => {
  for (const s of story.scenes) {
    assert.ok(has(`assets/bg/${s.bg}.jpg`), s.bg); assert.ok(has(`assets/bgm/${s.bgm}.mp3`), s.bgm);
    if (s.archive && s.archive.source) assert.ok(has(s.archive.source.img), s.archive.source.img);
    s.lines.forEach((l, i) => {
      const keys = l.s === 'me' && s.id === 'estates' ? Object.keys(story.roles).map(r => `${s.id}_${i}_${r}`) : [`${s.id}_${i}`];
      keys.forEach(k => assert.ok(has(`assets/voices/${k}.mp3`), k));
      if (l.s === 'me' && s.id !== 'estates') assert.match(s.id, /^(cob|mer|law)_/, '共用场景里的「你」要按身份配音');
    });
    (s.choices || []).forEach(c => assert.ok(has(`assets/voices/${s.id}_after_${c.p}.mp3`)));
    Object.keys(s.outro || {}).forEach(r => assert.ok(has(`assets/voices/${s.id}_outro_${r}.mp3`)));
  }
  for (const r of Object.values(story.roles)) assert.ok(has(r.img));
  for (const [k, e] of Object.entries(story.endings)) { assert.ok(has(`assets/bg/${e.bg}.jpg`)); assert.ok(has(`assets/bgm/${e.bgm}.mp3`)); assert.ok(has(`assets/voices/ending_${k}.mp3`)); }
  for (const m of Object.keys(K.MOODS)) { assert.ok(has(`assets/king/king_${m}.jpg`)); assert.ok(has(`assets/voices/king_open_${m}.mp3`)); }
  assert.ok(has('assets/voices/king_after.mp3'));
});

test('史实底线：时间顺序、因果与用词', () => {
  const all = JSON.stringify(story);
  for (const bad of ['朕即国家', '厘金', '贱民', '初一']) assert.ok(!all.includes(bad), bad);
  assert.ok(byId('king').sim, '御前对话必须标为模拟情节');
  assert.equal(byId('bastille').task.answer[0], false, '谈判失败导致攻陷巴士底狱必须判为误解');
  assert.deepEqual(byId('timeline').task.answer.map(i => byId('timeline').task.options[i]), ['三级会议召开', '平民代表另组国民议会', '国王与贵族企图用武力镇压', '攻陷巴士底狱', '通过《人权宣言》']);
});

test('国王离线台词：说到重点会回应，离题会拉回，第三次一定收尾', () => {
  for (const t of K.TOPICS) {
    assert.ok(K.detect(t.example).includes(t.id), t.id);
    const r = K.scripted({ message: t.example, covered: [], round: 1, mood: 'weary' });
    assert.equal(r.offTopic, false); assert.ok(r.points.includes(t.id));
  }
  assert.equal(K.scripted({ message: '今天天气真好', round: 1, mood: 'proud' }).offTopic, true);
  assert.match(K.scripted({ message: K.TOPICS[0].example, covered: ['bread', 'finance'], round: 3, mood: 'angry' }).reply, /改变主意|分开开会/);
});

test('发言检查：太短、太长、个人资料都不送出', () => {
  assert.equal(K.checkMessage('不').ok, false);
  assert.equal(K.checkMessage('税'.repeat(121)).ok, false);
  assert.equal(K.checkMessage('我的电话是 012-345 6789').ok, false);
  assert.equal(K.checkMessage('写信给 abc@example.com').ok, false);
  assert.equal(K.checkMessage('陛下，1789年面包太贵了').ok, true);
});

test('?ai=off：完全不连 AI，仍可自己打字', async () => {
  assert.equal(K.aiEnabled(''), true); assert.equal(K.aiEnabled('?ai=on'), true);
  assert.equal(K.aiEnabled('?ai=off'), false); assert.equal(K.aiEnabled('?a=1&ai=off&b=2'), false);
  let calls = 0;
  const r = await K.respond({ message: '陛下，面包太贵，孩子在挨饿', covered: [], round: 1, mood: 'weary' }, { offline: true, fetchImpl: async () => { calls++; } });
  assert.equal(calls, 0); assert.equal(r.source, 'script'); assert.ok(r.points.includes('bread'));
});

test('AI 断线、报错、回传乱码时自动改用预设台词', async () => {
  const q = { role: 'cob', message: K.TOPICS[1].example, covered: [], round: 1, mood: 'weary', history: [] };
  const fakes = [async () => { throw new Error('断网'); }, async () => ({ ok: false, status: 429 }), async () => ({ ok: true, json: async () => ({ nope: 1 }) })];
  for (const fetchImpl of fakes) assert.equal((await K.respond(q, { fetchImpl })).source, 'script');
  const ok = await K.respond(q, { fetchImpl: async () => ({ ok: true, json: async () => ({ reply: '朕知道了。', mood: 'x', points: ['privilege', 'hack'], offTopic: false }) }) });
  assert.deepEqual([ok.source, ok.mood, ok.points], ['ai', 'weary', ['privilege']]);
});

test('Worker：来源限制、输入清理、限流、重试', async () => {
  const w = await loadWorker();
  assert.ok(w.allowedOrigin('https://chewyenhan.github.io')); assert.ok(w.allowedOrigin('http://localhost:8789'));
  for (const o of ['', 'null', 'http://localhost.evil.com', 'https://evil.com']) assert.ok(!w.allowedOrigin(o), o);
  const q = w.readRequest({ message: 'x'.repeat(500), role: '__proto__', mood: 'constructor', round: 99, covered: ['vote', 'toString'], history: Array(20).fill({ from: 'king', text: '<b>好</b>' }) });
  assert.equal(q.message.length, 120); assert.equal(q.role, 'cob'); assert.equal(q.mood, 'weary'); assert.equal(q.round, 1);
  assert.deepEqual(q.covered, ['vote']); assert.equal(q.history.length, 6); assert.ok(!q.history[0].text.includes('<'));
  assert.equal(w.readRequest({ message: '' }), null);
  assert.equal(w.buildGeminiBody(q).contents[0].role, 'user');
  assert.match(w.buildPrompt({ ...q, round: 3 }), /不要再提问/);
  const good = { ok: true, status: 200, json: async () => ({ candidates: [{ content: { parts: [{ text: '{"reply":"朕会想一想。","mood":"fear","points":["vote"],"offTopic":false}' }] } }] }) };
  let n = 0;
  const out = await w.askKing({}, q, async () => (++n < 3 ? { ok: false, status: 503 } : good), async () => {});
  assert.equal(n, 3); assert.equal(out.reply, '朕会想一想。');
  n = 0; assert.equal(await w.askKing({}, q, async () => { n++; return { ok: false, status: 400 }; }, async () => {}), null); assert.equal(n, 1);
  let okCount = 0; for (let i = 0; i < 120; i++) if (w.rateOk('king', 'test-ip', 1000)) okCount++;
  assert.equal(okCount, 90); assert.ok(w.rateOk('king', 'test-ip', 1000 + 61_000));
  const res = await w.default.fetch(new Request('https://x/v2/king', { method: 'POST', body: '{}' }), {});
  assert.equal(res.status, 403);
});

test('愤怒／革命／王权：选择与说到的重点都会改变数值；觐见结果分四级', () => {
  const g = { choices: ['A', 'A', 'B', 'C'].map(path => ({ path })), debate: null };
  const before = S.metersNow(g, story.effects);
  assert.deepEqual(before, S.metersFrom(['A', 'A', 'B', 'C'], story.effects));
  g.debate = { covered: ['vote', 'bread'], at: 4 };
  const after = S.metersNow(g, story.effects);
  assert.deepEqual([after.revolution - before.revolution, after.royal - before.royal, after.anger - before.anger], [12, -16, -6]);
  g.choices.push({ path: 'A' });
  assert.equal(S.metersNow(g, story.effects).revolution, Math.min(100, after.revolution + 15));
  assert.equal(new Set([0, 1, 2, 3].map(S.outcomeFrom)).size, 4);
  assert.equal(S.outcomeFrom(5), S.outcomeFrom(3));
  // 四种心情都能靠前四次选择得到
  const P = ['A', 'B', 'C'], moods = new Set();
  for (const a of P) for (const b of P) for (const c of P) for (const d of P) moods.add(S.moodFrom(S.metersFrom([a, b, c, d], story.effects)));
  assert.deepEqual([...moods].sort(), ['angry', 'fear', 'proud', 'weary']);
  S.PATHS.forEach(p => assert.ok(story.paths[p] && story.endings[p]));
});

test('全班投影：票数最多者胜；没人投或同票时要再表决', () => {
  const { winner } = require('../js/classroom.js').Classroom;
  assert.equal(winner(['12', '9', '3']), 0);
  assert.equal(winner(['', '1', '']), 1);
  assert.equal(winner(['12', '12', '8']), -1);
  assert.equal(winner(['', '', '']), -1);
  assert.equal(winner(['-5', 'x', '2.9']), 2);
  const page = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  assert.ok(page.indexOf('js/classroom.js') > 0 && page.indexOf('js/classroom.js') < page.indexOf('js/cards.js'));
});

test('网页不写入未经处理的 HTML，也没有密钥', () => {
  for (const f of ['index.html', 'worker.js', ...fs.readdirSync(path.join(ROOT, 'js')).map(x => 'js/' + x)]) {
    const t = fs.readFileSync(path.join(ROOT, f), 'utf8');
    assert.ok(!/innerHTML|insertAdjacentHTML|document\.write/.test(t), f);
    assert.ok(!/AIza[\w-]{20,}|sk-[\w-]{20,}/.test(t), f);
  }
});
