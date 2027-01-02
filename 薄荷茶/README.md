# 薄荷茶

热水冲过一网薄荷叶，蒸汽升起来。一个实时 3D 场景，可以玩，也可以全屏当动态壁纸。

![渲染图](preview/render.jpg)

## 怎么打开

- **Windows**：双击 `启动演示.bat`。它先检查 `main` 分支有没有更新，再用默认浏览器打开 `index.html`。
- **其他系统**：直接打开 `index.html`。单文件，离线能用。
- 在线版：<https://guangxianzhu.github.io/HTML-classroom/%E8%96%84%E8%8D%B7%E8%8C%B6/index.html>

## 页面怎么用

| 操作 | 效果 |
| --- | --- |
| 鼠标或手指划过蒸汽 | 把蒸汽吹散 |
| 拖动 / 滚轮或双指 | 转视角 / 缩放 |
| 停水 / 倒水（空格） | 开关水柱 |
| 从空杯倒起 | 水位上涨，满了自动停；之后水慢慢变凉，茶色慢慢泡出来 |
| 拆开（E） | 薄荷叶、滤网、玻璃杯分开，带标注 |
| 网格（G） | 只看线框 |
| 声音 | 倒水声，现场合成 |
| 壁纸视角 | 回到开头的机位和状态 |
| 隐藏界面（H）、全屏（F） | 当壁纸用。4 秒不动，按钮和鼠标也会自己隐藏 |

帧率低于 40 帧时，内部分辨率会自动往下降。

## 画面是怎么算的

| 看到的 | 做法 |
| --- | --- |
| 杯里的水和气泡 | 着色器逐像素追光：气泡、水面、杯壁、杯底都按折射率折射或全反射 |
| 蒸汽 | 二维流体，显卡实时解：对流 → 浮力 → 涡量增强 → 压力投影 |
| 薄荷叶 | 每个顶点先离线算好逆光能照到多少，网页里再乘透光贴图 |
| 布和桌面 | 光照在 Blender 里烘焙好，贴上去 |
| 滤网 | 一张曲面，网丝按 1.05 mm 间距在着色器里画 |
| 浅景深、光晕 | 后期 |

倒水速度、降温和出色的快慢是示意值，比真实的快。

## 文件夹里有什么

| 路径 | 内容 |
| --- | --- |
| `index.html` | 打包好的演示页面 |
| `重新生成模型.bat` | 用本机 Blender 重新导出模型和烘焙，再打包、自检（要装 Node.js） |
| `渲染4K壁纸.bat` | 用显卡渲一张 3840 × 2160，同时存一份 `.blend`，都在 `blender/out/` |
| `blender/mint_tea.py` | 整个场景：尺寸、建模、材质、布料模拟、灯光、相机 |
| `blender/export_web.py` | 导出低模和烘焙贴图到 `web/assets/`，`-- --quick` 快速试跑 |
| `blender/leaf_tex.py` | 生成叶片贴图 `tex/`（要装 numpy、scipy、Pillow） |
| `blender/steam_sim.py` | 三维蒸汽求解器（要装 numpy、scipy、numba） |
| `blender/cache/` | 布料模拟结果、渲染图用的蒸汽（几次模拟叠在一起） |
| `web/src/` | 页面源码：`main.js` 场景、状态、界面；`glsl.js` 灯光和水的追光；`fluid.js` 蒸汽 |
| `web/preview.mjs` | 逐帧录首页动图 |

## 改动规则

- Blender 里 1 单位 = 1 cm，Z 朝上；网页里 Y 朝上，坐标是 `(x, z, -y)`。
- 杯型、滤网、水位、水柱位置只改 `mint_tea.py` 开头，导出时写进 `geo.json`，网页从那里读。
- 灯的位置、大小、亮度在 `mint_tea.py` 的 `lights()` 和 `glsl.js` 的 `lightsAt()` 各有一份，要同步改。
- 水面波形在 `mint_tea.py` 的 `water_h()` 和 `glsl.js` 的 `surf()` 各有一份，要同步改。
- 删掉 `blender/cache/cloth.npy` 会重新模拟布料，约 7 分钟。
- `glsl.js` 的循环里取贴图只用 `textureLod`；`traceWater` 在一个着色器里只调用一次。
- 改了 `blender/`，跑 `重新生成模型.bat`；只改 `web/src/`，在 `web/` 里跑 `npm install`、`npm run build`、`npm test`。
