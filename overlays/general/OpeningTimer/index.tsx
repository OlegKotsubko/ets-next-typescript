'use client'
import { useCountdown, type OverlayCommand } from '@/lib/overlays/useCountdown'
import { useProjectAsset } from '@/components/broadcast/MediaProvider'
import { TitleBackground } from '@/components/broadcast/TitleBackground'
import type { OverlayBackground } from '@/lib/broadcast/types'
import styles from './OpeningTimer.module.scss'
import type { Data } from './model'

// The clock ticks in the browser. `data.command` carries the controller's
// thread-widget action (start / stop / reset); the countdown is seeded from the
// authored hours/minutes/seconds and holds at that value until it is started.
export default function OpeningTimer({ data }: { data: { widget: Data; command?: OverlayCommand; background?: OverlayBackground } }) {
  const { display } = useCountdown(data.widget as unknown as Record<string, unknown>, data.command)
  // Named slot: the tournament's asset called "logo" fills it, whatever its
  // asset type. The NAME is the contract — the same way a theme colour named
  // "primary" is what fills var(--color-primary). Rename the row in Data →
  // Assets and this slot goes empty; the overlay still renders.
  const logo = useProjectAsset('logo')

  return (
    <div className={styles.root}>
      {/* The template's bed (rundown editor → More settings); nothing when it has none. */}
      <TitleBackground background={data.background} />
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
        {/* One animation target, so the sub text moves with the text. */}
        <div data-anim="label">
          <div className={styles.text}>
            {data.widget.text}
          </div>
          {data.widget.sub_text ? (
            <div className={styles.subText}>
              {data.widget.sub_text}
            </div>
          ) : null}
        </div>
        <div className={styles.time}
          data-anim="time">
          {display}
        </div>
      </div>
    </div>
  )
}
