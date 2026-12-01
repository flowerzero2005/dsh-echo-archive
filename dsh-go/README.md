# DSH Go 回声档案 1.0.0

独立的 DSH Go 插件。本机引擎加载插件后，在「全部功能 → 插件 → 回声档案」打开应用内播放面板。点击「启动中枢」开始带声音的播放。支持触屏接线、长按跳到身份分流，以及三种身份各自的入场和动态工作台。

## 安装与启动

1. 在本机 DSH Go 引擎安装解压后的插件目录。适用支持 Web 面板岛的 DSH Go 和 `0.2.2-rc.1` 至 `0.3` 前的 DSH 引擎。
2. 手动播放从「全部功能 → 插件」进入。播放铺满当前应用内面板，按右上角 × 或返回键退出。
3. 若希望进入聊天页时直接看到「启动中枢」，打开插件详情里的「App 内界面 → 聊天页浮层」。关闭该开关即可隐藏自动出现的启动界面。窗口和系统安全区由 DSH Go 控制。

面板在本机通过 127.0.0.1:3145 读取随包素材，开场音效需点击启动按钮。身份工作台显示在插件面板内。DSH Go 原生开屏、聊天栏和系统导航由宿主管理。

## 影像来源

影像已随插件本地打包，播放不依赖外网：

- 地球：NASA Goddard，Blue Marble 2012，影像编号 `GSFC_20171208_Archive_e001788`。
- 木星：NASA/JPL，Cassini，影像编号 `PIA02972`。
- 土星与光环：球体纹理、带缝环带和遮挡由程序绘制，以 Cassini 的 `PIA06193` 作为颜色和构图参考。
- 木星动态参考：NASA 的 `Jupiter's Hot Spots`（`GSFC_20130314_Jupiter_m11204_HotSpots`）和 `RATTLING JET STREAM ON JUPITER`（`GSFC_20120313_Jupiter_m10927_Weather`）。云雾和尾流由插件实时绘制。
- 星瞳虹膜由预调色和羽化的螺旋星云、M83 星系底片实时合成。螺旋星云影像署名 ESO/VISTA/J. Emerson，鸣谢 Cambridge Astronomical Survey Unit。M83 影像署名 ESO。 [螺旋星云](https://www.eso.org/public/images/eso1205a/) · [M83](https://www.eso.org/public/images/eso0825a/)
- 黑洞吸积盘动态影像经静音转码和画面调色，署名 NASA Goddard Space Flight Center/Jeremy Schnittman。 [NASA SVS 13326](https://svs.gsfc.nasa.gov/13326/)
- 构筑员远景使用预调色和羽化的船底座星云红外底片，署名 ESO/T. Preibisch。 [船底座星云](https://www.eso.org/public/images/eso1208a/) · [ESO 影像授权](https://www.eso.org/public/outreach/copyright/)

NASA 影像的使用遵循官方媒体政策。 [NASA Image Use Policy](https://www.nasa.gov/nasa-brand-center/images-and-media/)

## 检查

运行 `npm run check` 检查语法。运行 `node server.mjs` 可单独预览影片。
