export type ResolutionFailure = {
  coord: string
  // Build tool's own failure message (deepest cause; may be multi-line).
  // Used for classification. The summary shows the first line only for blocking kinds
  // whose spec sets `showReason`. --verbose shows the whole message, keeping
  // the first one seen for each coordinate and kind.
  detail: string
  config: string
}

// A whole config whose resolution threw, vs a single unresolved dep (`ResolutionFailure`).
export type UnscannableConfig = {
  config: string
  detail: string
}

export type ResolutionReport = {
  failures: ResolutionFailure[]
  scannedConfigs: string[]
  unscannable: UnscannableConfig[]
}
