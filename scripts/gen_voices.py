# -*- coding: utf-8 -*-
"""预先生成全部旁白与对白（edge-tts）。改了 js/story.js 的文字后重跑：
  uv run --with "edge-tts>=7.4" python scripts/gen_voices.py   （旧版 edge-tts 会被服务器拒绝，403）
只重做文字或声音设定有变的句子；清单在 assets/voices/manifest.json。"""
import asyncio, hashlib, json, os, subprocess
import edge_tts

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'assets', 'voices')
V = lambda n, rate='+0%', pitch='+0Hz': (f'zh-CN-{n}Neural', rate, pitch)
CAST = {
    'narrator': V('Yunyang', '-6%'), 'wife': V('Xiaoxiao', '-6%'), 'official': V('Yunjian', '+0%', '-4Hz'), 'creditor': V('Yunjian', '+10%', '+6Hz'),
    'farmer': V('Yunxi', '-10%', '-14Hz'), 'judge': V('Yunjian', '-8%', '-8Hz'), 'officer': V('Yunjian', '+0%'), 'cobbler': V('Yunxi', '+4%', '-8Hz'),
    'merchant': V('Yunjian', '+4%', '-6Hz'), 'lawyer': V('Yunxi', '+6%', '+2Hz'), 'reader': V('Xiaoxiao', '-4%'), 'noble': V('Yunjian', '-10%', '+4Hz'),
    'deputy': V('Yunxi', '+12%'), 'bailly': V('Yunjian', '-2%', '-2Hz'), 'desmoulins': V('Yunjian', '+16%', '+8Hz'), 'king': V('Yunjian', '-14%', '-6Hz'),
    'me_cob': V('Yunxi', '+0%', '-8Hz'), 'me_mer': V('Yunjian', '+0%', '-4Hz'), 'me_law': V('Yunxi', '+4%', '+2Hz'),
}
JS = """
const s=require('./js/story.js'),K=require('./js/king.js'),out=[];const add=(k,w,t)=>out.push([k,w,t]);
for(const c of s.scenes){
  c.lines.forEach((l,i)=>{const k=c.id+'_'+i;
    if(l.s!=='me')add(k,l.s,l.t);
    else if(/^(cob|mer|law)_/.test(c.id))add(k,'me_'+c.id.slice(0,3),l.t);
    else for(const r of Object.keys(s.roles))add(k+'_'+r,'me_'+r,l.t);});
  (c.choices||[]).forEach(x=>add(c.id+'_after_'+x.p,'narrator',x.after));
  if(c.outro)for(const r in c.outro)add(c.id+'_outro_'+r,'narrator',c.outro[r].t);
}
for(const p in s.endings)add('ending_'+p,'narrator',s.endings[p].text+s.endings[p].line);
for(const m in K.OPENING)add('king_open_'+m,'king',K.OPENING[m]);
add('king_after','narrator','回到真实历史：国王的命令没有人听。你接下来要去哪里？');
console.log(JSON.stringify(out));
"""


async def main():
    os.makedirs(OUT, exist_ok=True)
    lines = json.loads(subprocess.run(['node', '-e', JS], cwd=ROOT, capture_output=True, check=True).stdout.decode('utf-8'))
    mf = os.path.join(OUT, 'manifest.json')
    old = json.load(open(mf, encoding='utf-8')) if os.path.exists(mf) else {}
    new, sem, failed = {}, asyncio.Semaphore(4), []

    async def one(key, who, text):
        voice, rate, pitch = CAST[who]
        h = hashlib.sha256('|'.join([voice, rate, pitch, text]).encode()).hexdigest()[:16]
        f = os.path.join(OUT, key + '.mp3')
        if old.get(key) == h and os.path.exists(f) and os.path.getsize(f) > 1000:
            new[key] = h
            return
        async with sem:
            for n in range(4):
                try:
                    await edge_tts.Communicate(text, voice, rate=rate, pitch=pitch).save(f)
                    if os.path.getsize(f) < 1000:
                        raise RuntimeError('empty audio')
                    new[key] = h
                    return
                except Exception as e:
                    await asyncio.sleep(2 + 3 * n)
            failed.append(key)

    await asyncio.gather(*(one(*x) for x in lines))
    json.dump(dict(sorted(new.items())), open(mf, 'w', encoding='utf-8'), indent=1)
    print(f'共 {len(lines)} 句，完成 {len(new)}，失败 {len(failed)}', failed)


asyncio.run(main())
