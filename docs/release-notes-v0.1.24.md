# Aurora TV v0.1.24

修复手机全屏只占部分屏幕的问题，改为 Android 原生横屏全屏。

## 修复

- 不再依赖 WebView 的 `requestFullscreen` / CSS 旋转，改为调用原生 Activity：
  - 直接把 Activity 切到横屏；
  - 隐藏状态栏和导航栏；
  - 播放器固定铺满整个横屏窗口；
- 避免之前出现的「左边黑屏、画面被挤到右下角」；
- 退出全屏恢复竖屏和正常界面；
- 桌面 / 网页环境仍保留原来的全屏方式。

## 其他

- 分类筛选、Windows 选集、片头片尾、下载本集、检查更新不变；
- 0.1.24 同步手机 / 电视 / Windows。

## 包含文件

| 端 | 文件 |
| --- | --- |
| 手机端 64 位 | `AuroraTV_0.1.24_phone-arm64-v8a.apk` |
| 手机端 32 位 | `AuroraTV_0.1.24_phone-armeabi-v7a.apk` |
| 电视端 64 位 | `AuroraTV_0.1.24_tv-arm64-v8a.apk` |
| 电视端 32 位 | `AuroraTV_0.1.24_tv-armeabi-v7a.apk` |
| Windows 安装版 | `AuroraTV_0.1.24_x64-setup.exe` |
| Windows MSI | `AuroraTV_0.1.24_x64_en-US.msi` |
