# 圆甲 O-35：扫地机器人 ⇄ 机甲

一台直径 35 cm 的圆形扫地机器人变成约 60 cm 高的机甲，再变回去。全部零件只靠铰链和滑轨移动。

![演示](preview.webp)

## 怎么打开

- **Windows**：双击 `启动演示.bat`。它先检查 `main` 分支有没有更新，再用默认浏览器打开 `index.html`。
- **其他系统**：直接打开 `index.html`。单文件，离线能用。
- 在线版：<https://guangxianzhu.github.io/HTML-classroom/%E5%9C%86%E7%94%B2%E5%8F%98%E5%BD%A2%E6%9C%BA%E5%99%A8%E4%BA%BA/index.html>

## 页面怎么用

| 操作 | 效果 |
| --- | --- |
| 播放 / 暂停（空格） | 变形和变回去来回播放 |
| 变回去 / 变形 | 立刻改方向 |
| 拖进度条，点刻度 | 停在任意时刻，跳到某个阶段 |
| ← → | 逐帧 |
| 1× | 切换 1×、0.5×、0.2× 慢放 |
| 分色 | 按零件去向上色 |
| 点零件 | 只留这组零件，说明从哪里来、到哪里去、怎么动 |

## 零件去向

| 扫地机 | 机甲 |
| --- | --- |
| 雷达塔 | 胸口核心 |
| 顶盖中央 | 胸甲、领甲 |
| 顶盖左右前侧 | 肩甲 |
| 顶盖左右后侧、底板外侧 | 前臂盾 |
| 顶盖尾部 | 大腿甲、膝甲、裙甲 |
| 底板中央 | 小腿甲、脚背甲 |
| 左右驱动轮 | 小腿外侧 |
| 两只边刷 | 前臂旋刃 |
| 两段滚刷 | 背后双炮 |
| 尘盒 | 背包 |

## 文件夹里有什么

| 路径 | 内容 |
| --- | --- |
| `index.html` | 打包好的演示页面 |
| `重新生成模型.bat` | 用本机 Blender 重建模型和动作，再打包、自检（要装 Node.js） |
| `blender/robot.py` | 零件几何和关节层级 |
| `blender/anim.py` | 动作：`TR` 每个铰链 / 滑轨的时间表，`BODY` 身体轨迹，`FOOT_L` / `FOOT_R` 脚步，`Ext` 变回去 |
| `blender/export_web.py` | 导出 `out/o35.glb`、`out/tracks.f32`、`out/tracks.json` |
| `blender/film.py` | 夜晚客厅短片：分镜 `SH`、火花灰尘、渲染设置 |
| `blender/scene.py`、`mats.py`、`breakdown.py`、`sound.py` | 客厅、材质、分色拆解片段、音效合成 |
| `web/src/` | 页面源码，`web/build.mjs` 打包，`web/test.mjs` 自检 |

## 改动规则

- 单位毫米。机甲直立时 X 朝左右、-Y 朝前、Z 朝上；零件一律建在圆盘合拢时的位置。
- `TR` 的格式是 `(开始秒, 结束秒, (dx,dy,dz,rx,ry,rz), 缓动)`，只写左侧，右侧自动镜像。
- 改了 `robot.py` 或 `anim.py`，跑 `重新生成模型.bat`。
- 只改 `web/src/`，在 `web/` 里跑 `npm install`、`npm run build`、`npm test`。
