import { httpRequest } from './net'

export const APP_VERSION = '0.1.20'
export const RELEASES_URL = 'https://github.com/othellllo/aurora-tv/releases'
export const LATEST_RELEASE_API =
  'https://api.github.com/repos/othellllo/aurora-tv/releases/latest'

export interface LatestRelease {
  version: string
  url: string
  notes: string
}

function versionParts(version: string): number[] {
  return version
    .replace(/^v/i, '')
    .split('.')
    .map((part) => Number.parseInt(part, 10) || 0)
}

export function isNewerVersion(latest: string, current: string): boolean {
  const a = versionParts(latest)
  const b = versionParts(current)
  const length = Math.max(a.length, b.length)
  for (let index = 0; index < length; index += 1) {
    const left = a[index] ?? 0
    const right = b[index] ?? 0
    if (left !== right) return left > right
  }
  return false
}

export async function fetchLatestRelease(): Promise<LatestRelease> {
  const response = await httpRequest(LATEST_RELEASE_API, {
    headers: {
      Accept: 'application/vnd.github+json',
      'User-Agent': 'AuroraTV',
    },
  })
  if (!response.ok) throw new Error(`GitHub 返回 ${response.status}`)
  const data = JSON.parse(response.text) as {
    tag_name?: string
    html_url?: string
    body?: string
  }
  const version = (data.tag_name ?? '').replace(/^v/i, '')
  if (!version) throw new Error('没有读取到版本号')
  return {
    version,
    url: data.html_url || RELEASES_URL,
    notes: data.body ?? '',
  }
}

export async function openExternal(url: string): Promise<void> {
  if ('__TAURI_INTERNALS__' in window) {
    const internals = (
      window as unknown as {
        __TAURI_INTERNALS__: {
          invoke: (cmd: string, args: Record<string, unknown>) => Promise<unknown>
        }
      }
    ).__TAURI_INTERNALS__
    await internals.invoke('plugin:opener|open_url', { url })
    return
  }
  window.open(url, '_blank', 'noopener,noreferrer')
}
