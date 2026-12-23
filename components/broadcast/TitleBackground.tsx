import type { OverlayBackground } from '@/lib/broadcast/types'
import styles from './TitleBackground.module.scss'

// Port of etalon design/components/TitleBackground: the template's background
// bed, chosen in the rundown editor's More settings. Overlays opt in by placing
// it inside their own root, so it animates with them. The video sits over the
// image (DOM order), so a template carrying both reads as one bed.
// `data-anim="bed"` lets an overlay that animates parts (not its root) fade it.
export function TitleBackground({ background }: { background?: OverlayBackground }) {
  if (!background?.video && !background?.image) return null
  return (
    <>
      {background.image ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img className={styles.image}
          src={background.image}
          alt=""
          aria-hidden="true"
          data-anim="bed" />
      ) : null}
      {background.video ? (
        <video className={styles.video}
          src={background.video}
          autoPlay
          muted
          loop
          playsInline
          aria-hidden="true"
          data-anim="bed" />
      ) : null}
    </>
  )
}
