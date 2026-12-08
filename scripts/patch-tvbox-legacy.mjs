#!/usr/bin/env node
/**
 * 给 q215613905/TVBoxOS（TVBox 原生 Android 客户端，AGPL-3.0）打补丁：
 *  - 应用名改为 Aurora TV
 *  - 首次启动预置我们的 tvbox-multi 配置地址
 *  - 保留 java32 变体（minSdk 19 / armeabi-v7a），供 Android 5.x 老电视使用
 *
 * 只修改配置与文案，不分发影视内容；源码来自：
 * https://github.com/q215613905/TVBoxOS
 */
import fs from 'node:fs'
import path from 'node:path'

const root = path.resolve(process.argv[2] || 'legacy')
const appJava = path.join(root, 'app/src/main/java/com/github/tvbox/osc/base/App.java')
const strings = path.join(root, 'app/src/main/res/values/strings.xml')
const gradle = path.join(root, 'app/build.gradle')
const configUrl =
  'https://cdn.jsdelivr.net/gh/othellllo/tvbox-multi@main/tvbox-multi.json'

if (!fs.existsSync(appJava)) {
  console.error(`[tvbox] 找不到 ${appJava}`)
  process.exit(1)
}

let java = fs.readFileSync(appJava, 'utf8')
if (!java.includes('installCrashDiagnostics();')) {
  java = java.replace(
    'super.onCreate();',
    `super.onCreate();
        installCrashDiagnostics();
        crashLog("onCreate start sdk=" + android.os.Build.VERSION.SDK_INT + " model=" + android.os.Build.MODEL);`,
  )
  java = java.replace('        initParams();', `        initParams();
        crashLog("initParams ok");`)
  java = java.replace(
    '        ControlManager.init(this);',
    `        ControlManager.init(this);
        crashLog("ControlManager ok");`,
  )
  java = java.replace(
    '        AppDataManager.init();',
    `        AppDataManager.init();
        crashLog("AppDataManager ok");`,
  )
  java = java.replace(
    '        PlayerHelper.init();',
    `        // Lite 版强制 EXO，跳过 IJK 原生库预加载，减少 1GB 电视启动占用
        crashLog("PlayerHelper skipped (lite/exo)");`,
  )
  java = java.replace(
    '        QuickJSLoader.init();',
    `        crashLog("PlayerHelper ok");
        try {
            QuickJSLoader.init();
            crashLog("QuickJSLoader ok");
        } catch (Throwable quickjsError) {
            crashLog("QuickJSLoader failed: " + quickjsError);
        }`,
  )
  java = java.replace(
    '    private void initParams() {',
    `    private void installCrashDiagnostics() {
        final Thread.UncaughtExceptionHandler previous = Thread.getDefaultUncaughtExceptionHandler();
        Thread.setDefaultUncaughtExceptionHandler(new Thread.UncaughtExceptionHandler() {
            @Override
            public void uncaughtException(Thread thread, Throwable error) {
                java.io.StringWriter writer = new java.io.StringWriter();
                error.printStackTrace(new java.io.PrintWriter(writer));
                crashLog("FATAL thread=" + thread.getName() + "\\n" + writer.toString());
                if (previous != null) previous.uncaughtException(thread, error);
            }
        });
        crashLog("crash diagnostics installed");
    }

    private void crashLog(String message) {
        String line;
        try {
            line = new java.text.SimpleDateFormat("yyyy-MM-dd HH:mm:ss", java.util.Locale.US)
                    .format(new java.util.Date()) + " " + message + "\\n";
        } catch (Throwable ignored) {
            line = message + "\\n";
        }
        java.io.File[] dirs = new java.io.File[] {
                android.os.Environment.getExternalStoragePublicDirectory(android.os.Environment.DIRECTORY_DOWNLOADS),
                getExternalFilesDir(null),
                getFilesDir()
        };
        for (java.io.File dir : dirs) {
            if (dir == null) continue;
            try {
                if (!dir.exists()) dir.mkdirs();
                java.io.FileWriter writer = new java.io.FileWriter(new java.io.File(dir, "aurora-crash.txt"), true);
                writer.write(line);
                writer.close();
            } catch (Throwable ignored) {
            }
        }
    }

    private void initParams() {`,
  )
  fs.writeFileSync(appJava, java)
  console.log('[tvbox] 已加入崩溃日志与 QuickJS 容错')
}

if (!java.includes('tvbox-multi.json')) {
  const marker = 'Hawk.init(this).build();'
  if (!java.includes(marker)) {
    console.error('[tvbox] App.java 结构不符合预期，找不到 Hawk.init')
    process.exit(1)
  }
  java = java.replace(
    marker,
    `${marker}\n        if (!Hawk.contains(HawkConfig.API_URL)) {\n            Hawk.put(HawkConfig.API_URL, "${configUrl}");\n        }`,
  )
  fs.writeFileSync(appJava, java)
  console.log('[tvbox] 默认配置地址已预置')
}

let xml = fs.readFileSync(strings, 'utf8')
xml = xml.replace(/<string name="app_name">[^<]*<\/string>/, '<string name="app_name">Aurora TV</string>')
fs.writeFileSync(strings, xml)

let appGradle = fs.readFileSync(gradle, 'utf8')
appGradle = appGradle.replace(/versionName\s+'[^']*'/, "versionName 'Aurora TV 1.0'")
appGradle = appGradle.replace(
  /release \{\s*minifyEnabled true\s*\}/,
  'release {\n            minifyEnabled true\n            shrinkResources true\n        }',
)
if (!appGradle.includes("lib/armeabi-v7a/libcronet")) {
  appGradle = appGradle.replace(
    /packagingOptions \{/,
    `packagingOptions {
        exclude 'lib/armeabi-v7a/libcronet.101.0.4951.41.so'
        exclude 'lib/armeabi-v7a/libijkffmpeg.so'
        exclude 'lib/armeabi-v7a/libijksdl.so'
        exclude 'lib/armeabi-v7a/libffmpegJNI.so'
        exclude 'lib/armeabi-v7a/libplayer.so'
        exclude 'lib/armeabi-v7a/librtmp-jni.so'
        exclude 'lib/armeabi-v7a/libconceal.so'
        exclude 'lib/armeabi-v7a/libp2p.so'
        exclude 'lib/armeabi-v7a/libxl_stat.so'
        exclude 'lib/armeabi-v7a/libxl_thunder_sdk.so'`,
  )
}
appGradle = appGradle.replace(/\s*implementation \('com\.google\.net\.cronet:cronet-okhttp:0\.1\.0'\)\s*/, '\n')
appGradle = appGradle.replace(/\s*implementation \('org\.chromium\.net:cronet-embedded:101\.4951\.41'\)\s*/, '\n')
fs.writeFileSync(gradle, appGradle)

// 用项目图标替换 TVBox 默认图标（同名覆盖，各密度由 Android 缩放）
const icon = path.join(process.cwd(), 'src-tauri', 'icons', 'icon.png')
if (fs.existsSync(icon)) {
  for (const density of ['hdpi', 'xhdpi', 'xxhdpi', 'xxxhdpi']) {
    const target = path.join(root, `app/src/main/res/drawable-${density}/app_icon.png`)
    if (fs.existsSync(path.dirname(target))) fs.copyFileSync(icon, target)
  }
}

// Aurora 深色皮肤：背景、TV banner、焦点/强调色
const skinDir = path.join(process.cwd(), 'legacy-tvbox-skin')
for (const [name, target] of [
  ['app_bg.jpg', 'app/src/main/res/drawable/app_bg.jpg'],
  ['app_banner.png', 'app/src/main/res/drawable/app_banner.png'],
]) {
  const source = path.join(skinDir, name)
  if (fs.existsSync(source)) fs.copyFileSync(source, path.join(root, target))
}

const colorsPath = path.join(root, 'app/src/main/res/values/colors.xml')
if (fs.existsSync(colorsPath)) {
  let colors = fs.readFileSync(colorsPath, 'utf8')
  const palette = {
    color_6200EE: '#0E0E14',
    color_3700B3: '#08080C',
    color_03DAC5: '#9AE6CF',
    title_fouse_n: '#F5F5F7',
    color_1890FF: '#5AA9FF',
    color_FFB800: '#F4C95D',
    color_BD0CADE2: '#CC2A4B46',
    color_02F8E1: '#9AE6CF',
    color_text_primary: '#F5F5F7',
    dialog_panel_bg: '#D90E0E14',
    dialog_control_bg: '#803A3A44',
    dialog_control_bg_focused: '#CC2A4B46',
    dialog_control_stroke_focused: '#CC9AE6CF',
  }
  for (const [name, value] of Object.entries(palette)) {
    colors = colors.replace(
      new RegExp(`(<color name="${name}">)[^<]*(</color>)`),
      `$1${value}$2`,
    )
  }
  fs.writeFileSync(colorsPath, colors)
}

const stylesPath = path.join(root, 'app/src/main/res/values/styles.xml')
if (fs.existsSync(stylesPath)) {
  let styles = fs.readFileSync(stylesPath, 'utf8')
  styles = styles.replace(
    '<item name="android:windowBackground">@android:color/transparent</item>',
    '<item name="android:windowBackground">@drawable/app_bg</item>',
  )
  fs.writeFileSync(stylesPath, styles)
}

console.log('[tvbox] 应用名 / 图标 / 默认源已写入')
