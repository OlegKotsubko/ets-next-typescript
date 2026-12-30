'use client'
import { useCountdown, type OverlayCommand } from '@/lib/overlays/useCountdown'
import { useSlides } from '@/lib/overlays/useSlides'
import { useProjectAsset } from '@/components/broadcast/MediaProvider'
import { TitleBackground } from '@/components/broadcast/TitleBackground'
import type { OverlayBackground, SponsorInfo } from '@/lib/broadcast/types'
import styles from './OpeningTimerSponsors.module.scss'
import type { Data } from './model'

type Props = {
  data: {
    widget: Data
    command?: OverlayCommand
    background?: OverlayBackground
    // Resolved by the take routes, keyed by field name; the widget holds only ids.
    sponsors?: Record<string, SponsorInfo[]>
  }
}

// OpeningTimer with a row of sponsors under the clock. The sponsors rotate on
// their own; start / stop / reset drive only the countdown.
export default function OpeningTimerSponsors({ data }: Props) {
  const { widget } = data
  const { display } = useCountdown(widget as unknown as Record<string, unknown>, data.command)
  const logo = useProjectAsset('logo')

  return (
    <div className={styles.root}>
      <TitleBackground background={data.background} />
      <div>
        {logo && (
          // eslint-disable-next-line @next/next/no-img-element
          <img className={styles.logo}
            src={logo.url}
            alt=""
            data-anim="logo" />
        )}
        <div data-anim="label">
          <div className={styles.text}>
            {widget.text}
          </div>
          {widget.sub_text ? (
            <div className={styles.subText}>
              {widget.sub_text}
            </div>
          ) : null}
        </div>
        <div className={styles.time}
          data-anim="time">
          {display}
        </div>
        <Sponsors sponsors={data.sponsors?.sponsors ?? []}
          perSlide={widget.sponsors_per_slide}
          seconds={widget.rotation_interval} />
      </div>
    </div>
  )
}

// Every group is on the page from the start, stacked in one place, so its logos
// are loaded before their turn and the row never changes height.
function Sponsors({ sponsors, perSlide, seconds }: { sponsors: SponsorInfo[]; perSlide: number; seconds: number }) {
  const { slides, active } = useSlides(sponsors, perSlide, seconds)
  if (!slides.length) return null
  return (
    <div className={styles.sponsors}
      data-anim="sponsors">
      {slides.map((slide, i) => (
        <div key={slide[0].id}
          className={styles.slide}
          data-slide={i === active ? 'active' : 'waiting'}>
          {slide.map((s) => (s.logo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={s.id}
              className={styles.sponsor}
              src={s.logo}
              alt={s.name} />
          ) : (
            <span key={s.id}
              className={styles.sponsorName}>
              {s.name}
            </span>
          )))}
        </div>
      ))}
    </div>
  )
}
