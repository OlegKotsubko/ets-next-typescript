'use client'
import { useCountdown, type OverlayCommand } from '@/lib/overlays/useCountdown'
import styles from './OpeningTimer.module.scss'
import type { Data } from './model'

// The clock ticks in the browser. `data.command` carries the controller's
// thread-widget action (start / stop / reset); the countdown is seeded from the
// authored hours/minutes/seconds and holds at that value until it is started.
export default function OpeningTimer({ data }: { data: { widget: Data; command?: OverlayCommand } }) {
  const { display } = useCountdown(data.widget as unknown as Record<string, unknown>, data.command)
  return (
    <div className={styles.root}>
      {/* data-anim marks the animation targets: animationIn/Out receive only
          the root, and these survive class-name refactors. */}
      <div className={styles.label}
        data-anim="label">
        {data.widget.label}
      </div>
      <div className={styles.time}
        data-anim="time">
        {display}
      </div>
    </div>
  )
}
