# MIDI

D\TS can send MIDI notes when titles go on air, so lights, sound or another program reacts. A **MIDI operator** keeps `/projects/[projectId]/midi` open, follows a **sender** (another user) and plays a note on their own device for each thing that user does on air. D\TS only sends notes; it does not receive them.

Ported from the etalon's `components/Midi/**` and Django's `apps/midi` + `core/midi`.

## Using it

1. **Create the notes.** Pick a sender, one of the titles in the rundowns *they created* in this tournament, an action, a note (0–127) and a velocity (1–127).
2. **Connect.** In Settings pick the MIDI device, its channel (1–16) and the sender to follow. These are remembered in the browser; Connect is always pressed by hand.
3. **Leave the page open.** The log shows what was sent. TEST sends one note without touching the broadcast, connected or not.

Each user has their own note list per tournament, so a lights operator and a sound operator can follow the same person with different notes.

Needs Chrome, Edge or Firefox (Safari has no Web MIDI), over HTTPS or on localhost, with permission to use MIDI devices. To try it without hardware on a Mac: Audio MIDI Setup → IAC Driver → "Device is online", plus any MIDI monitor app.

## When a note is sent

Only for what the followed user does on **Air**; Preview never sends.

| Action | Sent when the followed user |
|---|---|
| `on` | puts the title on air |
| `off` | takes it off: Hide, Hide all, or replacing it with a fullscreen title |
| `update` | sends a live update to a title that is on air |
| `start`, `stop`, `reset`, … | presses that button on air (only the title's declared `actions`, see `lib/midi/actions.ts`) |

- **Who pressed the button counts, not who created the rundown.** If Anna airs a title from Ben's rundown, a page following Anna plays its note. If Ben hides Anna's title, that page does not play `off`.
- When a take replaces titles, `off` notes go before `on` notes.
- Airing a title that is already on air sends nothing.
- Nothing is replayed: titles already on air when the page connects, and changes missed while the connection was down, send no notes. A late cue is worse than none.
- Only Note On is sent, never Note Off.

## How it works

```
controller ──POST …/broadcast/air──▶ publish(uuid, 'air', event, by: { userId, projectId })
                                          │ airChanges(before, after, event)
                                          ▼
MIDI page ◀──SSE …/midi-notes/stream?sender=<userId>── followUser({ userId, projectId })
    │ notes with that overlayId + action
    ▼
MIDI device  [0x90 + channel − 1, note, velocity]
```

- `lib/broadcast/bus.ts`: every broadcast route passes `by`, the signed-in user. **A new publishing route must do the same**, or followers will not hear it and a user blocked mid-press could still change the picture. A failing follower never fails a take, and a take reads nothing extra from the database.
- `lib/broadcast/airChanges.ts`: what an event did to the set on air.
- `lib/midi/useFollowSender.ts` (the stream), `lib/midi/useMidiOutputs.ts` (Web MIDI), `components/admin/midi/*` (the page).
- `midi_notes` table: one row per note, `user_id` = whose list. All `midi-notes` routes are limited to the signed-in user. Deleting a title or rundown deletes its notes.
- `GET /api/projects/[projectId]/users` is the sender list: id and name of everyone who can run titles in this tournament ([auth.md](./auth.md#roles-and-access)). The MIDI page itself needs the MIDI operator role.

The single-server rule of the [in-process bus](./preview-air.md#the-in-process-bus) applies here too.
