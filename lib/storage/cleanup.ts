import { getTableColumns, getTableName, sql } from 'drizzle-orm'
import type { PgTable } from 'drizzle-orm/pg-core'
import { db } from '@/db'
import { MEDIA_COLUMNS } from '@/lib/media/columns'
import { deleteObjectByUrl, isInBucketFolder } from './index'

/** The media addresses held by a row of `table` (a deleted row, as `.returning()` gives it). */
export function mediaUrlsOf(table: PgTable, row: Record<string, unknown>): string[] {
  const name = getTableName(table)
  const columns = getTableColumns(table)
  return MEDIA_COLUMNS.filter((c) => c.table === name).flatMap((c) => {
    const key = Object.keys(columns).find((k) => columns[k].name === c.column)
    const value = key ? row[key] : null
    return typeof value === 'string' && value ? [value] : []
  })
}

// One round trip: does any media column of any table still hold this address?
async function isReferenced(url: string): Promise<boolean> {
  const parts = MEDIA_COLUMNS.map((c) => sql`(select 1 from ${sql.identifier(c.table)} where ${sql.identifier(c.column)} = ${url})`)
  const res = await db.execute(sql`select 1 as hit from (${sql.join(parts, sql` union all `)}) refs limit 1`)
  const rows = Array.isArray(res) ? res : ((res as { rows?: unknown[] }).rows ?? [])
  return rows.length > 0
}

/**
 * After rows were deleted: removes their files from the bucket, but only the
 * ones in this tournament's own folder and that no remaining row uses. A video picked as an
 * overlay's mixer, or a logo shared by two rows, stays until its last user goes.
 *
 * The folder matters because a row may hold any address: without the check,
 * saving another tournament's file (or a shared one) and deleting the row would
 * delete that file.
 *
 * Never throws: the rows are already gone, so a failure here must not turn the
 * delete into an error. It is logged, and the file is left behind.
 */
export async function deleteUnreferencedMedia(projectId: number, urls: Array<string | null | undefined>): Promise<void> {
  const unique = Array.from(new Set(urls.filter((u): u is string => Boolean(u))))
  for (const url of unique) {
    try {
      // A local path, another host or folder, or no bucket configured.
      if (!isInBucketFolder(url, String(projectId))) continue
      if (await isReferenced(url)) continue
      await deleteObjectByUrl(url)
    } catch (err) {
      console.error(`[storage] could not delete ${url}:`, err)
    }
  }
}
