import { describe, it, expect } from 'vitest'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

const dir = 'db/migrations'
const sql = readdirSync(dir)
  .filter((f) => f.endsWith('.sql'))
  .map((f) => readFileSync(join(dir, f), 'utf8'))
  .join('\n')
  .toLowerCase()

describe('committed migrations (corrected baseline)', () => {
  it('create the corrected tournament + entity tables', () => {
    for (const t of ['projects', 'project_tags', 'project_favourites', 'tags', 'players',
      'player_photos', 'teams', 'team_logos', 'team_players', 'talents', 'sponsors', 'videos',
      'assets', 'themes', 'brackets', 'matches', 'seatings', 'rundowns']) {
      expect(sql).toMatch(new RegExp(`create table (if not exists )?"${t}"`))
    }
  })
  it('create the tournament_status enum and drop the invented model', () => {
    expect(sql).toMatch(/create type "public"\."tournament_status"/)
    expect(sql).not.toContain('project_mode')
    expect(sql).not.toContain('rundown_items')
    expect(sql).not.toContain('project_css')
  })
  it('drop favourites and add the tournament logo', () => {
    expect(sql).toMatch(/drop table (if exists )?"project_favourites"/)
    expect(sql).toMatch(/alter table "projects" add column "logo_url" text/)
  })
  it('drop matches, brackets and seatings', () => {
    for (const t of ['seatings', 'matches', 'brackets']) {
      expect(sql).toMatch(new RegExp(`drop table (if exists )?"${t}"`))
    }
  })
  it('re-point placed Scoreboard overlays at the Hud key', () => {
    expect(sql).toMatch(/update "rundown_overlays" set "model" = 'general-hud', "template" = 'hud' where "model" = 'general-scoreboard'/)
  })
  it('seats existing rosters in the order they were added', () => {
    expect(sql).toMatch(/alter table "team_players" add column "seat" integer/)
    expect(sql).toMatch(/row_number\(\) over \(partition by "team_id" order by "id"\)/)
  })
  it('create the MIDI notes, deleted along with their title', () => {
    expect(sql).toMatch(/create table (if not exists )?"midi_notes"/)
    expect(sql).toMatch(/foreign key \("overlay_id"\) references "public"\."rundown_overlays"\("id"\) on delete cascade/)
  })
  it('does not seed a singleton project', () => {
    expect(sql).not.toContain('insert into "projects"')
  })
  it('create the four better-auth tables', () => {
    for (const t of ['users', 'sessions', 'accounts', 'verifications']) {
      expect(sql).toMatch(new RegExp(`create table (if not exists )?"${t}"`))
    }
  })
})
