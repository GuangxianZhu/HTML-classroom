# H200 显卡拆解：从散热器剖到 TSV

一块 H200 SXM 模组的三维拆解页：Blender 脚本按真实尺寸建模（单位 mm），网页里可以拆开、剖开封装、一路放大到 HBM 里的 TSV。八章：

1. 这是什么：公开参数
2. 一层层拆开：散热器 → TIM → 封装 → PCB
3. 700 W 怎么散掉：热流密度，小实验“功率和芯片温度”
4. 几百安电流从哪来：VRM 多相供电，小实验“电压越低，电流越大”
5. 封装：CoWoS：硅中介层和封装基板各管什么
6. 剖开封装：从焊球到硅片的厚度
7. 放大到微米：HBM3e 的 8 层 DRAM、TSV、微凸点、C4 凸点
8. 显存为什么要贴着 GPU：6144 根数据线，小实验“在 PCB 上和在中介层上各要多宽”

点任何零件，右上角显示它是什么、模型里多大。右下角是当前画面的实际宽度。每条结论标了依据：公开资料 / 通识 / 推断 / 估算 / 假设 / 模型取值。

## 打开

- 双击 `启动演示.bat`（先 `git pull` 检查更新，再用默认浏览器打开 `index.html`）
- 或者直接打开 `index.html`，单文件离线，three.js 和模型都在里面
- 在线版：https://guangxianzhu.github.io/HTML-classroom/H200%E6%98%BE%E5%8D%A1%E6%8B%86%E8%A7%A3/index.html

## 文件

| 路径 | 内容 |
|---|---|
| `blender/build_h200.py` | 建模脚本。在 Blender 的脚本编辑器里直接运行，会新建场景 `H200_SXM`（带 360 帧动画：组装 → 爆炸 → 剖切 → 推近，和标注）；命令行加 `-- --out 目录` 时另存 `h200_sxm.blend` |
| `blender/export_glb.py` | 打开 `h200_sxm.blend` 导出网页用的 `h200.glb`；加 `--render` 另外渲 4 张预览图和 15 秒视频 |
| `blender/out/h200.glb` | 导出的模型（网页打包时压缩后嵌进 `index.html`） |
| `web/src/parts.js` | 网页上所有的文字和数字：零件说明、章节、标注、机位、小实验公式、依据表 |
| `web/src/main.js` | three.js 场景、爆炸 / 剖切 / 机位切换、标注投影、点选、小实验 |
| `web/src/page.html` | 页面骨架和样式 |
| `web/compress.mjs` | GLB 量化 + meshopt 压缩（17 MB → 3.5 MB） |
| `web/build.mjs` | 打包成单文件 `../index.html` |
| `web/test_parts.mjs` | 自检：每个网格都有说明、章节引用的标注 / 机位 / 高亮都存在、页面数字算得对 |
| `重新生成模型.bat` | 调本机 Blender 重建模型和 GLB，再重新打包网页 |

## 改东西

- 改文字、数字、章节、标注：只改 `web/src/parts.js`，然后 `cd web && npm install && node test_parts.mjs && node build.mjs`
- 改模型：改 `blender/build_h200.py`，双击 `重新生成模型.bat`（Blender 路径找不到时，把 `blender.exe` 的完整路径写进旁边的 `blender_path.txt`）
- 建模和导出必须分两个 Blender 进程：同一个进程里建完马上导出 GLB 会崩
- 坐标：脚本和 `parts.js` 里都用 Blender 的 mm（x 右、y 往里、z 向上）；网页里换成 three 的米：`(x, z, -y) / 1000`
- 节点约定：

| 节点 | 用途 |
|---|---|
| `H200_Module` | 根 |
| `Explode_Heatsink` / `Explode_TIM` / `Explode_Package` / `Explode_Connectors` | 爆炸组，沿 z 移动 70 / 40 / 18 / -15 mm |
| `Explode_Interposer`（在 Package 下）/ `Explode_Dies`（在 Interposer 下） | 再各往上 4 mm |
| `PCB` | 不动的板和元件 |
| extras `sect=1` | 会被剖切的原件，剖开时隐藏 |
| `名字__cut`，extras `cut=1` | 剖切后的件（切面在 y = 0，穿过 GPU 核心和中间两颗 HBM），剖开时显示 |

- 凸点、TSV、通孔用另一把错开 4 μm 的刀切，切面比周围凸出一点，不和大件的切面重叠闪烁
- 网页开了对数深度缓冲，从 400 mm 拉近到 3 mm 不会穿插闪烁

## 依据

- NVIDIA H200 产品页：141 GB HBM3e、4.8 TB/s、TDP 最高 700 W（可配置）、NVLink 900 GB/s
- Tom's Hardware 对 H100 SXM5 模组照片的拆解：VRM 有 29 颗大电流电感各配两个功率级，另有 3 颗各配一个
- GH100 核心面积 814 mm²；H200 SXM 显存位宽 6144 bit
- 模组外形尺寸、VRM 摆放、层厚和凸点尺寸是按公开照片和通识量级取的，页面上逐条标了

模型上不放任何厂商标志。
