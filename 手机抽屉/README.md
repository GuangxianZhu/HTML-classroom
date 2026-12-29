# 手机抽屉

手机竖屏的共用布局：三维画面占满屏幕，说明收进底下一张能上下拉的抽屉。不是演示，是给各演示用的一个小组件。

- 抽屉有三档：只留标题、展开一半、铺满全屏。拖上沿的横条，或者点两边的字切换。
- 只在竖屏（宽 600 以内，或 820 以内的竖屏）起作用，电脑和横屏布局不变。
- 抽屉停稳后画面只改一次大小，拖动过程中不闪。

## 怎么接

在演示的 `web/src/main.js` 里，第一次翻页之前调用一次，打包时会并进单文件页面：

```js
import { phoneSheet } from '../../../手机抽屉/sheet.js';
const sheet = phoneSheet({
  stage: '#stage',          // 三维画面的外框，可以写成数组
  panel: '#panel',          // 说明栏
  scroll: '#body',          // 说明栏里会滚动的那块；说明栏自己滚就不写
  foot: '#panel footer',    // 收起后还要留着的按钮条，没有就不写
  top: 'header',            // 画面上方固定的条
  bottom: '#nav',           // 屏幕最下方固定的条
  dock: '#dock',            // 贴在抽屉上沿的控件条
  title: '#body h2',        // 收起后显示的标题
  mid: .42,                 // 展开一半时占多高；大于 1 按像素算，也可以写函数
});
```

- 翻页时调 `sheet.step()`，要铺满全屏看字的页调 `sheet.step('high')`。
- 开始播放时调 `sheet.play()`：抽屉自动收起，下次 `step()` 再回来；用户自己收起的不会弹开。
- 画面外框变了，三维舞台要自己跟着改大小（`ResizeObserver` 或 `window` 的 `resize` 都行），并按新的长宽比把镜头推远或拉近，不然左右会被切掉。
- 抽屉的样式带 `!important`，页面里要另外改时写 `html.ps-on …`；收起、一半、铺满时 `html` 上分别有 `ps-low`、`ps-mid`、`ps-high`。

`真空感应熔炼炉/` 是最早的一版，抽屉写在它自己的 `main.js` 里，不用这一份。

## 改完以后

1. 用到它的演示都要重新打包，名单在 `check.mjs` 的 `PAGES`。
2. 在仓库根目录跑 `node 手机抽屉/check.mjs`，会逐个拖一遍、点一遍，检查画面有没有变大、有没有左右溢出、换成电脑宽度后有没有还原。只查一个就写 `node 手机抽屉/check.mjs 演示文件夹`。要用到 playwright，仓库里没有带，用环境变量 `PLAYWRIGHT` 指向安装位置。
3. 更新离线合集：`python3 offline-html/tools/pack.py`。
