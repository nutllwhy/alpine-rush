# 雪境速降 · Alpine Rush

[**在线滑行**](https://nutllwhy.github.io/alpine-rush/) · [下载单文件 HTML](https://github.com/nutllwhy/alpine-rush/raw/refs/heads/main/docs/index.html) · [查看源码](src/)

从山顶出发，穿过缆车和松林，在 2.4 公里的雪道上挑战 41 道旗门。你能一路连过，拿到 **9,725 分** 吗？

![雪境速降起点，前方是红色旗门、雪山和正在过顶的缆车](screenshots/start.jpg)

A first-person downhill ski game in one HTML file. Built with Three.js and Web Audio. Open `docs/index.html` in a WebGL 2 browser to play offline.

## 怎么玩

点击「开始滑行」或按 ↑ 出发。对准两面同色旗之间的空隙，提前松开方向键，让雪板沿弧线切过旗门。第一道旗门记 100 分，之后每连过一道多得 25 分，单门最高 250 分。漏门会中断连击，撞树或撞网还会减速。

| 操作 | 键盘 | 鼠标或触屏 |
| --- | --- | --- |
| 转向 | ← / → 或 A / D | 按住并左右拖动 |
| 加速 | ↑ 或 W | 按住雪面 |
| 减速 | ↓ 或 S | 松开可结束加速 |
| 回望刻滑痕迹 | 按住 V | — |
| 暂停或继续 | 空格或 P | 右上角暂停键 |
| 重新开始 | R | 右上角重开键 |
| 声音开关 | M | 右上角扬声器 |

下载后用支持 WebGL 2 的浏览器打开 HTML 即可。游戏运行时不需要网络，也不用启动本地服务器。横屏视野更宽。

## 它是怎么做的

- [雪道和物理](src/physics.js)以 120 Hz 更新。高速过门时，按滑行轨迹与旗门平面的交点计分。
- [远山与云海](src/alpine.js)在加载时生成全景纹理。[松树](src/forest.js)使用实例化渲染，远处的树枝会逐步简化。
- [雪面](src/terrain.js)用着色器表现冰晶闪光和阴影。[雪板与喷雪](src/powder.js)随转向改变，身后会留下两道刻痕。
- [声音](src/sound.js)由 Web Audio 实时合成，速度和转弯幅度会影响风声和雪板的摩擦声。

![按住 V 回望身后的两道刻滑痕迹](screenshots/tracks.jpg)

## 开发和测试

使用 Node.js 20 或更新版本，在仓库根目录运行以下命令。

```sh
npm ci
npm run build
npm test
```

构建脚本将 Three.js、游戏代码和界面打包进 [docs/index.html](docs/index.html)。修改 `src/` 后重新构建即可，直接编辑生成文件的改动会在下次构建时被覆盖。

安装了桌面版 Google Chrome 的环境还可以运行浏览器测试，检查离线加载、第一道门计分、暂停、继续、重开和外部资源请求。

```sh
npm run test:browser
```

## GitHub Pages

本仓库从 `main` 分支的 `/docs` 目录发布。修改游戏后，将源码和重新构建的 `docs/index.html` 一起提交并推送到 `main`。页面仅使用这份 HTML，仓库中的截图只用于本说明。

## 许可

游戏采用 [MIT 许可](LICENSE)。Three.js 的 [MIT 许可声明](THREE-LICENSE.txt)也随游戏一起打包进 HTML。
