# README 预览动图（动态 WebP）

根目录 README 里每个在线页面下面的动图都在这里，文件名和 `tools/plan.json` 里的名字一一对应。

## 怎么来的

`tools/record.js` 做三件事：

1. 在本机起一个静态文件服务器，根目录就是仓库根目录，所以打开的就是 GitHub Pages 上会发布的同一份文件。
2. 用 Playwright 的无头 Chromium 打开页面，按 `plan.json` 里写好的步骤点几下（切章节、拖动三维模型、滚动），同时录屏。没有显卡的机器用 SwiftShader 软件渲染 WebGL，所以重的页面（比如干法刻蚀机）会卡，脚本会把过长的片段加速到 9 秒以内。
3. 用 ffmpeg 把录屏转成动态 WebP：440 px 宽、每秒 6 帧、质量 70，无限循环。

## 重新录

- Windows：双击 `record_previews.bat`（先 `git pull` 检查更新，第一次会自动装 Playwright）。只录某几张：`record_previews.bat pump flash`。
- 其他系统：`node docs/previews/tools/record.js [名字 ...]`，需要 Node.js、`playwright` 和 ffmpeg。

页面改版后，按钮文字变了的话步骤会点不到（终端会打印"没成功"），改 `plan.json` 里对应的文字就行。

`flowmeter.webp` 和 `pump.webp` 现在这两张是用项目里 `blender/out/view_*.jpg` 推近、切换拼成的（没有显卡的机器录这两页太慢）；有显卡的电脑上照样能用 `record.js` 重录。`clean-dry.webp` 是用 `干燥.html?still=1` 逐帧截图拼的，左边高压腔、右边压力-温度图。

## 体积怎么调

体积看三个数：`record.js` 顶部的 `OUT_W`（宽度）、`FPS`（帧率）、`QUALITY`（WebP 质量，0~100）。首页所有动图合计控制在 5 MB 以内。

预览图只用动态 WebP，不用 GIF（同样画面体积大几倍）。也不用 MP4/WebM：README 里的视频不会自动循环播放。
