use std::collections::HashMap;
use std::fs::{self, File};
use std::io::Write;
use std::path::{Path, PathBuf};
use std::time::Duration;

use tauri::Manager;

#[derive(serde::Serialize)]
struct HttpResponse {
    status: u16,
    body: String,
}

/// 通用 HTTP 请求：同步 WebDAV / Gist / 自建服务时用，支持任意 method、header 和 body。
#[tauri::command]
async fn http_request(
    method: String,
    url: String,
    headers: Option<HashMap<String, String>>,
    body: Option<String>,
) -> Result<HttpResponse, String> {
    if !(url.starts_with("http://") || url.starts_with("https://")) {
        return Err("only http(s) is supported".into());
    }

    let method = reqwest::Method::from_bytes(method.to_uppercase().as_bytes())
        .map_err(|err| err.to_string())?;

    let client = reqwest::Client::builder()
        .user_agent("AuroraTV/0.1 (+https://github.com/othellllo/aurora-tv)")
        .timeout(Duration::from_secs(20))
        .redirect(reqwest::redirect::Policy::limited(5))
        .build()
        .map_err(|err| err.to_string())?;

    let mut request = client.request(method, &url);

    if let Some(headers) = headers {
        for (key, value) in headers {
            request = request.header(key, value);
        }
    }

    if let Some(body) = body {
        request = request.body(body);
    }

    let response = request.send().await.map_err(|err| err.to_string())?;
    let status = response.status();
    let body = response.text().await.map_err(|err| err.to_string())?;

    Ok(HttpResponse {
        status: status.as_u16(),
        body,
    })
}

/// 原生 HTTP 请求：绕开 WebView 的 CORS 与防盗链限制。
///
/// 前端通过 `window.__TAURI_INTERNALS__.invoke('fetch_text', { url, referer })` 调用，
/// 与浏览器模式的本地代理保持同一份数据结构。
#[tauri::command]
async fn fetch_text(url: String, referer: Option<String>) -> Result<String, String> {
    if !(url.starts_with("http://") || url.starts_with("https://")) {
        return Err("only http(s) is supported".into());
    }

    let client = reqwest::Client::builder()
        .user_agent(
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 \
             (KHTML, like Gecko) Chrome/122.0 Safari/537.36",
        )
        .timeout(Duration::from_secs(25))
        .redirect(reqwest::redirect::Policy::limited(8))
        .build()
        .map_err(|err| err.to_string())?;

    let mut request = client.get(&url).header(
        reqwest::header::ACCEPT,
        "application/json, text/plain, */*",
    );

    if let Some(referer) = referer.filter(|value| !value.is_empty()) {
        request = request.header(reqwest::header::REFERER, referer);
    } else if let Ok(parsed) = reqwest::Url::parse(&url) {
        if let Some(host) = parsed.host_str() {
            request = request.header(
                reqwest::header::REFERER,
                format!("{}://{}/", parsed.scheme(), host),
            );
        }
    }

    let response = request.send().await.map_err(|err| err.to_string())?;
    let status = response.status();
    if !status.is_success() {
        return Err(format!("HTTP {}", status.as_u16()));
    }

    response.text().await.map_err(|err| err.to_string())
}

fn safe_filename(raw: &str) -> String {
    let mut out = String::new();
    for ch in raw.chars() {
        if ch.is_alphanumeric() || matches!(ch, ' ' | '-' | '_' | '.' | '(' | ')' | '（' | '）') {
            out.push(ch);
        } else if ch.is_whitespace() {
            out.push(' ');
        }
    }
    let trimmed = out.trim();
    if trimmed.is_empty() {
        "video".to_string()
    } else {
        trimmed.chars().take(120).collect()
    }
}

fn absolute_url(base: &str, next: &str) -> String {
    if next.starts_with("http://") || next.starts_with("https://") {
        return next.to_string();
    }
    reqwest::Url::parse(base)
        .ok()
        .and_then(|url| url.join(next).ok())
        .map(|url| url.to_string())
        .unwrap_or_else(|| next.to_string())
}

fn attr_value(line: &str, key: &str) -> Option<String> {
    let marker = format!("{key}=");
    let start = line.find(&marker)? + marker.len();
    let rest = &line[start..];
    if let Some(stripped) = rest.strip_prefix('"') {
        Some(stripped.split('"').next()?.to_string())
    } else {
        Some(rest.split(',').next()?.trim().to_string())
    }
}

fn unique_download_path(dir: &Path, stem: &str, ext: &str) -> PathBuf {
    let mut index = 0;
    loop {
        let suffix = if index == 0 {
            String::new()
        } else {
            format!("-{index}")
        };
        let candidate = dir.join(format!("{stem}{suffix}.{ext}"));
        if !candidate.exists() {
            return candidate;
        }
        index += 1;
    }
}

async fn download_hls(client: &reqwest::Client, url: &str, target: &Path) -> Result<(), String> {
    let playlist = client
        .get(url)
        .send()
        .await
        .map_err(|err| err.to_string())?
        .error_for_status()
        .map_err(|err| err.to_string())?
        .text()
        .await
        .map_err(|err| err.to_string())?;

    let mut media_url = url.to_string();
    if playlist.contains("#EXT-X-STREAM-INF") {
        let mut best: Option<(u64, String)> = None;
        let mut bandwidth = 0u64;
        for line in playlist.lines().map(str::trim) {
            if line.starts_with("#EXT-X-STREAM-INF") {
                bandwidth = attr_value(line, "BANDWIDTH")
                    .and_then(|value| value.parse::<u64>().ok())
                    .unwrap_or(0);
            } else if !line.is_empty() && !line.starts_with('#') {
                let candidate = absolute_url(url, line);
                if best.as_ref().map(|(score, _)| bandwidth > *score).unwrap_or(true) {
                    best = Some((bandwidth, candidate));
                }
            }
        }
        media_url = best.map(|(_, url)| url).ok_or("m3u8 没有可用清晰度")?;
    }

    let media = client
        .get(&media_url)
        .send()
        .await
        .map_err(|err| err.to_string())?
        .error_for_status()
        .map_err(|err| err.to_string())?
        .text()
        .await
        .map_err(|err| err.to_string())?;

    let mut segments: Vec<String> = Vec::new();
    let mut init_segment: Option<String> = None;
    for line in media.lines().map(str::trim) {
        if line.is_empty() {
            continue;
        }
        if line.starts_with("#EXT-X-KEY") && line.contains("METHOD=AES-128") {
            return Err("该视频是加密 HLS，当前版本暂不支持下载".into());
        }
        if line.starts_with("#EXT-X-MAP") {
            if let Some(uri) = attr_value(line, "URI") {
                init_segment = Some(absolute_url(&media_url, &uri));
            }
            continue;
        }
        if line.starts_with('#') {
            continue;
        }
        segments.push(absolute_url(&media_url, line));
    }

    if segments.is_empty() {
        return Err("m3u8 没有找到视频分片".into());
    }

    let mut file = File::create(target).map_err(|err| err.to_string())?;
    if let Some(init) = init_segment {
        let data = client
            .get(&init)
            .send()
            .await
            .map_err(|err| err.to_string())?
            .error_for_status()
            .map_err(|err| err.to_string())?
            .bytes()
            .await
            .map_err(|err| err.to_string())?;
        file.write_all(&data).map_err(|err| err.to_string())?;
    }

    for segment in segments {
        let data = client
            .get(&segment)
            .send()
            .await
            .map_err(|err| err.to_string())?
            .error_for_status()
            .map_err(|err| err.to_string())?
            .bytes()
            .await
            .map_err(|err| err.to_string())?;
        file.write_all(&data).map_err(|err| err.to_string())?;
    }
    Ok(())
}

#[tauri::command]
async fn download_media(
    app: tauri::AppHandle,
    url: String,
    filename: String,
    is_hls: Option<bool>,
) -> Result<String, String> {
    if !(url.starts_with("http://") || url.starts_with("https://")) {
        return Err("only http(s) is supported".into());
    }

    let client = reqwest::Client::builder()
        .user_agent(
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 \
             (KHTML, like Gecko) Chrome/122.0 Safari/537.36",
        )
        .timeout(Duration::from_secs(600))
        .redirect(reqwest::redirect::Policy::limited(8))
        .build()
        .map_err(|err| err.to_string())?;

    let stem = safe_filename(&filename);
    let hls = is_hls.unwrap_or(false) || url.to_lowercase().contains(".m3u8");

    let mut dir = app.path().download_dir().unwrap_or_else(|_| {
        app.path()
            .app_data_dir()
            .unwrap_or_else(|_| PathBuf::from("."))
    });
    dir = dir.join("AuroraTV");
    if fs::create_dir_all(&dir).is_err() {
        dir = app
            .path()
            .app_data_dir()
            .map_err(|err| err.to_string())?
            .join("downloads");
        fs::create_dir_all(&dir).map_err(|err| err.to_string())?;
    }

    if hls {
        let target = unique_download_path(&dir, &stem, "ts");
        download_hls(&client, &url, &target).await?;
        return Ok(target.to_string_lossy().to_string());
    }

    let ext = reqwest::Url::parse(&url)
        .ok()
        .and_then(|parsed| {
            parsed
                .path_segments()
                .and_then(|mut parts| parts.next_back().map(|name| name.to_string()))
        })
        .and_then(|name| name.rsplit_once('.').map(|(_, ext)| ext.to_lowercase()))
        .filter(|ext| matches!(ext.as_str(), "mp4" | "mkv" | "webm" | "avi" | "mov"))
        .unwrap_or_else(|| "mp4".to_string());

    let target = unique_download_path(&dir, &stem, &ext);
    let response = client
        .get(&url)
        .send()
        .await
        .map_err(|err| err.to_string())?;
    let response = response.error_for_status().map_err(|err| err.to_string())?;
    let data = response.bytes().await.map_err(|err| err.to_string())?;
    let mut file = File::create(&target).map_err(|err| err.to_string())?;
    file.write_all(&data).map_err(|err| err.to_string())?;
    Ok(target.to_string_lossy().to_string())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .invoke_handler(tauri::generate_handler![fetch_text, http_request, download_media])
        .run(tauri::generate_context!())
        .expect("error while running Aurora TV");
}
