# Aurora TV v0.1.19

播放器新增「下载本集」，可以下载动画 / 剧集。

## 下载

- 播放器底部控制条新增 **下载本集** 按钮，下载当前正在播放的这一集：
  - 直链 MP4：直接保存；
  - HLS（m3u8）：自动选择最高码率，下载分片并合成为一个 `.ts` 文件；
  - 加密 HLS（AES-128）当前会提示暂不支持。
- 保存位置：
  - Windows：`下载\AuroraTV`；
  - Android：优先系统下载目录，失败时退到应用数据目录，下载完成后会提示具体路径；
  - 浏览器预览：只支持直链 MP4，HLS 请在 Windows / 手机客户端里下载。
- 下载时按钮显示「下载中…」，完成后提示保存路径。

## 说明

- 下载的是当前集，不会自动下载整部剧；
- 下载内容仅供个人离线观看，请遵守源站使用规则；
- 其他功能与 0.1.18 一致：桌面换源栏、搜索保留、片头片尾时间戳。

## 包含文件

| 端 | 文件 |
| --- | --- |
| 手机端 64 位 | `AuroraTV_0.1.19_phone-arm64-v8a.apk` |
| 手机端 32 位 | `AuroraTV_0.1.19_phone-armeabi-v7a.apk` |
| 电视端 64 位 | `AuroraTV_0.1.19_tv-arm64-v8a.apk` |
| 电视端 32 位 | `AuroraTV_0.1.19_tv-armeabi-v7a.apk` |
| 电视 legacy（Android 5.x） | `AuroraTV_0.1.19_tv-legacy-armeabi-v7a.apk` |
| Windows 安装版 | `AuroraTV_0.1.19_x64-setup.exe` |
| Windows MSI | `AuroraTV_0.1.19_x64_en-US.msi` |
