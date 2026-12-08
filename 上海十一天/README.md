# 上海十一天

年底回上海的家庭行程页：每天安排、雨天备选、打车地址、吃饭、清单、看孩子的交接、应急。每一部分带朗读。

在线版：https://guangxianzhu.github.io/HTML-classroom/%E4%B8%8A%E6%B5%B7%E5%8D%81%E4%B8%80%E5%A4%A9/

## 文件

| 文件 | 作用 |
| --- | --- |
| `build.py` | 全部内容和排版。生成 `index.html`、`离线版/上海十一天_离线版.html`、`narration.json` |
| `src/style.css`、`src/app.js` | 样式和脚本，打包时内联 |
| `narration.json` | 每段的朗读稿，由 `build.py` 生成 |
| `tts.py` | 用 edge-tts（晓晓）把朗读稿生成 `audio/<id>.mp3`，只重做改过的段 |
| `audio/` | 朗读录音和 `manifest.json` |
| `private.json` | 本机私人信息（不进仓库），格式见 `private.example.json` |

## 规则

- 改内容只改 `build.py`，然后 `python build.py`。
- 改了朗读稿（各部分的 `say`）要重跑 `生成语音.bat`，再提交 `audio/` 和 `index.html`。
- `tts.py` 要能连微软语音服务的电脑才能跑。
- 在线版不放门牌号、房间号、WiFi 密码、电话。这些只写在 `private.json` 里，只进离线版。
- 离线版是单文件，录音内嵌，输出在 `离线版/`，不进仓库。
- 朗读稿里日期写“12月23日”，不写“12/23”。
- 页面固定浅色，颜色按部分区分：`build.py` 里每部分的 `color`，每天的 `kind`（fly / fam / duo / rest）。
- 有脚本时一次只显示一部分（网址 `#部分id`，某一天是 `#d2026-12-25`）：手机是抽屉侧边栏加底部标签栏，电脑是左侧目录。目录分组在 `build.py` 的 `GROUPS`。
- 没有脚本时整页顺着排，所有内容都要能看到，不能依赖脚本才显示正文。
- 首页（`home`）没有朗读稿。加新部分时写 `say` 才会有录音。
- “从头连着听”用同一个播放器换着放，不要改成依次调用各段的 `audio.play()`。
- 不加进仓库首页 README 的演示列表。
