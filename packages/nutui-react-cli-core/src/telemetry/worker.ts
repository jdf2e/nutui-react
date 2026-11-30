import { detectInternalRegistry } from './internal-registry.js'
import { isTrackingDisabled } from './privacy.js'
import { reportUsage } from './reporter.js'
import { parseUsageEvent, type UsageEvent } from './types.js'

interface WorkerDependencies {
  detectRegistry: () => Promise<boolean>
  report: (event: UsageEvent) => Promise<void>
}

const defaultDependencies: WorkerDependencies = {
  detectRegistry: detectInternalRegistry,
  report: reportUsage,
}

export async function runTelemetryWorker(
  argv: string[],
  dependencies: WorkerDependencies = defaultDependencies
): Promise<void> {
  try {
    if (isTrackingDisabled()) return
    if (argv.length !== 1) return
    const raw: unknown = JSON.parse(argv[0])
    const event = parseUsageEvent(raw)
    if (!event) return
    if (!(await dependencies.detectRegistry())) return
    await dependencies.report(event)
  } catch {
    // worker 静默退出，不向 CLI/MCP stdio 写埋点错误。
  }
}
