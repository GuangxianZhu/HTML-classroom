# USB-C 转 Lightning 转接器 · 拆解演示

C 口线插进来，另一头插 L 口 iPhone 的那种小转接头。用 Blender 按典型结构建模，在网页里逐层拆开、通电看握手过程。

![逐层拆开](images/explode.webp)

| 网页：全拆开 | 网页：通电 |
|---|---|
| ![拆开](images/web-open.jpg) | ![通电](images/web-power.jpg) |

| Blender 渲染：爆炸图 | Blender 渲染：电路板 |
|---|---|
| ![爆炸图](images/exploded.jpg) | ![电路板](images/board.jpg) |

## 打开方式

下载 `index.html` 这一个文件，双击用 Chrome、Edge 或 Safari 打开。Windows 上也可以双击 `启动.bat`（会先检查更新）。模型和程序都打包在里面，不联网也能用，手机和电脑都行。

手机切到别的 App 或内存紧张时，可能会收回显卡资源，3D 画布变空白。页面会自己重画，拆到哪一步不会丢；万一还是空白，点画面右上角的「重画」。

iPhone 开低电量模式时，系统把网页动画锁在每秒 30 帧，网页改不了，动画会比平时粗一点。页面按这个帧率做了处理：拖动按时间跟手，影子和时序图只在有变化时重画，画得太慢会自动降一点清晰度。改代码时留意：惯性、动画都按秒算，不要按帧算；每帧要跑的代码里不要整张重画时序图。

## 能看什么

- **拆开看**：自动拆开一遍。之后用滑杆或「拆外壳 / 拆灌胶 / 拆屏蔽罩 / 全拆开」控制，点零件看它干什么。
- **通电看**：电流和信号在走线上流动，下面同步画时序图，左右拖动可以停在任意时刻。有五种情况：

| 情况 | 结果 |
|---|---|
| 正常充电 | 走完九步，开始充电 |
| 省掉 5.1 kΩ 电阻 | C 对 C 线完全没反应 |
| 省掉电阻，换 A 转 C 的线 | 能充 |
| 识别芯片不合格 | 停在限流，手机弹窗 |
| L 口翻面插 | 改由 ID1 应答，照样能充 |

网址后面加参数可以直达：`?mode=power&case=3`（case 从 0 数起），再加 `&t=12` 停在第 12 秒；`?e=1` 直接全拆开。

## 哪些是准的，哪些是示意

- 接口外形按公开尺寸建模，Lightning 触点间距等细节是目测近似。脚位定义和识别流程来自公开资料：[Lightning 脚位](https://en.wikipedia.org/wiki/Lightning_(connector))、[识别协议的逆向分析](https://nyansatan.github.io/lightning)。
- 电路板布局、零件位置、外壳造型是典型做法的示意，没有对应某个品牌的实物。
- 翻面时另一面触点的排列，是按「电源和地两面都对得上」推出来的。
- 时序图没有按比例画时间。

## 文件

| 路径 | 内容 |
|---|---|
| `index.html` | 成品，单文件 |
| `blender/build_adapter.py` | 建模脚本，尺寸都在里面，15 个零件各自独立 |
| `blender/render.py` | 渲染静态图，要先跑过建模脚本 |
| `model/` | 导出的模型和走线路径 |
| `src/` | 网页源码，零件说明在 `content.js` |

## 改完重新生成

需要 Blender 4.0 以上和 Node.js 18 以上，在本目录执行：

```sh
npm install
blender -b --factory-startup -P blender/build_adapter.py
npm run build
blender -b blender/adapter.blend -P blender/render.py -- exploded 1280 96   # 另一个视角名 board，慢的话把 96 调小
```

建模脚本会在本机生成 `blender/adapter.blend`，渲染静态图要用它，不进仓库。

只改文字的话，改 `src/content.js`，再跑 `npm run build`，Windows 上双击 `重新打包.bat` 也行。
