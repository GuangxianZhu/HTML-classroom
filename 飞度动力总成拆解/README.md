# 飞度 e:HEV 动力总成拆解

> 这套模型已经并进[汽车模拟器](../汽车模拟器/)的「拆」（[直接打开](https://guangxianzhu.github.io/HTML-classroom/%E6%B1%BD%E8%BD%A6%E6%A8%A1%E6%8B%9F%E5%99%A8/index.html#take/ehev)）。这一页暂时保留，剖切面、按角度拖动曲轴、零件检索目前只有这里有。模型仍然在这里建，改完到 `汽车模拟器/web` 跑 `node pack_fit.mjs` 和 `node build.mjs`。

[打开 3D 演示](https://guangxianzhu.github.io/HTML-classroom/%E9%A3%9E%E5%BA%A6%E5%8A%A8%E5%8A%9B%E6%80%BB%E6%88%90%E6%8B%86%E8%A7%A3/index.html)　·　[手机视频 · 38 秒](https://guangxianzhu.github.io/HTML-classroom/%E9%A3%9E%E5%BA%A6%E5%8A%A8%E5%8A%9B%E6%80%BB%E6%88%90%E6%8B%86%E8%A7%A3/out/FIT-eHEV-Mobile.mp4)　·　[Blender 动画](out/FIT-eHEV.blend)　·　[静态 GLB · ZIP 下载](https://guangxianzhu.github.io/HTML-classroom/%E9%A3%9E%E5%BA%A6%E5%8A%A8%E5%8A%9B%E6%80%BB%E6%88%90%E6%8B%86%E8%A7%A3/out/FIT-eHEV.glb.zip)

[![剖开四缸发动机，分开发电机和驱动电机，观察离合器接合](../docs/previews/fit-gr3.webp)](https://guangxianzhu.github.io/HTML-classroom/%E9%A3%9E%E5%BA%A6%E5%8A%A8%E5%8A%9B%E6%80%BB%E6%88%90%E6%8B%86%E8%A7%A3/index.html)

为什么高速直驱时，驱动电机还有转速，输出功率却可以是零？选「高速直驱」，再看「齿轮与离合器」。发动机通过接合的离合器把动力传到车轮，固定啮合的齿轮同时带动电机转子。默认是电机随动、零助力；拖「电机助力 / 充电」滑块，可以看到电机给发动机帮忙或者顺带给电池充电。右侧参数里的母线电压会随之从电池的约 173 V 升上去。

## 三个动手实验

| 视角 | 操作 | 观察重点 |
|---|---|---|
| 双电机 | 选择纯电起步，再拉开分解滑块 | 驱动电机的空心轴套在发电机长轴外，两者可以独立旋转。 |
| 直连离合器 | 在混动行驶和高速直驱之间切换 | 红色压盘压紧摩擦片，直驱从动轮与中间轴同步。 |
| 全系统布局 | 从加速切换到减速回收 | 前轮保持同向旋转，能量沿高压线回到后部电池。 |

用浏览器直接打开 [index.html](index.html) 即可离线运行。Windows 也可以双击 `启动演示.bat`，在仓库的 main 分支上会先尝试快进更新。手机上用单指旋转、双指缩放。点左上角图层按钮打开零件目录，点右侧「参数」查看转速与功率。

参考车型为日本市场的 GR3 前驱版，功率和扭矩用 2022 年 10 月小改以后的（发动机 78 kW、驱动电机 90 kW），和[飞度混动原理](../飞度混动原理/)同一套；发电机转速是发动机的 2 倍（60 : 30 齿），这个倍数没有公开数据，是示意。Blender 工程包含 328 个网格对象和 30 秒关键帧动画。车身与底盘留空，前后轴和电池位置保留参考点。齿数、安装位置、功率及电池模拟含教学近似，详情见[模型说明与对接坐标](src/NOTES.md)。想了解油耗和混动策略，可以接着看[飞度混动原理](../飞度混动原理/)。

## 修改和验证

静态模型包含剖视与完整外壳两个场景。导入其他软件前，先解压 `out/FIT-eHEV.glb.zip`。直接用仓库里的模型检查齿轮或录制视频时，在本目录运行 `python -m zipfile -e out/FIT-eHEV.glb.zip out`。网页与 Blender 工程可以直接打开。

只改界面时，在这个目录运行以下命令。已有页面里包含模型和正时数据，不必重新建模。

```sh
npm ci
python src/package.py
```

重建模型需要 Blender 4.3.2、Python 3.12 和 Node.js。以下流程在 Linux 下测试。脚本会更新本目录的 index.html 和 out 中的模型文件。

```sh
npm ci
python -m pip install -r requirements.txt
bash runmodel.sh
python src/finishglb.py
python src/package.py
blender -b out/FIT-eHEV.blend --python-exit-code 1 -P src/check_blend.py
python src/check_gears.py
node src/check-glb.cjs
python src/smoke.py
```

- [几何工具](src/parts.py)、[发动机](src/engine.py)、[电机与传动](src/transaxle.py)、[电控与电池](src/electrics.py)和[前桥](src/drive.py)创建各总成。[动画](src/rig.py)生成 Blender 关键帧、镜头和视图层。
- [网页交互](src/main.js)、[标签与工况](src/ui.js)和[页面模板](src/template.html)由打包脚本合成单文件。
- 浏览器测试需要 Chromium。若无法自动定位，请用环境变量 `CHROMIUM` 指定可执行文件路径。
- 手机视频还是改参数以前录的：发电机那对齿轮是旧齿数，别的一样。用 `python src/movie.py` 生成视频。需要 EGL/OpenGL、FFmpeg 的 libx264、Noto Sans CJK 与 DejaVu Sans Mono。重新录制首页动图时，在仓库根目录运行 `node docs/previews/tools/record.js fit-gr3`，依赖见[录制说明](../docs/previews/)。
