/**
 * 下载当前播放集：
 * - Tauri（Windows / Android）：交给 Rust 原生命令写入下载目录
 * - 浏览器：只支持直链 mp4，HLS 需要原生端
 */
export async function downloadMedia(
  url: string,
  filename: string,
  isHls: boolean,
): Promise<string> {
  if ('__TAURI_INTERNALS__' in window) {
    const internals = (
      window as unknown as {
        __TAURI_INTERNALS__: {
          invoke: (cmd: string, args: Record<string, unknown>) => Promise<unknown>
        }
      }
    ).__TAURI_INTERNALS__
    return String(
      await internals.invoke('download_media', {
        url,
        filename,
        isHls,
      }),
    )
  }

  if (isHls) {
    throw new Error('浏览器模式暂不支持下载 HLS，请用 Windows / 手机客户端')
  }

  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  anchor.target = '_blank'
  anchor.rel = 'noreferrer'
  anchor.click()
  return filename
}
