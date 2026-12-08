# Aurora TV v0.1.20

设置里新增「检查更新」，可以直接检查 GitHub 最新版本并打开发布页。

## 更新按钮

- 设置 → 关于 → **检查更新**：
  - 读取 GitHub Releases 的最新版本；
  - 当前已是最新时提示「已是最新版本」；
  - 发现新版本时显示版本号，并可一键 **打开发布页**；
  - 检查失败会显示具体原因，不会影响播放。
- 更新采用覆盖安装，不强制、不自动下载：
  - Windows 下载新的 `x64-setup.exe` 覆盖安装；
  - 手机/电视下载对应 APK 覆盖安装；
  - 设置、历史、配置会保留。

## 其他

- 保留 v0.1.19 的「下载本集」：
  - 播放器控制条 → 下载本集；
  - 支持直链和 HLS 分片合成；
  - 加密 HLS 暂不支持。
- 桌面右侧片源栏、搜索保留、片头片尾时间戳不变。

## 包含文件

| 端 | 文件 |
| --- | --- |
| 手机端 64 位 | `AuroraTV_0.1.20_phone-arm64-v8a.apk` |
| 手机端 32 位 | `AuroraTV_0.1.20_phone-armeabi-v7a.apk` |
| 电视端 64 位 | `AuroraTV_0.1.20_tv-arm64-v8a.apk` |
| 电视端 32 位 | `AuroraTV_0.1.20_tv-armeabi-v7a.apk` |
| 电视 legacy（Android 5.x） | `AuroraTV_0.1.20_tv-legacy-armeabi-v7a.apk` |
| Windows 安装版 | `AuroraTV_0.1.20_x64-setup.exe` |
| Windows MSI | `AuroraTV_0.1.20_x64_en-US.msi` |
