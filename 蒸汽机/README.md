# 蒸汽机

卧式单缸蒸汽机加一台立式铜锅炉，蒸汽朋克风格。Blender 脚本建模，网页里实时渲染，能启停、调速、换灯光、换漆色。

| 网页 | Blender 预览 |
|---|---|
| ![网页](preview/web.jpg) | ![Blender](preview/blender.jpg) |

## 打开方式

双击 `index.html`，或者在 Windows 上双击 `启动.bat`（会先检查更新）。模型和 three.js 都打包在这一个文件里，断网能用，手机和电脑都行。

## 能玩什么

- **启停和调速**：飞轮有惯性，转速慢慢升、慢慢降。曲轴、连杆、十字头、离心调速器和压力表指针跟着转速一起动。
- **憋压**：停机后锅炉压力慢慢上升，超过 150 psi 时安全阀起跳喷汽。
- **光照**：黄昏工坊、煤气灯夜、展厅日光三种，曝光、辉光和主光方位可以单独调。
- **材质**：做旧程度、5 种机身漆色。
- **视角**：全景、飞轮、气缸、调速器、锅炉，也可以自动环绕。

连杆和十字头的位置按曲柄连杆的几何关系算出来。转速惯性、汽压和功率是示意值，不能当真机参数用。整台机器是虚构的。

开头 3 秒如果画面太卡，页面会自动关掉环境光遮蔽并降低分辨率。

## 文件

| 路径 | 内容 |
|---|---|
| `index.html` | 成品，单文件，由 `web/build.mjs` 生成，不要手改 |
| `web/src/` | 网页源码：`page.html` 文字和控件，`style.css` 样式，`main.js` 场景和运动 |
| `blender/build_steam_engine.py` | 建模脚本，全部几何和材质都在里面 |
| `model/steam_engine.glb` | 导出的模型 |

## 改完重新生成

只改网页：Windows 双击 `重新打包.bat`，其他系统：

```sh
cd web
npm install
npm run build
```

要改模型，先在本目录跑一遍 Blender（5.2，其他版本导出的外观可能有差别），再打包：

```sh
blender --background --factory-startup --python blender/build_steam_engine.py
```

脚本还会在本机存一份 `blender/steam_engine.blend`，方便打开看，不进仓库。改了曲柄半径、连杆长度、曲轴高度，要同步改 `web/src/main.js` 开头的 `H`、`R`、`L`。

## 截图

| 网址参数 | 作用 |
|---|---|
| `?still=1` | 画面停住，用 `window.__steam.snap('fly', 0.25)` 切视角、往前走 0.25 秒、画一帧 |
| `&dpr=0.5` | 降低渲染分辨率，没显卡的机器用 |
| `&preset=gas` | 灯光：`dusk` / `gas` / `gallery` |
| `&view=fly` | 视角：`hero` / `fly` / `cyl` / `gov` / `boiler` |
| `&off=bloom,ao` | 关掉部分效果：`bloom` / `rim` / `steam` / `ao` / `lamps` / `key` |
