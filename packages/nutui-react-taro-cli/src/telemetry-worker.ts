import { runTelemetryWorker } from '@nutui/nutui-react-cli-core/telemetry-worker'

runTelemetryWorker(process.argv.slice(2)).catch(() => {})
