// 配乐（随剧情淡入淡出）、旁白与对白（预先生成的语音）
const Sound = (() => {
  const KEY = 'paris1789_sound2';
  const DEFAULT = 0.6, DUCK = 0.45; // 配乐默认音量；说话时压低到几成
  const pref = Object.assign({ volume: DEFAULT, voice: true, music: true }, read());
  let track = null, current = null, voice = null, token = 0;

  function read() { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(pref)); } catch (e) {} }

  function fade(el, to, ms, done) {
    const from = el.volume, t0 = performance.now();
    clearInterval(el._fade);
    el._fade = setInterval(() => {
      const k = Math.min(1, (performance.now() - t0) / ms);
      el.volume = Math.max(0, Math.min(1, from + (to - from) * k));
      if (k === 1) { clearInterval(el._fade); if (done) done(); }
    }, 50);
  }

  function bgm(name) {
    if (!name || name === current) return;
    current = name;
    start();
  }

  function start() {
    const name = current, old = track;
    if (old) fade(old, 0, 1200, () => { old.pause(); old.src = ''; });
    const el = track = new Audio(`assets/bgm/${name}.mp3`);
    el.loop = true;
    el.volume = 0;
    el.play().then(() => { if (el === track) fade(el, level(), 1500); }).catch(() => {});
  }

  // 浏览器在玩家点画面以前不准放音乐；每次点画面都检查，没在播就补播
  function resume() { if (current && track && track.paused) start(); }

  // 说话时压低配乐，听得清楚
  const speaking = () => (voice && !voice.paused && !voice.ended) || ('speechSynthesis' in window && speechSynthesis.speaking);
  const level = () => (pref.music ? pref.volume * (speaking() ? DUCK : 1) : 0);
  function duck() { if (track) fade(track, level(), 300); }

  function stopVoice() {
    token++;
    if (voice) { voice.pause(); voice = null; }
    try { speechSynthesis.cancel(); } catch (e) {}
    duck();
  }

  function say(key) {
    stopVoice();
    if (!pref.voice || !key) return;
    const el = voice = new Audio(`assets/voices/${key}.mp3`);
    el.onended = duck;
    el.play().then(duck).catch(() => {});
  }

  // 国王的即时回答没有录音，用浏览器朗读
  function speak(text) {
    stopVoice();
    if (!pref.voice || !('speechSynthesis' in window)) return;
    const mine = token;
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'zh-CN'; u.rate = 0.95; u.pitch = 0.7;
    const v = speechSynthesis.getVoices().filter(x => /^zh[-_]?(CN|Hans)?/i.test(x.lang));
    u.voice = v.find(x => /Yunyang|Yunjian|Yunxi|Kangkang/i.test(x.name)) || v[0] || null;
    u.onend = () => { if (mine === token) duck(); };
    speechSynthesis.speak(u);
    if (track && pref.music) fade(track, pref.volume * DUCK, 300);
  }

  return {
    bgm, say, speak, stopVoice, resume,
    get volume() { return pref.volume; }, get voiceOn() { return pref.voice; }, get musicOn() { return pref.music && pref.volume > 0; },
    setVolume(v) { pref.volume = Math.max(0, Math.min(1, v)); pref.music = pref.volume > 0; save(); if (track) { clearInterval(track._fade); track.volume = level(); } },
    toggleMusic() {
      pref.music = !(pref.music && pref.volume > 0);
      if (pref.music && !pref.volume) pref.volume = DEFAULT;
      save(); duck(); return pref.music;
    },
    toggleVoice() { pref.voice = !pref.voice; save(); if (!pref.voice) stopVoice(); return pref.voice; }
  };
})();
