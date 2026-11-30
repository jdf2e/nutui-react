import { TRACKING_CARRIER } from './index.js'
import { loadTrackSdk, type TrackInput, type TrackSdk } from './sdk-loader.js'
import type { UsageEvent } from './types.js'

const REPORT_TIMEOUT_MS = 3000

export function toTrackInput(event: UsageEvent): TrackInput {
  const extensions =
    event.kind === 'cli'
      ? {
          platform: event.platform,
          skill: event.skill,
          cliVersion: event.cliVersion,
          status: event.status,
          exitCode: event.exitCode,
          ...(event.errorCode ? { errorCode: event.errorCode } : {}),
        }
      : {
          platform: event.platform,
          serverName: event.serverName,
          skill: 'unknown',
          status: event.status,
          ...(event.errorCode ? { errorCode: event.errorCode } : {}),
        }

  return {
    type: event.kind === 'cli' ? 'cli_command' : 'mcp_tool_call',
    name:
      event.kind === 'cli' ? `${event.binName} ${event.command}` : event.name,
    carrier: TRACKING_CARRIER,
    extensions,
  }
}

export async function reportUsage(
  event: UsageEvent,
  loadSdk: () => Promise<TrackSdk | null> = loadTrackSdk
): Promise<void> {
  const sdk = await loadSdk()
  if (!sdk) return

  let timer: NodeJS.Timeout | undefined
  try {
    await Promise.race([
      sdk.track(toTrackInput(event)),
      new Promise<never>((_, reject) => {
        timer = setTimeout(
          () => reject(new Error('tracking timeout')),
          REPORT_TIMEOUT_MS
        )
        timer.unref()
      }),
    ])
  } finally {
    if (timer) clearTimeout(timer)
  }
}

export { REPORT_TIMEOUT_MS }
