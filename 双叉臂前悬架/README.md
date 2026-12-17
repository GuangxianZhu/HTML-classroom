# 双叉臂前悬架

左前轮一角的双叉臂悬架，用 Blender 脚本建模：上下叉臂、转向节、弹簧减震器、刹车盘和卡钳、车轮、转向拉杆、副车架。车轮在试验台上跳动 ±80 mm，杆长不变、不穿模。网页里可以直接拖车轮。

![渲染图](preview/render.jpg)

## 怎么打开

- **Windows**：双击 `启动演示.bat`。它先检查 `main` 分支有没有更新，再用默认浏览器打开 `index.html`。
- **其他系统**：直接打开 `index.html`。单文件，离线能用。
- 在线版：<https://guangxianzhu.github.io/HTML-classroom/%E5%8F%8C%E5%8F%89%E8%87%82%E5%89%8D%E6%82%AC%E6%9E%B6/index.html>

## 页面怎么用

| 操作 | 效果 |
| --- | --- |
| 上下拖车轮，或拖右侧滑块 | 改跳动量，-80 ~ +80 mm，上跳为正 |
| 拖空白处 / 滚轮或双指 | 转视角 / 缩放 |
| 车轮：实体 / 透明 / 隐藏 | 看清里面的转向节和刹车 |
| 杆长线 | 把每根杆的实时长度标在模型上 |
| 点曲线 | 跳到对应的跳动量 |
| 点零件 | 显示零件名 |

## .blend 怎么用

1. 用 Blender 5.1 以上打开 `blender/out/double_wishbone.blend`。
2. 选中「跳动控制」，按 N，在自定义属性里拖 `bump_mm`。
3. 空格播放一个跳动循环。播放会覆盖手动值；要固定在某个位置，先删掉 `bump_mm` 的关键帧。

## 文件夹里有什么

| 路径 | 内容 |
| --- | --- |
| `index.html` | 打包好的演示页面 |
| `重新生成模型.bat` | 用本机 Blender 重建模型、检查穿模、更新 `index.html` |
| `blender/suspension_kinematics.py` | 硬点表 `HP` 和运动学求解 |
| `blender/parts.py` | 全部零件的几何 |
| `blender/meshkit.py` | 车削、螺栓、SDF 铸锻件建模工具 |
| `blender/build_suspension.py` | 总入口：材质、驱动器、灯光，输出 `.blend` |
| `blender/check_clearance.py` | 全行程穿模检查 |
| `blender/verify_blend.py` | 从 `.blend` 里实测杆长和铰点 |
| `blender/export_html.py` | 打包 `index.html` |
| `web/app.js`、`web/template.html` | 网页源码；`web/app.bundle.js` 是打包结果 |

## 重新构建

只要 Blender 5.1 以上，不用装任何包：

```bash
blender -b --factory-startup -P blender/build_suspension.py
blender -b blender/out/double_wishbone.blend -P blender/check_clearance.py
blender -b blender/out/double_wishbone.blend -P blender/verify_blend.py
blender -b blender/out/double_wishbone.blend -P blender/export_html.py
```

改了 `web/app.js` 先打包，再跑最后一条：

```bash
cd web
npm install
npm run build
```

## 规则

- 改硬点只改 `suspension_kinematics.py` 的 `HP`，改完必须重跑穿模检查。
- 求解公式在 `suspension_kinematics.py` 和 `web/app.js` 各有一份，要同步改。
- 弹簧、防尘套、波纹套、制动软管是变形件，形状在 `parts.py` 的 `build_deform` 里按跳动量生成。
