// DOM ids of the controller's buttons. They are a contract with outside systems:
// broadcasters bind hardware buttons to them, and the names are the etalon's, so
// existing bindings keep working. Do not rename them. Documented in docs/rundowns.md.
type Channel = 'preview' | 'air'

export const HIDE_MAIN_BUTTON_ID = 'Hide_Main_Button'
export const AIR_MAIN_BUTTON_ID = 'Air_Main_Button'

/** A tile's button: stage / hide on preview, or hide while on air. */
export const cardButtonId = (overlayId: number, channel: Channel) => `${overlayId}_widget-${channel}-button`

/**
 * A button of a live title in the thread's preview or air list: a declared
 * action, or `hide` for the ×. Start and Stop are one button, `start`.
 */
export const threadButtonId = (overlayId: number, channel: Channel, action: string) => (
  `${overlayId}_${channel}_thread-widget-${action}-button`
)
