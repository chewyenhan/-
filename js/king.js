// 与路易十六对话：论点、提示、离线台词与 Worker 连线
// 有网络时由 AI 扮演国王；没有网络、AI 出错或选用句子卡时，由预设台词回应。
const King = (() => {
  const ROUNDS = 3;            // 有效发言次数
  const FREE_RETRIES = 2;      // 离题不扣次数的上限，之后照算，保证对话一定会结束
  const MAX_LEN = 120;
  const LOCAL = typeof location !== 'undefined' && /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  const API = LOCAL ? '/v2/king' : 'https://paris-ai.chewyenhan.workers.dev/v2/king';
  // 网址加 ?ai=off：完全不连 AI，学生仍可自己打字，由预设国王回应，句子不离开这台设备
  const aiEnabled = search => !/[?&]ai=off(&|$)/.test(search || '');
  const AI_ON = aiEnabled(typeof location !== 'undefined' ? location.search : '');
  const MOODS = { weary: '疲惫厌倦', proud: '高傲冷淡', angry: '烦躁不满', fear: '不安惊慌' };

  const TOPICS = [
    {
      id: 'vote', name: '表决方式', words: /一人一票|按人|人数|表决|投票|一级一票|个人为单位|一个人一票/,
      ask: '「一级一票」对谁有利？你希望怎样表决？', starter: '陛下，如果一级只有一票，……',
      example: '陛下，如果一级只有一票，教士和贵族合起来就是2比1，我们人再多也没有用。表决应该以个人为单位。',
      reply: '一级一票，是祖先留下的规矩。你要朕当着贵族的面，把它推翻？'
    },
    {
      id: 'privilege', name: '免税特权', words: /免税|特权|不公平|公平|平等|贵族|教士|阶级|等级/,
      ask: '谁不用交税？谁交得最重？这样公平吗？', starter: '陛下，教士和贵族……，而平民……',
      example: '陛下，教士和贵族坐拥庞大资产却不用交税，财政重担全落在平民身上，这不公平。',
      reply: '教士为国祈祷，贵族为朕打仗，这就是他们的贡献。……不过，你们的担子，确实太重了。'
    },
    {
      id: 'finance', name: '财政危机', words: /国库|财政|挥霍|战争|打仗|债|账|花钱|没钱|开支|浪费/,
      ask: '国库为什么会空？只向平民加税，能解决吗？', starter: '陛下，国库空虚是因为……，所以……',
      example: '陛下，国库空虚是因为连年战争和王室挥霍。只向平民加税没有用，应该公开账目，让人人都分担。',
      reply: '你竟敢过问王室的账目！……可是财政大臣也说过，国库撑不了多久。'
    },
    {
      id: 'constitution', name: '宪法与王权', words: /宪法|权力|王权|限制|法律|国民议会|主权|守法|自由/,
      ask: '国王一个人说了算，会有什么问题？', starter: '陛下，国家需要宪法，因为……',
      example: '陛下，国家需要宪法，因为国王也要守法。这样谁也不能随便加税，或者不经审判就抓人。',
      reply: '法律就是朕的旨意，朕的权力来自上帝。你要用一张纸，绑住朕的手吗？'
    },
    {
      id: 'bread', name: '百姓的面包', words: /面包|饥|饿|粮|物价|涨价|穷|百姓|人民|农民|孩子|生活/,
      ask: '普通人家现在过得怎样？国王为什么应该关心？', starter: '陛下，您的子民正在……，如果……',
      example: '陛下，您的子民排队也买不到面包。如果再不改革，饥饿的人会越来越愤怒。',
      reply: '朕也听说面包又涨价了……冰雹和严冬，难道也要怪朕吗？'
    }
  ];

  const OPENING = {
    weary: '朕昨晚又没有睡好……说吧，第三等级还想要什么？',
    proud: '一个平民，也敢站在这里？朕给你三句话的时间。',
    angry: '又是抱怨！朕的耳朵已经听够了。你最好说点有用的。',
    fear: '外面那些人……他们还在喊吗？快说，你们到底想要什么？'
  };
  const OFFTOPIC = '朕听不懂你在说什么。这里是凡尔赛，说说你们第三等级的困难！';
  const REPEAT = '这一点，朕已经听过了。你还有别的理由吗？';
  const CLOSING = [
    '说了半天，朕还是不明白你们要什么。退下吧。',
    '你的话，朕听见了。但是祖先的规矩，不能说改就改。退下吧。',
    '你比朕的大臣还敢说真话……朕会想一想。但三个等级，仍然要分开开会。',
    '朕……无法反驳你。可是朕身边的人，绝不会答应。你走吧，趁朕还没有改变主意。'
  ];
  const STAGE = {
    weary: '（国王用手撑着头，叹了一口气。）', proud: '（国王抬起下巴，大臣们偷偷冷笑。）',
    angry: '（国王一掌拍在扶手上，大厅里鸦雀无声。）', fear: '（国王抓紧胸前的绶带，看了一眼窗外。）'
  };

  const topic = id => TOPICS.find(t => t.id === id);
  const detect = text => TOPICS.filter(t => t.words.test(text)).map(t => t.id);
  const closingFor = n => CLOSING[Math.max(0, Math.min(CLOSING.length - 1, n))];

  // 发送前检查：太短、太长、像个人资料的内容不送出
  function checkMessage(text) {
    const s = String(text || '').trim();
    if (s.length < 4) return { ok: false, tip: '太短了，国王听不明白。试着写一个完整的句子。' };
    if (s.length > MAX_LEN) return { ok: false, tip: `太长了，请控制在 ${MAX_LEN} 字以内。` };
    if (/[\w.+-]+@[\w-]+\.\w+/.test(s) || /\d[\d\s-]{6,}\d/.test(s)) {
      return { ok: false, tip: '请不要写电邮、电话或证件号码。' };
    }
    return { ok: true, text: s };
  }

  // 预设台词（离线、出错、句子卡）
  function scripted({ message, covered = [], round, mood }) {
    const found = detect(message);
    const fresh = found.filter(id => !covered.includes(id));
    const total = new Set([...covered, ...found]).size;
    if (!found.length) return { reply: OFFTOPIC, mood, points: [], offTopic: true, source: 'script' };
    let reply = fresh.length ? topic(fresh[0]).reply : REPEAT;
    let next = mood;
    if (fresh.length) next = total >= 3 ? 'fear' : total === 2 ? 'weary' : 'angry';
    if (round >= ROUNDS) reply += closingFor(total);
    return { reply, mood: next, points: found, offTopic: false, source: 'script' };
  }

  function sanitize(data, fallbackMood) {
    if (!data || typeof data.reply !== 'string' || !data.reply.trim()) return null;
    return {
      reply: data.reply.trim().slice(0, 220),
      mood: MOODS[data.mood] ? data.mood : fallbackMood,
      points: Array.isArray(data.points) ? [...new Set(data.points)].filter(topic) : [],
      offTopic: data.offTopic === true,
      source: 'ai'
    };
  }

  async function askAI(payload, { fetchImpl = fetch, url = API, timeout = 15000 } = {}) {
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), timeout);
    try {
      const res = await fetchImpl(url, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload), signal: ctl.signal
      });
      if (!res.ok) return null;
      return sanitize(await res.json(), payload.mood);
    } catch (e) {
      return null;
    } finally {
      clearTimeout(timer);
    }
  }

  // 一次发言：先问 AI；失败就用预设台词，不会卡住
  async function respond(payload, opts = {}) {
    if (!opts.offline) {
      const ai = await askAI(payload, opts);
      if (ai) return ai;
    }
    return scripted(payload);
  }

  return { ROUNDS, FREE_RETRIES, MAX_LEN, API, AI_ON, aiEnabled, MOODS, TOPICS, OPENING, STAGE, detect, topic, checkMessage, scripted, sanitize, askAI, respond, closingFor };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = King;
