// 御前对话画面：准备卡 → 三次发言 → 你的觐见小结 → 模拟与真实历史对照
const Debate = {
  REAL: [
    '6月23日，国王宣布国民议会的决定无效，命令三个等级分开开会。',
    '平民代表拒绝离开。代表米拉波说，除非动用刺刀，否则他们决不走（大意）。',
    '6月27日，国王让步，叫教士和贵族加入国民议会；同时却调动军队，逼近巴黎。'
  ],

  async run({ roleKey, roleName, meters }) {
    const mode = await this.prepare(meters);
    const log = await this.talk({ roleKey, roleName, meters, mode });
    await this.summary(log);
    return log;
  },

  prepare(meters) {
    return new Promise(resolve => {
      const go = mode => { UI.closeCard(); resolve(mode); };
      UI.card(
        h('h2', {}, '👑 你有三次机会说服国王', h('small', {}, '模拟情节 · 不计分')),
        h('p', { class: 'lead' }, '路易十六只听有道理的话。先想好：你要替第三等级说什么？'),
        Classroom.bar('全班先讨论，再选三位同学，每人对国王说一次。', 60),
        h('div', { class: 'topics' }, King.TOPICS.map(t => h('div', {}, h('b', {}, t.name), h('span', {}, t.ask)))),
        h('ul', { class: 'rules' },
          h('li', {}, '每次说一个要求，再加一个理由。说错不扣分，不懂可以按「💡 提示」。'),
          h('li', {}, `国王现在的心情：${King.MOODS[Scoring.moodFrom(meters)]}（由你之前的选择决定）。`),
          h('li', {}, '说完三次，对话就结束。离题的话，国王会叫你重说。'),
          h('li', {}, King.AI_ON ? '你写的句子会传给 Google 的 AI。不要写真实姓名、学校、电话或任何个人资料。' : '现在是「不连 AI」模式：你写的句子只留在这台设备上。')),
        h('div', { class: 'btns' },
          h('button', { class: 'btn', type: 'button', onclick: () => go(King.AI_ON ? 'ai' : 'script') }, King.AI_ON ? '✍️ 自己说（AI 扮演国王）' : '✍️ 自己说（预设国王回应）'),
          h('button', { class: 'btn ghost', type: 'button', onclick: () => go('cards') }, '🗂️ 用句子卡说（不用 AI）')));
    });
  },

  talk({ roleKey, roleName, meters, mode }) {
    const offline = mode !== 'ai', cards = mode === 'cards';
    return new Promise(resolve => {
      const m = { ...meters };
      let mood = Scoring.moodFrom(m), round = 1, offCount = 0, busy = false, covered = [], history = [], usedScript = false, ended = false;
      const log = { offline, turns: [], covered: [], usedScript: false };

      UI.bg('king_' + mood, 'king');
      const chat = h('div', { class: 'chat', 'aria-live': 'polite' });
      const moodTag = h('span', { class: 'mood' });
      const count = h('span', { class: 'count' });
      const bars = h('div', { class: 'bars' });
      const badges = h('div', { class: 'badges' });
      const foot = h('div', { class: 'say' });
      UI.screen(h('section', { class: 'king' },
        h('div', { class: 'king-top' }, h('div', {}, h('b', {}, '👑 路易十六'), moodTag), count, bars),
        chat, badges, foot));

      const LABEL = { anger: '民怒', revolution: '革命', royal: '王权' };
      const drawStatus = () => {
        moodTag.textContent = King.MOODS[mood];
        count.textContent = ended ? '觐见结束' : `第 ${round} / ${King.ROUNDS} ${Classroom.on ? '位同学' : '次'}发言`;
        bars.replaceChildren(h('small', {}, '模拟数值'), ...Object.keys(LABEL).map(k => h('div', { class: 'bar ' + k, title: `${LABEL[k]} ${m[k]}` }, h('span', {}, LABEL[k]), h('i', {}, h('em', { style: `width:${m[k]}%` })))));
        badges.replaceChildren(h('small', {}, '你说到的重点：'), ...King.TOPICS.map(t => h('span', { class: covered.includes(t.id) ? 'on' : '' }, (covered.includes(t.id) ? '✔ ' : '') + t.name)));
      };
      const bubble = (who, text, cls) => { const b = h('div', { class: `bub ${cls}` }, h('b', {}, who), h('p', {}, text)); chat.append(b); chat.scrollTop = chat.scrollHeight; return b; };

      const kingSays = async (text, key) => {
        const b = bubble('路易十六', '', 'k'), p = b.querySelector('p');
        if (key) Sound.say(key); else Sound.speak(text);
        const roll = setInterval(() => { chat.scrollTop = chat.scrollHeight; }, 120);
        await UI.type(p, text, 38);
        clearInterval(roll);
        chat.scrollTop = chat.scrollHeight;
      };

      const send = async raw => {
        if (busy || ended) return;
        const check = King.checkMessage(raw);
        if (!check.ok) { UI.toast(check.tip); return; }
        busy = true;
        bubble(Classroom.on ? `第${round}位同学（${roleName}）` : `你（${roleName}）`, check.text, 'me');
        foot.replaceChildren(h('p', { class: 'wait' }, '国王正在思考……'));
        const r = await King.respond({ role: roleKey, message: check.text, history, covered, round, mood, meters: m }, { offline });
        if (r.source === 'script') { usedScript = true; if (!offline) UI.toast('AI 没有回应，这次由预设台词代替。'); }
        const free = r.offTopic && offCount < King.FREE_RETRIES;
        if (r.offTopic) offCount++;
        const fresh = r.points.filter(p => !covered.includes(p));
        covered = [...covered, ...fresh];
        if (fresh.length) { m.revolution = Scoring.clamp(m.revolution + 6 * fresh.length); m.royal = Scoring.clamp(m.royal - 8 * fresh.length); m.anger = Scoring.clamp(m.anger - 3); }
        if (r.mood !== mood) { mood = r.mood; UI.bg('king_' + mood, 'king'); }
        if (mood === 'angry') UI.shake();
        chat.append(h('p', { class: 'cue' }, King.STAGE[mood]));
        history = [...history, { from: 'player', text: check.text }, { from: 'king', text: r.reply }].slice(-6);
        log.turns.push({ round, me: check.text, king: r.reply, points: r.points, offTopic: r.offTopic, source: r.source });
        drawStatus();
        await kingSays(r.reply);
        if (!free) round++;
        busy = false;
        if (round > King.ROUNDS) finish(); else { drawStatus(); drawInput(); }
        chat.scrollTop = chat.scrollHeight;
      };

      const finish = () => {
        ended = true;
        log.covered = covered; log.usedScript = usedScript;
        drawStatus();
        foot.replaceChildren(h('button', { class: 'btn', type: 'button', onclick: () => { Sound.stopVoice(); UI.screen(); resolve(log); } }, '退下，看看这次觐见的结果 ▶'));
      };

      const coach = () => Classroom.bar(round > 1 || log.turns.length ? `问全班：国王说得有道理吗？可以怎样反驳？再请第${round}位同学发言。` : '请第1位同学说一个要求和一个理由，老师代为输入。', 30);

      const drawInput = () => {
        if (cards) {
          const left = King.TOPICS.filter(t => !covered.includes(t.id));
          foot.replaceChildren(...[coach()].filter(Boolean), h('p', {}, '选一张句子卡，对国王说：'), h('div', { class: 'cards' }, left.map(t => h('button', { class: 'opt small', type: 'button', onclick: () => send(t.example) }, h('b', {}, t.name), t.example))));
          return;
        }
        const box = h('textarea', { maxLength: King.MAX_LEN, rows: 2, placeholder: '陛下，……（一个要求 + 一个理由）', 'aria-label': '对国王说的话' });
        const left = h('small', { class: 'left' }, `0 / ${King.MAX_LEN}`);
        box.addEventListener('input', () => { left.textContent = `${box.value.length} / ${King.MAX_LEN}`; });
        box.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); send(box.value); } });
        const tips = h('div', { class: 'tips hidden' }, King.TOPICS.filter(t => !covered.includes(t.id)).map(t => {
          const more = h('span', { class: 'ex hidden' }, `例句：${t.example}`);
          return h('div', {}, h('b', {}, t.name), h('span', {}, t.ask),
            h('button', { type: 'button', class: 'link', onclick: () => { box.value = t.starter; box.dispatchEvent(new Event('input')); box.focus(); } }, '用这个开头'),
            h('button', { type: 'button', class: 'link', onclick: () => more.classList.toggle('hidden') }, '看例句'), more);
        }));
        foot.replaceChildren(...[coach()].filter(Boolean), tips, h('div', { class: 'line' }, box,
          h('div', { class: 'side' }, h('button', { class: 'btn', type: 'button', onclick: () => send(box.value) }, '上奏'),
            h('button', { class: 'btn ghost', type: 'button', onclick: () => tips.classList.toggle('hidden') }, '💡 提示'), left)));
        box.focus({ preventScroll: true });
      };

      drawStatus();
      busy = true;
      foot.replaceChildren(h('p', { class: 'wait' }, '国王看着你……'));
      kingSays(King.OPENING[mood], 'king_open_' + mood).then(() => { busy = false; drawInput(); });
    });
  },

  summary(log) {
    const n = log.covered.length;
    return new Promise(resolve => {
      const second = () => UI.card(
        h('h2', {}, '⚖️ 模拟与真实历史'),
        h('div', { class: 'split' },
          h('div', { class: 'simu' }, h('h3', {}, '🎭 你的模拟觐见'), h('p', {}, `你对国王说了 ${log.turns.filter(t => !t.offTopic).length} 次有内容的话，说到 ${n} 个重点。`), h('p', {}, '这段对话是游戏设计的，历史上没有发生。')),
          h('div', { class: 'real' }, h('h3', {}, '📜 真实历史'), h('ol', {}, this.REAL.map(t => h('li', {}, t))))),
        h('p', { class: 'hint' }, '记住：巴士底狱不是因为「你谈判失败」才被攻陷，而是因为国王与贵族企图用武力镇压国民议会。'),
        h('button', { class: 'btn', type: 'button', onclick: () => { UI.closeCard(); resolve(); } }, '回到1789年 ▶'));
      UI.card(
        h('h2', {}, '🗣️ 你的觐见小结', h('small', {}, '不计分')),
        h('p', { class: 'lead' }, n >= 3 ? `你说到了 ${n} 个重点，国王几乎无话可说！` : n > 0 ? `你说到了 ${n} 个重点。看看还可以补充什么。` : '这次还没说到重点。看看下面的参考说法。'),
        h('div', { class: 'review' }, King.TOPICS.map(t => h('div', { class: log.covered.includes(t.id) ? 'on' : '' }, h('b', {}, `${log.covered.includes(t.id) ? '✔' : '○'} ${t.name}`), h('span', {}, `参考说法：${t.example}`)))),
        h('button', { class: 'btn', type: 'button', onclick: second }, '真实历史是怎样的？ ▶'));
    });
  }
};
