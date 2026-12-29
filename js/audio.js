// 配乐（随剧情淡入淡出）、旁白与对白（预先生成的语音）
const Sound = (() => {
  const KEY = 'paris1789_sound';
  const pref = Object.assign({ volume: 0.35, voice: true }, read());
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
    const old = track;
    if (old) fade(old, 0, 1200, () => { old.pause(); old.src = ''; });
    const el = track = new Audio(`assets/bgm/${name}.mp3`);
    el.loop = true;
    el.volume = 0;
    el.play().then(() => { if (el === track) fade(el, level(), 1500); }).catch(() => { if (el === track) current = null; });
  }

  // 说话时压低配乐，听得清楚
  const level = () => pref.volume * (voice && !voice.paused && !voice.ended ? 0.45 : 1);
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
    if (track) fade(track, pref.volume * 0.45, 300);
    u.onend = () => { if (mine === token && track) fade(track, pref.volume, 300); };
    speechSynthesis.speak(u);
  }

  return {
    bgm, say, speak, stopVoice,
    get volume() { return pref.volume; }, get voiceOn() { return pref.voice; },
    setVolume(v) { pref.volume = Math.max(0, Math.min(1, v)); save(); if (track) { clearInterval(track._fade); track.volume = level(); } },
    toggleVoice() { pref.voice = !pref.voice; save(); if (!pref.voice) stopVoice(); return pref.voice; }
  };
})();
