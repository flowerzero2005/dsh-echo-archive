# DSH Go 回声档案 1.0.0

在 DSH Go 的网页模式启动后，回声档案会自动显示开场。点「启动中枢」确认播放并开启声音。长按「长按跳到身份分流」可接续到三条身份路径的生长镜头。在白空间拖住信号端向右靠拢，保持牵引直到接通。确认身份后回到聊天，主题同时应用于背景、侧栏和输入框。

## 网页模式

1. 在本机 DSH Go 引擎安装解压后的插件目录。需要支持网页模式的 DSH Go 和 `0.2.2-rc.1` 至 `0.3` 前的 DSH 引擎。
2. 在 DSH Go 的「设置 → 界面 → 首页」选择一次「网页」，把「启动时进入」设为「工作」。App 会记住选择，下次从原图标启动会直接进入网页模式。 [打开界面设置](dshgo://open/interface)
3. 开场显示后，选择「启动中枢」播放或点右上角「返回聊天」。聊天里的「工作台」可切换身份、恢复默认主题、静止背景或重播开场。

当 DSH 网页的外观设置为「跟随系统」时，身份工作台使用各自的深色配色，切回 App 后仍保持同一配色。可以在 DSH 网页的「设置 → 通用 → 外观」手动选择浅色。

素材随插件提供。原生界面仍可从「全部功能」的「插件」分组打开回声档案互动面板。

## 原生开屏和主题素材

`native/` 随 ZIP 提供四种比例的约 9 秒开屏短片。将对应的 MP4 导入 DSH Go「设置 → 外观 → 启动画面」，选择铺满。下次冷启动由宿主播放，点屏幕可跳过。Go 1.1.0 的原生开屏视频静音播放，一次只能启用一个文件，建议按设备常用方向选择。

| 设备 | 竖屏 | 横屏 |
| --- | --- | --- |
| 手机 | `echo-launch-phone-portrait.mp4` | `echo-launch-phone-landscape.mp4` |
| 平板 | `echo-launch-tablet-portrait.mp4` | `echo-launch-tablet-landscape.mp4` |

原生界面可在「设置 → 外观」手动导入对应的静态壁纸并选择强调色。

| 身份 | 原生壁纸 | 强调色 |
| --- | --- | --- |
| 观测员 | `echo-wallpaper-listener.jpg` | `#5479C6` |
| 领航员 | `echo-wallpaper-navigator.jpg` | `#BD794E` |
| 构筑员 | `echo-wallpaper-weaver.jpg` | `#598F78` |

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

运行 `npm run check` 检查脚本。运行 `node server.mjs` 后打开 `http://127.0.0.1:3145/` 可预览互动版。
