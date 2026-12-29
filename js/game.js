// 流程控制：主页 → 剧情 → 选择／任务／对话 → 结局；进度存在本机浏览器
const VERSION = 'v2.1.0';
const SAVE_KEY = 'paris1789_v2';
const story = storyData;
const sceneOf = id => story.scenes.find(s => s.id === id);

const Game = {
  save: null,
  run: 0, // 每次离开流程就加一，旧流程自动停下

  load() { try { const s = JSON.parse(localStorage.getItem(SAVE_KEY)); return s && s.version === 2 && Array.isArray(s.groups) && s.groups.length ? s : null; } catch (e) { return null; } },
  store() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(this.save)); } catch (e) {} },
  get g() { return this.save.groups[this.save.cur]; },
  fresh: name => ({ name, role: null, scene: story.start, choices: [], tasks: {}, debate: null, done: false }),

  // ---------- 主页 ----------
  home() {
    this.run++;
    Classroom.set(false);
    Sound.stopVoice();
    UI.closeCard(); this.hideTalk(); $('hud').classList.add('hidden');
    UI.bg('title');
    Sound.bgm('court');
    const old = this.load();
    UI.screen(h('section', { class: 'home' },
      h('h1', {}, '1789', h('span', {}, '巴黎生存指南')),
      h('p', { class: 'q' }, '法国人为什么要推翻旧制度？革命留下了什么？'),
      h('div', { class: 'home-btns' },
        old && h('button', { class: 'btn', type: 'button', onclick: () => { this.save = old; if (old.mode === 'groups') this.groups(); else if (old.groups[0].done) this.ending(); else this.play(); } }, old.mode === 'class' ? '⏯ 继续上次（全班投影）' : '⏯ 继续上次'),
        h('button', { class: old ? 'btn ghost' : 'btn', type: 'button', onclick: () => this.confirmNew(old, () => { this.save = { version: 2, mode: 'solo', cur: 0, groups: [this.fresh('')] }; this.play(); }) }, '▶ 开始（个人／二人一组）'),
        h('button', { class: 'btn ghost', type: 'button', onclick: () => this.confirmNew(old, () => this.setupClass()) }, '📽 全班投影（老师操作）'),
        h('button', { class: 'btn ghost', type: 'button', onclick: () => this.confirmNew(old, () => this.setupGroups()) }, '👥 多组轮流（共用一台）'),
        h('button', { class: 'btn ghost', type: 'button', onclick: () => this.help() }, '📖 玩法说明')),
      h('p', { class: 'foot' }, `初二历史 · 法国大革命　${VERSION}（2026-12-29）`, h('br'), '© 2026 华联中学 · CHEW YEN HAN 制作')));
  },

  confirmNew(old, go) {
    if (!old) { go(); return; }
    UI.card(h('h2', {}, '开始新游戏？'), h('p', { class: 'lead' }, '上次的进度会被新的游戏取代。'),
      h('div', { class: 'btns' }, h('button', { class: 'btn', type: 'button', onclick: () => { UI.closeCard(); go(); } }, '开始新游戏'),
        h('button', { class: 'btn ghost', type: 'button', onclick: () => UI.closeCard() }, '取消')));
  },

  help() {
    const inGame = !$('hud').classList.contains('hidden');
    UI.card(
      h('h2', {}, '📖 玩法说明', h('small', {}, VERSION)),
      h('div', { class: 'help' },
        h('div', {}, h('h3', {}, '怎样玩'), h('ul', {},
          h('li', {}, '按「继续」或空格键看下一句。'),
          h('li', {}, '选择没有对错。六次选择里，哪一类选得最多，就走向哪一种结局。'),
          h('li', {}, '上方的愤怒、革命、王权会随选择变化，决定国王见你时的心情。'),
          h('li', {}, '⭐ 只来自8个课文任务：第一次答对得3星，看提示后答对得2星，两次都错得0星，看过答案就继续。'),
          h('li', {}, '「🎭 模拟情节」是游戏设计的；「📜 历史档案」才是史实。'),
          h('li', {}, '进度自动存在这台设备。'))),
        h('div', {}, h('h3', {}, '三种用法'), h('ul', {},
          h('li', {}, h('b', {}, '个人／二人一组：'), '约25分钟。两人轮流读和选，任务先讨论再作答。'),
          h('li', {}, h('b', {}, '全班投影：'), '老师操作，字体放大。选择由全班举手计票，任务有讨论倒计时，见国王时请三位同学各说一次。'),
          h('li', {}, h('b', {}, '多组轮流：'), '最多6组共用一台，每组进度分开保存。')))),
      h('p', { class: 'src' }, King.AI_ON ? '与国王对话时，你写的句子会经本游戏的服务器传给 Google Gemini 产生回答，本游戏不保存。请不要写个人资料。没有网络时会改用预设台词。老师若不想连 AI，在网址后加 ?ai=off。' : '现在是「不连 AI」模式：国王由预设台词回应，学生写的句子不会传出去。'),
      h('button', { class: 'btn', type: 'button', onclick: () => UI.closeCard() }, inGame ? '回到游戏' : '知道了'));
  },

  // ---------- 全班投影 ----------
  setupClass() {
    UI.card(h('h2', {}, '📽 全班投影', h('small', {}, '老师操作一台电脑')),
      h('ul', { class: 'rules' },
        h('li', {}, h('b', {}, '选身份、做选择：'), '老师念选项，全班举手。填上票数，或直接点最多人选的一项。'),
        h('li', {}, h('b', {}, '课文任务：'), '先按倒计时讨论，再举手或抽问，由老师点答案。'),
        h('li', {}, h('b', {}, '面见国王：'), '请三位同学各说一次，老师代为输入。'),
        h('li', {}, h('b', {}, '一节课做不完：'), '随时可以停。进度存在这台电脑，下一节按「继续上次」。')),
      h('div', { class: 'btns' },
        h('button', { class: 'btn', type: 'button', onclick: () => { this.save = { version: 2, mode: 'class', cur: 0, groups: [this.fresh('全班')] }; this.play(); } }, '开始 ▶'),
        h('button', { class: 'btn ghost', type: 'button', onclick: () => UI.closeCard() }, '取消')));
  },

  // ---------- 多组轮流 ----------
  setupGroups() {
    const inputs = [1, 2, 3, 4, 5, 6].map(n => h('input', { type: 'text', maxLength: 8, placeholder: `第${n}组`, 'aria-label': `第${n}组组名`, value: n <= 2 ? `第${n}组` : '' }));
    UI.card(h('h2', {}, '👥 多组轮流'), h('p', { class: 'lead' }, '填组名就好，不要写真实姓名。空格留空就不参加。'),
      h('div', { class: 'names' }, inputs),
      h('div', { class: 'btns' },
        h('button', { class: 'btn', type: 'button', onclick: () => {
          const names = inputs.map(i => i.value.trim()).filter(Boolean);
          if (!names.length) { UI.toast('至少要有一组。'); return; }
          this.save = { version: 2, mode: 'groups', cur: 0, groups: names.map(n => this.fresh(n)) };
          this.store(); UI.closeCard(); this.groups();
        } }, '建立小组'),
        h('button', { class: 'btn ghost', type: 'button', onclick: () => UI.closeCard() }, '取消')));
  },

  groups() {
    this.run++;
    Sound.stopVoice(); UI.closeCard(); this.hideTalk(); $('hud').classList.add('hidden');
    UI.bg('title'); Sound.bgm('court');
    UI.screen(h('section', { class: 'groups' }, h('h2', {}, '轮到哪一组？'),
      this.save.groups.map((g, i) => {
        const r = Scoring.computeReport(g, story), s = sceneOf(g.scene);
        return h('button', { class: 'group', type: 'button', onclick: () => { this.save.cur = i; this.store(); if (g.done) this.ending(); else this.play(); } },
          h('b', {}, g.name), h('span', {}, g.role ? story.roles[g.role].name : '未选身份'),
          h('span', {}, g.done ? "✅ 已完成" : `${s.chapter ? `第${s.chapter}章` : "开场"} · ${s.title}`), h('span', { class: 'st' }, `⭐ ${r.stars}/${r.maxStars}`));
      }),
      h('button', { class: 'btn ghost', type: 'button', onclick: () => this.home() }, '回主页')));
  },

  // ---------- 主流程 ----------
  async play() {
    const run = ++this.run;
    Classroom.set(this.save.mode === 'class');
    UI.closeCard(); UI.screen(); this.hideTalk();
    $('hud').classList.remove('hidden');
    while (run === this.run) {
      const g = this.g, s = sceneOf(g.scene);
      this.store();
      const ok = await this.playScene(s, run);
      if (!ok || run !== this.run) return;
      if (s.next === '@ending') { g.done = true; this.store(); this.ending(); return; }
      if (s.next === '@role') { const role = await this.pickRole(); if (run !== this.run) return; g.role = role; g.scene = story.roles[role].first; }
      else g.scene = s.next;
    }
  },

  async playScene(s, run) {
    const g = this.g, live = () => run === this.run;
    g.choices = g.choices.filter(c => c.scene !== s.id); // 重进同一幕时不重复计算
    if (s.debate) g.debate = null;
    this.hud(s);
    UI.bg(s.bg); Sound.bgm(s.bgm);
    for (let i = 0; i < s.lines.length; i++) { await this.say(s.lines[i], `${s.id}_${i}`); if (!live()) return false; }
    if (s.debate) {
      this.hideTalk();
      const meters = Scoring.metersNow(g, story.effects);
      $('hud-meters').classList.add('hidden');
      const log = await Debate.run({ roleKey: g.role, roleName: story.roles[g.role].name, meters });
      if (!live()) return false;
      g.debate = { covered: log.covered, offline: log.offline || log.usedScript, at: g.choices.length };
      this.meters();
      UI.bg(s.bg);
      $('hud-sim').classList.add('hidden');
      await this.say({ s: 'narrator', t: '回到真实历史：国王的命令没有人听。你接下来要去哪里？' }, 'king_after');
      if (!live()) return false;
    }
    if (s.choices) {
      const c = await this.choose(s.choices);
      if (!live()) return false;
      const before = Scoring.metersNow(g, story.effects);
      g.choices.push({ scene: s.id, path: c.p, text: c.t });
      this.meters(before);
      await this.say({ s: 'narrator', t: c.after }, `${s.id}_after_${c.p}`);
      if (!live()) return false;
    }
    if (s.outro) { await this.say(s.outro[g.role], `${s.id}_outro_${g.role}`); if (!live()) return false; }
    this.hideTalk(); Sound.stopVoice();
    if (s.task) {
      const r = await Cards.runTask(s.task);
      if (!live()) return false;
      g.tasks[s.task.id] = { stars: r.stars, attempt: r.attempt };
      this.store(); this.hud(s);
    }
    if (s.archive) { await Cards.showArchive(s.archive); if (!live()) return false; }
    return true;
  },

  hud(s) {
    const r = Scoring.computeReport(this.g, story);
    $('hud-title').textContent = s.chapter ? `第${s.chapter}章 ${s.title}` : s.title;
    $('hud-place').textContent = `${s.year} · ${s.location}`;
    $('hud-stars').textContent = `⭐ ${r.stars}/${r.maxStars}`;
    $('hud-group').textContent = [this.g.name, this.g.role && story.roles[this.g.role].name].filter(Boolean).join(' · ');
    $('hud-sim').classList.toggle('hidden', !s.sim);
    this.meters();
  },

  // 愤怒／革命／王权：选身份后一直显示；传入 before 时弹出这次选择的变化
  meters(before) {
    const EMO = { anger: '💢', revolution: '🔥', royal: '👑' }, N = Scoring.METER_NAMES, m = Scoring.metersNow(this.g, story.effects);
    const box = $('hud-meters');
    box.classList.toggle('hidden', !this.g.role);
    box.replaceChildren(...Object.keys(N).map(k => h('span', { class: 'bar ' + k }, `${EMO[k]}${N[k]}`, h('i', {}, h('em', { style: `width:${m[k]}%` })), h('b', {}, m[k]))));
    if (!before) return;
    const diff = Object.keys(N).map(k => [k, m[k] - before[k]]).filter(x => x[1]).map(([k, d]) => `${EMO[k]}${N[k]} ${d > 0 ? '+' : '−'}${Math.abs(d)}`);
    if (diff.length) UI.toast(`你的选择：${diff.join('　')}`);
  },

  hideTalk() { $('talk').classList.add('hidden'); this._next = null; },

  say(line, key) {
    const role = this.g.role;
    const name = line.s === 'narrator' ? '' : line.s === 'me' ? `你${role ? `（${story.roles[role].name}）` : ''}` : line.n;
    $('talk').classList.remove('hidden');
    $('talk').className = line.s === 'narrator' ? 'narr' : '';
    $('talk-name').textContent = name;
    Sound.say(line.s === 'me' && key.startsWith('estates') ? `${key}_${role}` : key);
    UI.type($('talk-text'), line.t);
    return new Promise(resolve => { this._next = () => { if (UI.finishTyping()) return; this._next = null; resolve(); }; });
  },

  next() { if (this._next && $('overlay').classList.contains('hidden')) this._next(); },

  choose(list) {
    this.hideTalk(); Sound.stopVoice();
    const order = list.map((_, i) => i).sort(() => Math.random() - 0.5);
    return new Promise(resolve => {
      const pick = n => { UI.screen(); resolve(list[order[n]]); };
      const vote = Classroom.on && Classroom.ballot(order.length, pick);
      UI.screen(h('section', { class: 'choose' }, h('h2', {}, Classroom.on ? '全班会怎么做？' : '你会怎么做？', h('small', {}, '没有对错，只影响结局')),
        Classroom.bar('老师念选项，全班举手。填票数，或直接点最多人选的一项。', 30),
        order.map((i, n) => {
          const b = h('button', { class: 'opt', type: 'button', onclick: () => pick(n) }, vote && h('i', { class: 'num' }, Classroom.letter(n)), list[i].t);
          return vote ? h('div', { class: 'poll' }, b, vote.inputs[n]) : b;
        }), vote && vote.button));
    });
  },

  pickRole() {
    this.hideTalk();
    return new Promise(resolve => {
      const roles = Object.entries(story.roles), pick = n => { UI.screen(); resolve(roles[n][0]); };
      const vote = Classroom.on && Classroom.ballot(roles.length, pick);
      UI.screen(h('section', { class: 'roles' }, h('h2', {}, Classroom.on ? '全班要当第三等级的哪一个人？' : '你是第三等级的哪一个人？'),
        Classroom.bar('老师介绍三个人，全班举手。填票数，或直接点最多人选的一位。'),
        h('div', {}, roles.map(([k, r], n) => {
          const b = h('button', { class: 'role', type: 'button', onclick: () => pick(n) }, h('img', { src: r.img, alt: r.name }), h('b', {}, r.name), h('span', {}, r.desc));
          return vote ? h('div', { class: 'seat' }, b, vote.inputs[n]) : b;
        })), vote && vote.button));
    });
  },

  // ---------- 结局：先看画面，再看报告 ----------
  ending() {
    this.run++;
    Classroom.set(this.save.mode === 'class');
    const r = Scoring.computeReport(this.g, story), e = story.endings[r.endingKey];
    UI.closeCard(); this.hideTalk(); $('hud').classList.add('hidden');
    UI.bg(e.bg); Sound.bgm(e.bgm); Sound.say('ending_' + r.endingKey);
    UI.screen(h('section', { class: 'finale' }, h('small', {}, Classroom.on ? '全班的结局' : '你的结局'), h('h2', {}, e.name), h('p', {}, e.text), h('blockquote', {}, e.line),
      h('button', { class: 'btn', type: 'button', onclick: () => this.report() }, Classroom.on ? '看全班的历史报告 ▶' : '看我的历史报告 ▶')));
  },

  report() {
    const g = this.g, r = Scoring.computeReport(g, story), e = story.endings[r.endingKey], mirror = story.mirrors[g.role][r.endingKey];
    Sound.stopVoice();
    const covered = (g.debate && g.debate.covered) || [];
    UI.screen(h('section', { class: 'end' },
      h('div', { class: 'end-l' },
        h('small', {}, [g.name, story.roles[g.role].name].filter(Boolean).join(' · ')),
        h('h2', {}, e.name),
        h('details', { class: 'why' }, h('summary', {}, `为什么是这个结局？${Scoring.PATHS.map(p => `${story.paths[p]} ${g.choices.filter(c => c.path === p).length}次`).join('　')}`),
          h('ul', {}, g.choices.map(c => h('li', {}, `${story.paths[c.path].split(' ')[0]} ${c.text}`))), h('p', {}, '选得最多的一类决定结局；次数相同，看最后选的是哪一类。换别的选择，就会走到另外两种结局。')),
        h('h3', {}, '🪞 真实历史里，像你这样的人'), h('p', {}, mirror),
        h('h3', {}, '⏳ 后来的法国'), h('ul', { class: 'after' }, story.after.map(([y, t]) => h('li', {}, h('b', {}, y), t)))),
      h('div', { class: 'end-r' },
        h('div', { class: 'score' }, `⭐ ${r.stars}`, h('span', {}, ` / ${r.maxStars}`)),
        h('p', { class: 'first' }, `第一次就答对 ${r.firstTry} 题　看提示后答对 ${r.second} 题　没答对 ${r.missed} 题`),
        h('ul', { class: 'rows' }, r.rows.map(x => h('li', { class: 'r' + x.attempt }, h('span', {}, x.label), h('em', {}, x.result), h('span', {}, '★'.repeat(x.stars) + '☆'.repeat(3 - x.stars))))),
        h('p', { class: 'src' }, `与国王对话：${Scoring.outcomeFrom(covered.length)}（说到 ${covered.length} 个重点，不计分）`),
        h('h3', {}, '✍️ 想一想，写下来'),
        Classroom.bar('先让同学两人讨论，再抽问；最后才打开「思考方向」。', 60),
        h('ol', { class: 'think' }, story.review.map(q => h('li', {}, q.q, h('details', {}, h('summary', {}, '看思考方向'), h('p', {}, q.dir), h('p', {}, `参考例子：${q.eg}`))))),
        h('div', { class: 'btns' },
          this.save.mode === 'groups' ? h('button', { class: 'btn', type: 'button', onclick: () => this.groups() }, '换下一组') : h('button', { class: 'btn', type: 'button', onclick: () => this.home() }, '回主页'),
          h('button', { class: 'btn ghost', type: 'button', onclick: () => { this.save.groups[this.save.cur] = this.fresh(g.name); this.play(); } }, '换个身份再玩')))));
  }
};

$('talk').addEventListener('click', () => Game.next());
document.addEventListener('keydown', e => {
  if (!['Space', 'Enter'].includes(e.code) || /TEXTAREA|INPUT|BUTTON|SUMMARY/.test(document.activeElement.tagName)) return;
  e.preventDefault(); Game.next();
});
$('btn-help').addEventListener('click', () => { if ($('overlay').classList.contains('hidden')) Game.help(); });
$('btn-menu').addEventListener('click', () => { if (Game.save.mode === 'groups') Game.groups(); else Game.home(); });
$('btn-voice').addEventListener('click', () => { const on = Sound.toggleVoice(); $('btn-voice').classList.toggle('off', !on); UI.toast(on ? '语音已打开' : '语音已关闭'); });
$('btn-voice').classList.toggle('off', !Sound.voiceOn);
const showMusic = () => { $('btn-music').classList.toggle('off', !Sound.musicOn); $('vol-range').value = Sound.musicOn ? Math.round(Sound.volume * 100) : 0; };
$('btn-music').addEventListener('click', () => { UI.toast(Sound.toggleMusic() ? '音乐已打开' : '音乐已关闭'); showMusic(); });
$('vol-range').addEventListener('input', e => { Sound.setVolume(e.target.value / 100); $('btn-music').classList.toggle('off', !Sound.musicOn); });
showMusic();
// 浏览器规定要先点一下页面才能放音乐
['pointerdown', 'pointerup', 'keydown'].forEach(t => document.addEventListener(t, () => Sound.resume()));
Game.home();
