export type Channel = 'preview' | 'air'

// `command` is a transient thread-widget action (start/stop/reset, next, …)
// stamped onto the overlay's data by the reducer; overlays read it off `data`,
// which keeps the component contract a single `data` prop.
export type OverlayCommand = { action: string; at: number }

// A template's background bed; overlays opt in via <TitleBackground>.
export type OverlayBackground = { video: string | null; image: string | null }

// A `team` widget field resolved server-side at take time (lib/broadcast/teams.ts).
export type TeamInfo = { id: number; name: string; logo: string | null; players: PlayerInfo[] }

// One player of a team, in seat order (lib/broadcast/lineups.ts). `photos` is
// keyed by photo type (avatar, left, right, …) and holds only those uploaded.
export type PlayerInfo = {
  id: number
  seat: number
  nickname: string
  firstName: string | null
  lastName: string | null
  country: string | null
  isCaptain: boolean
  isStandIn: boolean
  photos: Record<string, string>
}

// One sponsor of a `sponsors` widget field, resolved the same way (lib/broadcast/sponsors.ts).
export type SponsorInfo = { id: number; name: string; logo: string | null }

export type OverlayPayload = {
  id: number
  model: string
  category: string | null
  template: string | null
  layer: number
  displayFilter: string | null
  isFullscreen: boolean
  // Stinger mixers, played by the renderer host around show/hide (cut points in ms).
  inMixer?: string | null
  outMixer?: string | null
  inCutPoint?: number | null
  outCutPoint?: number | null
  data: {
    widget: Record<string, unknown>
    command?: OverlayCommand
    background?: OverlayBackground
    // Keyed by the widget field name (e.g. `left_team`).
    teams?: Record<string, TeamInfo>
    sponsors?: Record<string, SponsorInfo[]>
  }
}

export type BroadcastEvent =
  | { type: 'air'; data: OverlayPayload[] }
  | { type: 'preview'; data: OverlayPayload[] }
  | { type: 'hide'; data: { id: number } }
  | { type: 'hide_all' }
  | { type: 'live_update'; data: { id: number; widget: Record<string, unknown> } }
  | { type: 'event'; data: { id: number; action: string; at: number } }
  // The controller's global stinger: play `mixer` over the canvas and swap to
  // the set that follows at its midpoint. Transient — never in the snapshot.
  | { type: 'play_mixer'; data: { mixer: string } }

// One `play_mixer` cue as the renderer sees it; `seq` tells repeated cues apart.
export type StingerCue = { src: string; seq: number }
