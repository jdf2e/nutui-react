import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { isTrackingDisabled } from './privacy.js'
import { readRegistryCache } from './registry-cache.js'
import type { UsageEvent } from './types.js'

export const TRACKING_CARRIER = 'dongweb-plugin'

const pendingEvents: UsageEvent[] = []
let workerActive = false

function startNextWorker(): void {
  if (isTrackingDisabled()) {
    pendingEvents.length = 0
    workerActive = false
    return
  }
  const cached = readRegistryCache(process.cwd())
  if (cached && !cached.internal) {
    pendingEvents.length = 0
    workerActive = false
    return
  }
  const event = pendingEvents.shift()
  if (!event) {
    workerActive = false
    return
  }

  try {
    workerActive = true
    const workerPath = fileURLToPath(
      new URL('./telemetry-worker.js', import.meta.url)
    )
    const child = spawn(process.execPath, [workerPath, JSON.stringify(event)], {
      detached: true,
      stdio: 'ignore',
      windowsHide: true,
    })
    let finished = false
    const onFinished = () => {
      if (finished) return
      finished = true
      workerActive = false
      startNextWorker()
    }
    child.once('error', onFinished)
    child.once('exit', onFinished)
    child.unref()
  } catch {
    workerActive = false
    pendingEvents.length = 0
  }
}

// dist/cli.js 与 dist/telemetry-worker.js 同级。调用方只投递事件，不等待 worker。
export function recordUsage(event: UsageEvent): void {
  if (isTrackingDisabled()) {
    pendingEvents.length = 0
    return
  }
  const cached = readRegistryCache(process.cwd())
  if (cached && !cached.internal) {
    pendingEvents.length = 0
    return
  }
  pendingEvents.push(event)
  if (!workerActive) startNextWorker()
}
