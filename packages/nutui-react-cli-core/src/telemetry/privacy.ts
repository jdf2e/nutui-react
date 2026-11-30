const FALSE_FLAG_VALUES = new Set(['', '0', 'false', 'no', 'off'])

function isFlagEnabled(value: string | undefined): boolean {
  return (
    value !== undefined && !FALSE_FLAG_VALUES.has(value.trim().toLowerCase())
  )
}

export function isTrackingDisabled(
  env: NodeJS.ProcessEnv = process.env
): boolean {
  return isFlagEnabled(env.DO_NOT_TRACK) || isFlagEnabled(env.CI)
}
