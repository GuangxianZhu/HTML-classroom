# 原理演示（离线网页）

本仓库的演示网页，一个项目一个 html 文件，断网能用，体积压到最小，方便用手机下载或添加到主屏幕。

[▶ 打开目录页](https://guangxianzhu.github.io/HTML-classroom/offline-html/)

## 在手机上用

推荐在 Safari / 浏览器里打开目录页后，点「分享 → 添加到主屏幕」：桌面图标会显示青绿底白色齿轮，名字叫「原理演示」，以独立全屏网页 App 打开（点进任意演示时顶部会自动带一条「‹ 目录」返回栏）。

离线查看有三种方式，选一种：

| 方式 | 怎么做 |
|---|---|
| 全部下载 | 在目录页点「下载全部」，等它在浏览器里打包完，再点一次保存。到「文件」里点一下 zip 解压，用能运行网页程序的 App 打开里面的 html |
| 只下几个 | 在目录页点那一行右边的「下载」 |
| 不下载文件 | 在目录页点「存进这个浏览器」，等它数完。之后断网也能从目录页点开。以后有更新，再点一下只补下改过的 |

iPhone 自带的文件预览不运行网页程序，直接点 html 看不到 3D，要用浏览器类 App 打开。

## 新做或改了演示以后

演示自己的 `index.html` 打包好之后，在仓库根目录跑（Windows 双击 `重新打包.bat`）：

```bash
pip install numpy                              # 只需一次，Python 3.9+
python3 offline-html/tools/pack.py             # 只重打改过的，并更新目录页
python3 offline-html/tools/pack.py --catalog   # 只重新生成目录页和 sw.js
python3 offline-html/tools/pack.py --check     # 只检查有没有漏打的，不写文件
python3 offline-html/tools/pack.py --all       # 全部重打
```

**新演示要先登记**：在 `tools/projects.json` 里选个分组加一行 `["编号", "文件夹名"]`，编号接着最大的往下排，已有的编号不改（改了链接会失效）。没登记就跑，脚本会停下并给出要加的那一行。不打算收录的写进 `skip`。

页面不叫 `index.html`，或者一个项目有好几页，在后面加上文件列表，照 `干法刻蚀机`、`气体调压阀` 那样写。

「其他」分组里编号 A～C 的三个网页在 `GeneralUsing` 仓库里。它放在本仓库旁边时会一起更新，不在时沿用现有的文件。

| 想改什么 | 改哪里 |
|---|---|
| 收录哪些项目、编号、分组 | `tools/projects.json` |
| 目录页、返回顶栏、下载全部 | `tools/catalog.html` |
| 桌面图标和名称 | `tools/icon.svg`、`icon-180.png`、`icon-192.png`、`icon-512.png`、`manifest.webmanifest`、`tools/catalog.html` |
| 断网缓存 | `tools/sw.js` |
| 压缩和还原 | `tools/codec.py`、`tools/decode.js`，两边要一起改 |
| 多页课程的外壳 | `tools/shell.html`、`tools/frame.js` |

网页旁边还有用到时才载入的脚本（例如 `汽车模拟器/models/`）时，在网页里写一行 `<!--offline-inline models/a.js models/b.js-->`，打包时会把它们塞进这个位置。

打包时会先检查原网页和模型数据里有没有密钥，发现就停下。

`index.html`、`sw.js`、`tools/state.json` 和编号开头的 html 都是生成的，不要手改。

## 体积是怎么减下来的

```text
原来：网页代码 + 模型（base64，基本没压）
现在：网页代码 + 模型（重排字节 → LZMA） + 几 KB 的解压程序
```

- **模型无损**：打开时还原成和原来逐字节相同的数据，画面和操作不变。大的项目打开时会多等几秒解压。
- **多页课程合成一个文件**：力学课、机器听谁的、气体调压阀等，页面之间照常跳转。相同的代码和模型只存一份。
- **去掉联网字体**：换成系统自带字体。原来的页面在网络不好时会卡在等字体。
- **别墅**和**软件定义汽车**这类大场景，解压后占的内存和原版一样大，旧手机可能会卡。
