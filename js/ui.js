// 画面小工具。所有文字都用 textContent 写入，学生或 AI 的文字不会被当成网页代码执行。
const $ = id => document.getElementById(id);
function h(tag, props, ...kids) {
  const el = document.createElement(tag);
  Object.entries(props || {}).forEach(([k, v]) => {
    if (v === undefined || v === null || v === false) return;
    if (k === 'class') el.className = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k in el && k !== 'list') el[k] = v;
    else el.setAttribute(k, v);
  });
  kids.flat(Infinity).forEach(c => { if (c !== undefined && c !== null && c !== false) el.append(c.nodeType ? c : String(c)); });
  return el;
}

const UI = {
  _bg: '', _front: 'a',
  bg(name, dir = 'bg') {
    const url = `assets/${dir}/${name}.jpg`;
    if (url === this._bg) return;
    this._bg = url;
    const next = this._front === 'a' ? 'b' : 'a';
    const img = new Image();
    const show = () => {
      if (this._bg !== url) return;
      const el = $('bg-' + next), old = $('bg-' + this._front);
      el.style.backgroundImage = `url("${url}")`;
      el.className = 'bg show ' + (dir === 'king' ? 'still' : 'pan');
      old.classList.remove('show');
      this._front = next;
    };
    img.onload = show;
    img.onerror = show;
    img.src = url;
  },
  shake() { const s = $('stage'); s.classList.remove('shake'); void s.offsetWidth; s.classList.add('shake'); },
  card(...kids) {
    const c = $('card');
    c.replaceChildren(...kids.flat().filter(Boolean));
    $('overlay').classList.remove('hidden');
    c.scrollTop = 0;
    return c;
  },
  closeCard() { $('overlay').classList.add('hidden'); $('card').replaceChildren(); },
  toast(text) {
    const t = $('toast'); t.textContent = text; t.classList.remove('hidden');
    clearTimeout(this._t); this._t = setTimeout(() => t.classList.add('hidden'), 3200);
  },
  screen(...kids) { $('screen').replaceChildren(...kids.flat().filter(Boolean)); },
  // 逐字显示；再按一次就整句显示
  type(el, text, speed = 32) {
    clearInterval(this._type);
    el.textContent = '';
    let i = 0;
    return new Promise(resolve => {
      const finish = () => { clearInterval(this._type); el.textContent = text; this._finish = null; resolve(); };
      this._finish = finish;
      this._type = setInterval(() => { i++; el.textContent = text.slice(0, i); if (i >= text.length) finish(); }, speed);
    });
  },
  finishTyping() { if (this._finish) { this._finish(); return true; } return false; }
};
if (typeof module !== 'undefined' && module.exports) module.exports = { h, UI };
