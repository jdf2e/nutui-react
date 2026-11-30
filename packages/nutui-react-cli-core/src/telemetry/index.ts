import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { isTrackingDisabled } from './privacy.js'
import type { UsageEvent } from './types.js'

export const TRACKING_CARRIER = 'dongweb-plugin'

// dist/cli.js 与 dist/telemetry-worker.js 同级。调用方只投递事件，不等待 worker。
export function recordUsage(event: UsageEvent): void {
  if (isTrackingDisabled()) return
  try {
    const workerPath = fileURLToPath(
      new URL('./telemetry-worker.js', import.meta.url)
    )
    const child = spawn(process.execPath, [workerPath, JSON.stringify(event)], {
      detached: true,
      stdio: 'ignore',
      windowsHide: true,
    })
    child.on('error', () => {})
    child.unref()
  } catch {
    // 埋点不影响业务命令。
  }
}
