// 全班投影：老师操作，全班举手。负责放大字体、提示老师下一步、讨论倒计时、举手计票
const Classroom = {
  on: false,
  set(on) { this.on = !!on; document.body.classList.toggle('proj', this.on); },
  letter: i => 'ABCDEFGH'[i],

  // 票数最多的一项；没有人投票或票数相同时回传 -1
  winner(votes) {
    const n = votes.map(v => Math.max(0, Math.floor(Number(v) || 0))), top = Math.max(...n);
    return top > 0 && n.filter(v => v === top).length === 1 ? n.indexOf(top) : -1;
  },

  // 给老师看的一行提示，附讨论倒计时；非投影模式不显示
  bar(text, secs) {
    if (!this.on) return null;
    let timer = 0;
    const btn = secs && h('button', { type: 'button', class: 'clock', onclick: () => {
      clearInterval(timer);
      let left = secs;
      btn.className = 'clock run'; btn.textContent = `⏱ ${left}`;
      timer = setInterval(() => {
        if (!btn.isConnected) { clearInterval(timer); return; }
        left--;
        if (left > 0) { btn.textContent = `⏱ ${left}`; return; }
        clearInterval(timer); btn.className = 'clock done'; btn.textContent = '时间到';
      }, 1000);
    } }, `⏱ 讨论 ${secs} 秒`);
    return h('div', { class: 'teach' }, h('span', {}, `🧑‍🏫 ${text}`), btn);
  },

  // 举手计票：填票数后按「按票数决定」；老师也可以直接点选项
  ballot(count, pick) {
    const inputs = Array.from({ length: count }, (_, i) => h('input', { type: 'number', min: 0, max: 99, class: 'vote', placeholder: '票', 'aria-label': `${this.letter(i)} 的票数` }));
    const decide = () => { const w = this.winner(inputs.map(i => i.value)); if (w < 0) UI.toast(inputs.some(i => Number(i.value) > 0) ? '票数相同，请再举手一次，或直接点选一项。' : '先填举手人数，或直接点选一项。'); else pick(w); };
    inputs.forEach(i => i.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); decide(); } }));
    return { inputs, button: h('button', { class: 'btn', type: 'button', onclick: decide }, '🖐 按票数决定 ▶') };
  }
};
if (typeof module !== 'undefined' && module.exports) module.exports = { Classroom };
