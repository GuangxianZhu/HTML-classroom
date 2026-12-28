# 安检机怎么看穿你的包

机场那种传送带安检机，跟着一个背包走一遍：X 光从哪来、图怎么一列一列长出来、颜色是怎么涂上去的、为什么要把电脑拿出来。给零基础的人看，手机和电脑都能用。

| 里面有什么 | 一条缝射出一把扇子 |
|---|---|
| ![里面](preview/inside.jpg) | ![扇面](preview/fan.jpg) |

| 图一列一列长出来 | 探测器有两层 |
|---|---|
| ![长图](preview/grow.jpg) | ![两层](preview/layers.jpg) |

| 涂上颜色，点图认东西 | 电脑压在水瓶上 |
|---|---|
| ![颜色](preview/color.jpg) | ![电脑](preview/laptop.jpg) |

| 推到旁边打开 | 转着圈拍的 CT |
|---|---|
| ![开包](preview/check.jpg) | ![CT](preview/ct.jpg) |

## 怎么打开

- **手机 / 电脑**：<https://guangxianzhu.github.io/HTML-classroom/%E5%AE%89%E6%A3%80%E6%9C%BA/index.html>
- **Windows**：双击 `启动.bat`，先从 `main` 拉更新，再用默认浏览器打开。
- **离线**：`index.html` 是单文件，双击就能看。

## 十一步

| 步 | 内容 | 能动手的 |
|---|---|---|
| 1～3 | 放上皮带、外壳变透明、光电开关挡住才出 X 光 | 拖进度、转视角 |
| 4～5 | 扇形 X 光一次照一薄片，屏幕一次多一列 | 拖进度 |
| 6 | 前层、铜片、后层 | 换水、铝、钢，看两层各剩多少 |
| 7 | 两层一比，涂上颜色 | 一层 / 两层切换；点图或点三维里的东西，两边一起亮 |
| 8 | 电脑和水瓶叠在一起，颜色混了 | 放进去 / 拿出来 |
| 9 | 换个角度就是另一张图 | 转、立起、里外三个滑块，图现场重算 |
| 10 | 推到旁边开包，找到图里那把剪刀 | |
| 11 | CT 机转着圈拍，出一片一片的切面 | 拖着选哪一片 |

网址后面加 `#步号` 直接打开，例如 `#7`。

## 改和打包

```bash
cd web && npm install && node test.mjs && node build.mjs
```

Windows 双击 `重新打包.bat`，要装 Node.js 22 以上。`index.html` 是生成的，不要手改。

| 路径 | 内容 |
|---|---|
| `web/src/core.js` | **唯一的数字来源**：机器尺寸 `G`、材料系数 `MAT`、两层探测器、猜材料 `zeff`、上色 `color` |
| `web/src/scan.js` | X 光引擎：`scan` 一列一列切三角网、累加厚度；`cutLines` 是三维里那圈红线；`slice` 是 CT 切面。只用 CPU，Node 里也能跑 |
| `web/src/items.js` | 包、托盘、七样东西；三维和 X 光用同一份网格 |
| `web/src/steps.js` | 十一步的文字、机位、标签、小工具，“想深入”和依据 |
| `web/src/machine.js` | 安检机、滚筒台、操作台、环境 |
| `web/src/extra.js` | 放大的双层探测器、CT 机 |
| `web/src/main.js` | 时间轴、屏幕、点选、滑块；画面只由（步、进度、手动开关）决定，不存状态 |
| `web/src/stage.js` | 渲染、机位过渡、标签摆放 |
| `web/test.mjs` | 自检：网格封闭、厚度和公式一致、颜色分得开、东西不互插也不戳出包、文案里的说法站得住 |
| `web/qa.mjs` | 逐步截图，查报错、溢出、标签重叠：`node qa.mjs 输出目录 phone`（或 `pc`、`small`），后面可加只查哪几步 |
| `web/live.mjs` | 把按钮、滑块、点图真点一遍 |
| `web/preview.mjs` | 重出 `preview/` 和首页动图 |

单位是米，x 沿皮带、y 向上、z 朝观众，X 光那条缝在 x = 0。

加一样东西：在 `items.js` 的 `ITEMS` 登记，`makeParts` 里用 `add(名字, 网格, X 光材料, 外观)` 建零件，再加进 `INBAG` 和 `main.js` 的 `PRI`（点选优先级）。**网格必须封闭**，空心的件用 `k: -1` 再挖掉一份；改完跑 `test.mjs`。

## 边界

- 材料系数用 NIST 公开表；探测器厚度、光管滤片、电池里各种材料的比例是估算。没有算散射和噪点，真机的图更糊一点。
- 通道 60 × 40 厘米、160 千伏、每秒 22 厘米是常见小型机的典型值；光管和探测器的位置各家不同，这里取一种常见摆法。
- 配色是常见的橙、绿、蓝，各厂家有差别。
- 只放日常物品，不讲怎么躲过检查。
- CT 画面是直接切模型得到的，没有做图像重建。

参考：[NIST 衰减系数表](https://physics.nist.gov/PhysRefData/XrayMassCoef/tab3.html)、[扇形 X 光和 L 形探测器](https://patents.google.com/patent/US4817121A/en)、[光电开关和铅帘](https://patents.google.com/patent/US4020346)、[前后两层探测器](https://patents.google.com/patent/US10345479)、[CT 安检机](https://tsa.gov/computed-tomography)。
