'use client'
import { useCountdown, type OverlayCommand } from '@/lib/overlays/useCountdown'
import { useProjectAsset, useProjectAssets, useProjectVideos } from '@/components/broadcast/MediaProvider'
import { TitleBackground } from '@/components/broadcast/TitleBackground'
import type { OverlayBackground } from '@/lib/broadcast/types'
import styles from './OpeningTimer.module.scss'
import type { Data } from './model'

// The clock ticks in the browser. `data.command` carries the controller's
// thread-widget action (start / stop / reset); the countdown is seeded from the
// authored hours/minutes/seconds and holds at that value until it is started.
export default function OpeningTimer({ data }: { data: { widget: Data; command?: OverlayCommand; background?: OverlayBackground } }) {
  const { display } = useCountdown(data.widget as unknown as Record<string, unknown>, data.command)
  // The tournament's background loop, from the media manifest. Outside a
  // MediaProvider (the /dev/overlays harness, tests) this is empty and the
  // overlay simply renders without a bed — never a broken <video>.
  const [bed] = useProjectVideos('background')
  // An uploaded background image sits under the video, so a project with only a
  // still gets a bed too — and one with both gets the still as the base layer.
  const [still] = useProjectAssets('background')
  // Named slot: the tournament's asset called "logo" fills it, whatever its
  // asset type. The NAME is the contract — the same way a theme colour named
  // "primary" is what fills var(--color-primary). Rename the row in Data →
  // Assets and this slot goes empty; the overlay still renders.
  const logo = useProjectAsset('logo')
  // A bed picked on the template (rundown editor → More settings) replaces the
  // tournament default entirely.
  const own = Boolean(data.background?.video || data.background?.image)

  return (
    <div className={styles.root}>
      {own ? <TitleBackground background={data.background} /> : null}
      {!own && still && (
        // A plain <img>, not next/image: broadcast needs the file painted as
        // authored and already warmed by the manifest — optimization, lazy
        // loading and srcset all work against a frame that must be exact.
        // eslint-disable-next-line @next/next/no-img-element
        <img className={styles.still}
          src={still.url}
          alt=""
          aria-hidden="true"
          data-anim="bed" />
      )}
      {!own && bed && (
        // muted is what makes autoplay legal; loop keeps the bed running for as
        // long as the timer is up, however long the operator holds it.
        <video className={styles.bed}
          src={bed.url}
          autoPlay
          muted
          loop
          playsInline
          aria-hidden="true"
          data-anim="bed" />
      )}
      {/* data-anim marks the animation targets: animationIn/Out receive only
          the root, and these survive class-name refactors. */}
      <div>
        {logo && (
          // eslint-disable-next-line @next/next/no-img-element
          <img className={styles.logo}
            src={logo.url}
            alt=""
            data-anim="logo" />
        )}
        <div className={styles.label}
          data-anim="label">
          {data.widget.label}
        </div>
        <div className={styles.time}
          data-anim="time">
          {display}
        </div>
      </div>
    </div>
  )
}
