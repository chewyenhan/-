# 1789：巴黎生存指南（1789: Paris Survival Guide）

法国大革命网页历史游戏，配合马来西亚华文独中教科书——初中历史第二册"法国大革命"（初二）。

- 网址：https://chewyenhan.github.io/-/
- 不连 AI 的版本（备用，国王由预设台词回应）：https://chewyenhan.github.io/-/?ai=off
- 版本：v2.1.0（2026-12-29），修改记录见 [CHANGELOG.md](CHANGELOG.md)

![攻陷巴士底狱（教学示意图）](assets/bg/bastille.jpg)

## 玩法

学生扮演第三等级的鞋匠、工场主或青年律师，经历三级会议、网球场宣誓、攻陷巴士底狱和《人权宣言》，中途有三次机会说服路易十六。

- **星星只来自 8 个课文任务**，每题最多 3 颗，共 24 颗；最多答两次，两次都错 0 星。结局报告另列第一次就答对的题数。
- **个人选择不计分**，只决定三种人物结局之一；每个结局都附真实人物。
- **与国王对话是模拟情节**，不计分；结束后并列真实历史。可以由 AI 扮演国王，也可以用预设台词。
- 三种用法：个人／二人一组；全班投影（老师操作，举手计票）；最多 6 组轮流使用一台电脑。

## 教师资料

配套教学资源在 [docs/dongzong/](docs/dongzong/)，可打印的 Word 版在 [docs/dongzong/word/](docs/dongzong/word/)：

| 文件 | 内容 |
|---|---|
| 01_作品设计大纲 | 设计理念、章节与结局 |
| 02_考纲与教材对照 | 每章对应考纲 JY06 节点和课本短句 |
| 03_完整教案 | 两节课教案，每节 35 分钟 |
| 03c_教学活动设计表（董总格式） | 按董总《教学活动设计表》栏目填写的同一份教案 |
| 04／04b 学习单 | 课前课后小测、出场条、游戏记录、作业及答案 |
| 05_教师操作说明 | 开启方法、三种课堂用法、常见问题 |
| 06_史实与图像审校表 | 旧版勘误、史实出处、图像审校 |
| 07_课堂试用与回馈 | 试教记录 |
| 08_AI安全及第三方服务说明 | AI 的年龄限制、送出的资料和防护 |
| 09_版本变更与授权说明 | 版本与授权 |

## 技术

- 纯 HTML／CSS／JavaScript，无需建构。剧情 `js/story.js`，判分 `js/scoring.js`，国王 `js/king.js`。
- 本机试玩：`node scripts/dev-server.mjs`，再打开 http://localhost:8789 。
- 测试：`node --test`
- AI 代理：`worker.js`（Cloudflare Worker `paris-ai`），部署用 `npx wrangler deploy`；密钥 `GEMINI_API_KEY` 只存在 Cloudflare。
- 改了台词后重做配音：见 `scripts/gen_voices.py` 开头的说明。

## 素材与授权

素材来源见 [assets/CREDITS.md](assets/CREDITS.md)，授权见 `docs/dongzong/09_版本变更与授权说明.md`。

© 2026 华联中学 · Hua Lian High School · CHEW YEN HAN 制作
