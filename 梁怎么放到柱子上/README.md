# 梁怎么放到柱子上

一根横梁，怎么停在柱子上不掉下来？从绳子到钢架一共五幕，每一幕都压上同一块 200 公斤的铁，跟着发光箭头看重量怎么走到地里，再故意省掉一步，看它怎么坏。给零基础的人看，主要用手机看。

| 第 1 幕：绳子勒紧 | 第 4 幕：扎丝和钢筋 |
|---|---|
| ![绳子](preview/rope.jpg) | ![钢筋](preview/rebar.jpg) |
| ![重量路线](preview/path.jpg) | ![谁在受拉](preview/inside.jpg) |

| 省一步：梁筋没伸进柱子 | 重点对比 |
|---|---|
| ![梁掉了](preview/fall.jpg) | ![对比](preview/compare.jpg) |

## 怎么打开

- **手机 / 电脑**：<https://guangxianzhu.github.io/HTML-classroom/%E6%A2%81%E6%80%8E%E4%B9%88%E6%94%BE%E5%88%B0%E6%9F%B1%E5%AD%90%E4%B8%8A/index.html>
- **Windows**：双击 `启动.bat`，先从 `main` 拉更新，再用默认浏览器打开。
- **离线**：`index.html` 是单文件，双击就能看。

## 五幕和进度

| 幕 | 内容 | 省一步 | 状态 |
|---|---|---|---|
| 1 原始绑扎（复原示意） | 左柱树杈托梁，右柱是直木、梁绑在侧面靠摩擦力 | 绳子不勒紧，梁滑到地上 | 做好了 |
| 2 中国古代木结构 | 凸榫、燕尾榫、斗拱 | — | 制作中 |
| 3 砖房 | 垫块、砌墙 | — | 制作中 |
| 4 钢筋混凝土 | 立筋、梁筋伸进柱子、节点箍筋、扎丝、模板、浇筑、变硬、拆模、透视 | 梁筋没伸进柱子，接头裂开、梁脱落；小演示：不绑扎丝，钢筋被冲歪 | 做好了 |
| 5 工厂钢架 | 门式刚架、高强螺栓 | — | 制作中 |
| 重点对比 | 剪断绳子梁就掉，抽掉扎丝梁没事 | — | 做好了 |

网址后面加 `#幕-步` 直接打开，例如 `#1-5`、`#4-10`；省一步是 `#1-slip`、`#4-short`、`#4-drift`；对比页是 `#cmp`。

## 改和打包

```bash
cd web && npm install && node test.mjs && node build.mjs
```

Windows 双击 `重新打包.bat`，要装 Node.js 22 以上。`index.html` 是生成的，不要手改。

| 路径 | 内容 |
|---|---|
| `web/src/core.js` | **唯一的数字来源**：重物、尺寸、钢筋位置、绳子受力估算、混凝土强度公式 |
| `web/src/kit.js` | 各幕共用的造型工具：贴图和材质 `mats()`、圆木 `log`、绑扎走线 `lashing`、绳子 `ropeGeo`、钢筋 `bar`、重物 `weight`、发光箭头 `Flow`、场景底子 `world` |
| `web/src/act1.js`、`act4.js` | 一幕一个文件：步骤文字、机位、标签、省一步、“想深入”、建模和 `pose()` |
| `web/src/stage.js` | 渲染、机位过渡、标签摆放；对比页一个画布画两个视口 |
| `web/src/main.js` | 目录、时间轴、按钮、对比页 `cmp`、网址 |
| `web/test.mjs` | 自检：绳子不切进木头、钢筋互不相撞、伸进柱子够长、每步最多两句话 |
| `web/qa.mjs` | 逐步截图，查报错、溢出、标签重叠：`node qa.mjs 输出目录 phone`（或 `pc`），后面可以加只查哪几步 |
| `web/live.mjs` | 把按钮、进度条、拖动真点一遍 |
| `web/preview.mjs` | 重出 `preview/` 和首页动图 |

单位是米，x 沿梁、y 向上、z 朝观众。两根柱子中心在 x = ±1.3，五幕都一样，方便最后并排比。

## 加一幕

1. 新建 `web/src/actN.js`，照 `act1.js` 导出 `{ id, name, short, card, ready: true, steps, faults, more, build }`。
2. `steps` 每项是 `{ key, d 秒数, t 标题, x 正文, view 机位, tags 标签 }`。`view` = 目标点 x y z、方位角、仰角、要装下的宽和高。正文最多两句。
3. `build()` 返回 `{ scene, flow, pose(p, 选项), show(p) }`。`p.某个key` 从 0 走到 1，**画面只由 `p` 决定，不存状态**，进度条才能随便拖。
4. `faults` 每项写 `base`（从哪个状态开始）和自己的 `steps`，`back` 是“恢复正常”回到哪一步。
5. 重物用 `weight()`，箭头用 `Flow`，五幕保持一样。
6. 在 `main.js` 的 `ACTS` 里把 `soon(…)` 换成新的一幕，`test.mjs` 也加进去。

## 边界

- 第 1 幕是复原示意：古人怎么绕绳没有实物留下来，这里用的是现在还在用的方形绑扎。
- 破坏动画是示意，不是计算结果。真实的混凝土接头可能撑一阵再突然断。
- 抽走硬混凝土里的扎丝是假想实验。
- 第 4 幕省掉了楼板和振捣棒，先放钢筋再支梁底模板，顺序和多数工地不同；扎丝画粗了。
- 绳子拉力、混凝土强度是估算，公式在 `core.js`，说明在页面的“想深入”里。

参考：[方形绑扎动画](https://www.animatedknots.com/square-lashing-knot)、[绑扎图解](https://www.ropeworks.biz/reader/squarlas.pdf)、[钢筋支垫与绑扎](https://studylib.net/doc/18437847/reinforcement-supports-and-ties)。
