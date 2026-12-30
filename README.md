# 2186 未来城市 · 自由兜风

沿着新港运河穿过双塔，切换晴晨、雾霭黄昏和霓虹雨夜，观察五种图形技术如何改变同一场景。默认进入驾驶模式，车辆在低空悬停，初始画质为均衡，五项效果全部开启。

[手机晴晨](screenshots/01-mobile-default.png) · [雾霭黄昏](screenshots/04-mobile-weather-dusk.png) · [霓虹雨夜](screenshots/05-mobile-weather-rain-night.png) · [车头近景](screenshots/07-mobile-orbit-closeup.png) · [桌面全景](screenshots/08-desktop-default.png)

## 运行

项目使用 Node 22、Three.js 0.188.0 和 Vite 8.4.6。依赖已就位。浏览器需要 WebGL 2、深度纹理和可渲染的半浮点颜色缓冲。

| 命令 | 用途 |
| --- | --- |
| `npm run dev` | 启动本地开发服务 |
| `npm run build` | 打包到 `dist/`，资源路径均为相对路径 |
| `npm run preview` | 预览已构建的成品 |
| `npm test` | 运行不依赖浏览器的逻辑和静态审计测试 |
| `npm run capture` | 从已有的 `dist/` 拍摄 12 张图片并写出报告 |
| `node scripts/capture.mjs --controls` | 在 Chromium 中检查控件、输入、画质、单项像素变化 |
| `bash verify.sh` | 测试、重建、检查外链、核对已有截图及报告 |

发布时将整个 `dist/` 作为静态站点目录，保留 `assets/`。在手机上用支持 WebGL 2 的浏览器打开站点。电脑和手机位于同一可信局域网时，可用 `npm run preview -- --host 0.0.0.0` 在电脑端预览，用手机访问该电脑的局域网地址和预览端口。无需加载远程图片、模型、音频或字体。

## 操作

- 驾驶时上推左下摇杆加速，下拉刹车，左右改变航向。松手后保持巡航，横向逐渐回正。键盘使用 W / A / S / D 或方向键。速度表以千米每小时显示。最高速度为 70 米每秒。
- 漫游时车辆原地悬浮。单指或鼠标拖动旋转，双指捏合或滚轮缩放，距离范围为 5–110 米。视角切换带缓动。
- 右下角打开「渲染特效」，可单独拨动五个开关或全部启闭。点背景、关闭按钮或按 Esc 收起。切换画质会保留用户选择，离开流畅档自动恢复先前的反射设置。
- 顶部实时指标按整帧计数，包含镜像、场景、景深、辉光和合成。每帧开始前重置 `renderer.info`。冻结截图的帧率不能用于性能评估。

| 画质 | DPR 上限 | 镜像宽高系数 | 景深宽高系数 | 圆盘采样 | MSAA 请求 | 雨线 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 流畅 | 1.0 | 关闭 | 0.35 | 6 | 0 | 800 |
| 均衡 | 1.5 | 0.5 | 0.5 | 12 | 2 | 1500 |
| 极致 | 2.0 | 0.8 | 0.8 | 20 | 4 | 2400 |

DPR 取设备像素比和档位上限的较小值。离屏目标按实际画布像素计算。MSAA 的可用样本数取决于驱动。真机持续帧率还会受温度、浏览器和屏幕分辨率影响。

## 实现

- `src/app.js` 编排输入、天气插值、动画和各渲染通道。`src/main.js` 挂载调试入口。
- `src/pure/` 提供种子随机数、布局、环线弧长采样、车距约束、相机、画质和特效状态。默认 208 栋普通建筑、5 条飞行车道、40 辆飞车和 5 节列车。运河宽 38 米，长 1060 米，尽头用一段薄雾掩盖循环接缝。
- `src/world/` 构造场景。Canvas 生成漫反射、粗糙度、金属度、法线、发光与文字贴图。实例变换决定立面 UV 密度。三个程序化天空预烘焙 PMREM，过渡时按粗糙度采样并混合。关闭 PBR 会切换到漫反射材质并清空环境。
- 光柱用 13 道面向相机的渐变光束和微尘近似，带条纹、抖动和透视衰减。大气透视结合指数平方雾、按高度衰减的低空雾和天际线雾带。
- `src/fx/` 镜像相机在水下绘制一遍场景，隐藏水面与雨丝。水面按齐次投影取样，混合菲涅尔反射、波浪、泡沫与雨纹。关闭时跳过镜像绘制。
- 主场景写入半浮点 HDR 和深度纹理。按车距计算弥散圈，以黄金角圆盘采样虚化，速度升高时减小光圈。最终合成统一执行辉光、暗角、ACES Filmic 与 sRGB 编码。景深关闭时直接跳过虚化通道。无实时阴影贴图。
- `src/controls/` 处理驾驶、摇杆、轨道镜头。`src/ui/` 和 `src/styles.css` 负责中文控件和安全区适配。
- `tests/` 覆盖纯逻辑和静态约束。`scripts/` 只使用 Node 内置模块，截图流程启动独立的本地服务、随机调试端口和项目内临时 Chromium 配置目录，完成时自动回收。

## 同帧对比

在预览页面路径末尾附加 `?capture=1`，进入固定时钟模式。此时预设切换立即完成，默认暂停。浏览器控制台可执行以下示例。

```js
const city = window.__city
await city.whenReady()
city.pause(true)
city.setMode('drive')
city.setWeather('morning')
city.setQuality('balanced')
city.setCameraPose('hero')
city.setAllTechniques(true)
await city.renderOnce()
city.setTechnique('planarReflection', false)
await city.renderOnce()
```

`state()` 返回快照，`toggles` 是原始选择，`effective` 含画质约束。技术标识为 `volumetric`、`pbr`、`planarReflection`、`atmosphere`、`dof`。天气可选 `morning`、`dusk`、`rain`。档位可选 `low`、`balanced`、`ultra`。

`setDrawer(true)` 展开抽屉。`setSpeed(0.8)` 设置归一化巡航速度。`setOrbit({theta:2.76,phi:1.225,radius:9.15})` 切入漫游并直接设置镜头，角度单位为弧度，俯仰从正 Y 轴起算。固定机位名称为 `hero`、`canal`、`closeup`、`aerial`。用 `lockCamera(false)` 和 `pause(false)` 恢复跟随和动画。

[手机全开](screenshots/02-mobile-after-allon.png) · [手机全关](screenshots/03-mobile-before-alloff.png) · [手机检视](screenshots/06-mobile-drawer-open.png) · [桌面全开](screenshots/09-desktop-after-allon.png) · [桌面全关](screenshots/10-desktop-before-alloff.png) · [桌面雨夜](screenshots/11-desktop-weather-rain-night.png) · [桌面检视](screenshots/12-desktop-drawer-open.png) · [完整报告](screenshots/report.json)

截图环境为 Chromium 的 SwiftShader 软件渲染。图像验证包括 PNG 解码、像素亮度、对比度、黑屏和配对差值检查。OnePlus Ace 3 的 60 FPS 是性能目标，仍需在实机上测量。
