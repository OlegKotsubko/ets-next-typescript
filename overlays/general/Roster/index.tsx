import { TitleBackground } from '@/components/broadcast/TitleBackground'
import type { OverlayBackground, PlayerInfo, TeamInfo } from '@/lib/broadcast/types'
import { lineupPhoto } from '@/lib/broadcast/lineupPhoto'
import styles from './Roster.module.scss'
import type { Data } from './model'

type Props = { data: { widget: Data; teams?: Record<string, TeamInfo>; background?: OverlayBackground } }

// A team's players in seat order, seat 1 on the left. The players arrive
// resolved by the take routes, already in that order.
export default function Roster({ data }: Props) {
  const team = data.teams?.team
  const players = (team?.players ?? []).slice(0, data.widget.players_on_screen)
  return (
    <div className={styles.root}>
      <TitleBackground background={data.background} />
      <div className={styles.header}
        data-anim="header">
        {team?.logo ? (
          // eslint-disable-next-line @next/next/no-img-element -- broadcast canvas, no next/image
          <img className={styles.logo}
            src={team.logo}
            alt={team.name} />
        ) : null}
        <h1 className={styles.team}>
          {team?.name ?? 'TBD'}
        </h1>
      </div>
      <div className={players.length > 5 ? `${styles.players} ${styles.dense}` : styles.players}>
        {players.map((p) => (
          <Player key={p.id}
            player={p} />
        ))}
      </div>
    </div>
  )
}

function Player({ player }: { player: PlayerInfo }) {
  const photo = lineupPhoto(player.photos)
  return (
    <div className={styles.player}
      data-anim="player">
      <div className={styles.frame}>
        {photo ? (
          // eslint-disable-next-line @next/next/no-img-element -- broadcast canvas, no next/image
          <img className={styles.photo}
            src={photo}
            alt={player.nickname} />
        ) : (
          <svg className={styles.noPhoto}
            data-testid="no-photo"
            viewBox="0 0 300 400"
            aria-hidden="true">
            <circle cx="150"
              cy="150"
              r="66" />
            <path d="M20 400c0-94 52-150 130-150s130 56 130 150z" />
          </svg>
        )}
      </div>
      <div className={styles.name}>
        <span data-testid="nickname">
          {player.nickname}
        </span>
        {player.isCaptain ? (
          <span className={styles.captain}
            role="note"
            aria-label="Captain">
            C
          </span>
        ) : null}
      </div>
    </div>
  )
}
