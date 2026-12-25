# 湿法浓度计原理

面向一般读者的教学页：半导体湿法设备（清洗、刻蚀）里，**浓度计到底怎么“看出”药液有多浓**。九种测法每种都有一台 Blender 脚本建模的完整仪器（传感器 + 配管 + 变送器，能剖开、合上外壳、放大关键处，指着零件看名字）、一个能拖滑块的小实验，以及公开专利里是怎么做的。

![吸光光度式流通池](site/img/absorb.png)

| ① 吸光光度式 | ② 折射率式 | ③ 电磁感应电导率 |
| --- | --- | --- |
| ![](site/img/absorb.png) | ![](site/img/refract.png) | ![](site/img/toroid.png) |
| **④ 超声波声速式** | **⑤ 振动管密度** | **⑥ 自动滴定** |
| ![](site/img/ultra.png) | ![](site/img/density.png) | ![](site/img/titration.png) |
| **⑦ 紫外臭氧计** | **⑧ 隔膜电极（溶存 H₂/O₂）** | **⑨ 电极式比电阻** |
| ![](site/img/ozone.png) | ![](site/img/membrane.png) | ![](site/img/resist.png) |

## 怎么打开

- **Windows 双击 `启动演示.bat`**：先检查 `main` 有没有更新（有就 `git pull --ff-only`），然后用默认浏览器打开 `index.html`。
- **离线版 = `index.html`**：单文件，模型、图片、three.js 全部内嵌（约 5 MB，模型用 gzip 压着，需要 2023 年以后的浏览器），双击就能看，不需要联网、不需要服务器。可以直接拷到 U 盘或发给别人。
- **源码版 = `site/`**：分文件，方便改。浏览器不允许从 `file://` 读 3D 模型，所以用 `启动源码版.bat`（会起一个 `python -m http.server`，关窗口即停）。直接双击 `site/index.html` 也能看实验和图片，只是 3D 不加载。

## 文件夹里有什么

| 路径 | 内容 |
| --- | --- |
| `index.html` | 单文件离线版（由 `build_offline.py` 生成，别手改） |
| `启动演示.bat` | Windows 一键启动，含 main 更新检查 |
| `启动源码版.bat` | 起本地服务器打开 `site/`（改代码时用） |
| `重新生成模型.bat` | 用本机 Blender 重跑建模，再重新打包 `index.html`。加 `--render` 顺带用 Cycles 重渲预览图（慢）；可只写模型名，如 `重新生成模型.bat absorb ozone` |
| `blender/kit.py` | 造型工具：回转体、扫掠、倒角盒、布尔、剖切 `cut()`、通用零件（接头螺母、变送器、测温元件、电路板、电缆）、按零件名合并、导出瘦身 |
| `blender/build_models.py` | 九台仪器，一个函数一台，尺寸单位 mm。每个零件带 `label`/`desc` 自定义属性 → 导出到 glTF extras → 网页悬停显示 |
| `build_offline.py` | 把 `site/` 打包成单文件 `index.html`（有 Pillow 时图片转 WebP） |
| `snapshot.mjs` | 从网页查看器截预览图到 `site/img/` |
| `site/index.html` `style.css` | 页面正文 |
| `site/exp.js` | 九个原理小实验（纯 Canvas） |
| `site/patents.js` | 公开专利数据（号码、申请人、要点） |
| `site/viewer.js` | three.js 查看器（默认机位 `VIEW`、放大位置 `KEY`、合上外壳、投影、悬停提示、零件聚焦、播放 Blender 动画） |
| `site/models/*.glb` `site/img/*.png` | Blender 导出的模型和预览图 |
| `site/lib/` | three.js r170（MIT），`viewer.bundle.js` 是给离线版用的打包结果 |

## 重新构建

```bash
# 1. 建模（二选一；Blender 4.0 以上）
blender -b --factory-startup -P blender/build_models.py -- [模型名...]
pip install bpy && python blender/build_models.py [模型名...]

# 2. 换预览图（要 Node 和 playwright），再打包单文件离线版
node snapshot.mjs [模型名...]
python build_offline.py

# 3. 只有改了 site/viewer.js 才需要：重新打包 3D 查看器
npx esbuild entry.js --bundle --format=iife --minify --alias:three=./site/lib/three.module.min.js --outfile=site/lib/viewer.bundle.js
#   entry.js 内容：import { open3D } from './site/viewer.js'; window.open3D = open3D;
```

## 改模型时要知道的

- 坐标：X 向右、Z 向上、-Y 朝观众，`U = 0.01`（1 个 Blender 单位 = 100 mm）。剖切面一般是 y = 0；切面颜色：塑料橙色、金属暗红色（`kit.py` 的 `SECT`）。
- `cut(物体)` 会把切下来的半边留成 `cover = 1` 的物体，网页里点“合上外壳”才显示。要剖的零件必须是封闭网格：`lathe` 的轮廓首尾半径为 0，或者写 `closed=True`。
- 同一个 `label` 的零件导出前会并成一个物体；会动的零件用 `animate()`，不参与合并。
- 折射计里的光线是按斯涅尔定律算的（棱镜 1.77、药液 1.39）；变送器上的读数都是示例值。
- 改了 `viewer.js` 要重新打包 `viewer.bundle.js`；网址加 `?still=1` 画面静止，截图用。

## 内容上的边界

- 页面里每条说法都标了证据等级：**公认**（教科书/物理定律）、**资料**（专利、厂商技术资料）、**示意**（为讲清楚而简化的图和数，或推测）。
- 实验里标了“示意”的曲线只表现趋势和形状，不是真实药液的数据。真实数据只用了少数几处：硫酸约 30 wt% 电导率最大、水中臭氧摩尔吸光系数约 3000 M⁻¹cm⁻¹、纯水 18.2 MΩ·cm、纯水声速的温度多项式、硫酸密度近似表。
- 23 件专利在 Google Patents 上核对过号码、标题和申请人；2 件有部分内容没能读到原文，卡片上标了“部分未核实”。要点是用自己的话概括的，以原文为准。
- 模型都是原理示意，尺寸和外形不对应任何厂商的具体产品。
