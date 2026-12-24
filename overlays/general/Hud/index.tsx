import type { TeamInfo } from '@/lib/broadcast/types'
import styles from './Hud.module.scss'
import type { Data } from './model'

// The teams arrive resolved by the take routes (data.teams, keyed by field
// name); the widget itself only holds their ids and the typed scores.
export default function Hud({
  data,
}: {
  data: { widget: Data; teams?: Record<string, TeamInfo> }
}) {
  const left = data.teams?.left_team
  const right = data.teams?.right_team
  return (
    <div className={styles.root}>
      <Team team={left} />
      <span className={styles.score}>
        {`${data.widget.left_score ?? 0} : ${data.widget.right_score ?? 0}`}
      </span>
      <Team team={right} />
    </div>
  )
}

function Team({ team }: { team?: TeamInfo }) {
  return (
    <span className={styles.team}>
      {team?.logo ? (
        // eslint-disable-next-line @next/next/no-img-element -- broadcast canvas, no next/image
        <img className={styles.logo}
          src={team.logo}
          alt={team.name} />
      ) : null}
      {team?.name ?? 'TBD'}
    </span>
  )
}
