// 课文任务（单选、多选、配对、排序、史实判断）与历史档案卡
const Cards = {
  SOURCE: '📘 出处：马来西亚华文独中教科书——初中历史第二册',

  showArchive(a) {
    return new Promise(resolve => {
      const row = (label, text, cls) => h('div', { class: 'row ' + (cls || '') }, h('b', {}, label), h('span', {}, text));
      UI.card(
        h('h2', {}, `📜 历史档案 · ${a.title}`),
        h('div', { class: a.source ? 'arch' : '' },
          a.source && h('figure', {}, h('img', { src: a.source.img, alt: a.source.cap }), h('figcaption', {}, `史料：${a.source.cap}`)),
          h('div', {},
            row(a.tag || '📘 课文', a.textbook, 'tb'),
            row('🔎 为什么', a.why),
            row('❓ 想一想', a.think),
            a.extend && h('details', {}, h('summary', {}, '延伸阅读（课外，可不读）'), h('p', {}, a.extend)))),
        h('p', { class: 'src' }, a.ref || this.SOURCE),
        h('button', { class: 'btn', type: 'button', onclick: () => { UI.closeCard(); resolve(); } }, '继续 ▶'));
    });
  },

  runTask(task) {
    const NAMES = { single: '单选', multi: '多选', order: '排序', match: '配对', judge: '史实还是误解？' };
    const give = () => { result = { correct: false, stars: Scoring.starsFor(3), attempt: 3 }; };
    const o = task.options;
    const blank = () => (task.type === 'single' ? null : task.type === 'match' ? task.left.map(() => null) : task.type === 'judge' ? o.map(() => null) : []);
    // 选项次序每次打乱，避免正确答案总在同一个位置
    const show = o.map((_, i) => i);
    if (task.type !== 'judge') for (let i = show.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [show[i], show[j]] = [show[j], show[i]]; }
    if (task.type === 'order' && show.every((v, i) => v === task.answer[i])) show.reverse();

    let attempt = 1, sel = blank(), result = null;
    const bar = Classroom.bar('先讨论，再举手或抽问，由老师点答案。', 60);
    const mark = i => (Classroom.on ? h('i', { class: 'num' }, Classroom.letter(show.indexOf(i))) : null);
    const ready = () => (task.type === 'multi' ? sel.length > 0 : task.type === 'order' ? sel.length === o.length : Array.isArray(sel) && sel.every(v => v !== null));

    const answer = () => {
      const li = t => h('li', {}, t);
      if (task.type === 'single') return h('p', {}, o[task.answer]);
      if (task.type === 'multi') return h('ul', {}, task.answer.map(i => li(o[i])));
      if (task.type === 'order') return h('ol', {}, task.answer.map(i => li(o[i])));
      if (task.type === 'match') return h('ul', {}, task.left.map((l, r) => li(`${l} → ${o[task.answer[r]]}`)));
      return h('ul', {}, o.map((s, r) => li(`${task.answer[r] ? '✔ 史实' : '✘ 误解'}：${s}`)));
    };

    return new Promise(resolve => {
      const submit = response => {
        const ok = Scoring.checkAnswer(task, response);
        if (ok) result = { correct: true, stars: Scoring.starsFor(attempt), attempt };
        else if (attempt === 1) { attempt = 2; sel = blank(); }
        else give();
        render(true);
      };
      const opt = (label, on, fn, cls) => h('button', { type: 'button', class: `opt ${cls || ''} ${on ? 'sel' : ''}`, 'aria-pressed': String(!!on), onclick: fn }, label);

      const body = () => {
        if (task.type === 'single') return show.map(i => opt([mark(i), o[i]], false, () => submit(i)));
        if (task.type === 'multi') return show.map(i => opt([mark(i), `${sel.includes(i) ? '☑' : '☐'} ${o[i]}`], sel.includes(i), () => { sel = sel.includes(i) ? sel.filter(x => x !== i) : [...sel, i]; render(); }));
        if (task.type === 'order') {
          return [show.map(i => { const p = sel.indexOf(i); return opt([h('i', { class: 'num' }, p >= 0 ? p + 1 : '·'), o[i]], p >= 0, () => { if (p < 0) { sel = [...sel, i]; render(); } }); }),
            h('button', { type: 'button', class: 'link', onclick: () => { sel = []; render(); } }, '↺ 重新点选')];
        }
        if (task.type === 'match') return task.left.map((l, r) => h('div', { class: 'pair' }, h('b', {}, l), h('div', {}, show.map(i => opt(o[i], sel[r] === i, () => { sel[r] = i; render(); }, 'small')))));
        return o.map((t, r) => h('div', { class: 'judge' }, h('span', {}, t),
          opt('史实', sel[r] === true, () => { sel[r] = true; render(); }, 'small'), opt('误解', sel[r] === false, () => { sel[r] = false; render(); }, 'small')));
      };

      const render = top => {
        const y = $('card').scrollTop;
        const head = [h('h2', {}, `⭐ 课文任务 · ${task.label}`, h('small', {}, `${NAMES[task.type]} · ${attempt === 1 ? '第一次作答' : result ? '已作答' : '最后一次机会'}`)), h('p', { class: 'lead' }, task.prompt)];
        if (result) {
          UI.card(head,
            h('p', { class: result.correct ? 'ok' : 'no' }, result.correct ? `✅ 答对了！获得 ${'⭐'.repeat(result.stars)}` : '❌ 这一题没答对，0 星。看一看正确答案，记住它。'),
            h('div', { class: 'answer' }, h('b', {}, '正确答案'), answer()),
            h('div', { class: 'row' }, h('b', {}, '🔎 说明'), h('span', {}, task.explain)),
            h('button', { class: 'btn', type: 'button', onclick: () => { UI.closeCard(); resolve(result); } }, '继续 ▶'));
          return;
        }
        UI.card(head, bar,
          attempt === 2 && h('p', { class: 'hint' }, `💡 还不对。提示：${task.hint}`, h('br'), '还有一次机会，答对得 ⭐⭐。再错就看答案，然后继续故事。'),
          h('div', { class: 'opts' }, body()),
          h('div', { class: 'btns' },
            task.type !== 'single' && h('button', { class: 'btn', type: 'button', disabled: !ready(), onclick: () => submit(sel) }, '提交答案'),
            attempt === 2 && h('button', { class: 'btn ghost', type: 'button', onclick: () => { give(); render(true); } }, '不重做，直接看答案（0 星）')));
        if (!top) $('card').scrollTop = y;
      };
      render(true);
    });
  }
};
