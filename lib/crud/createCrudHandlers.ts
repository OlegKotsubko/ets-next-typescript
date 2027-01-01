import { and, asc, eq } from 'drizzle-orm'
import type { PgTable, PgColumn } from 'drizzle-orm/pg-core'
import type { z } from 'zod'
import { db } from '@/db'
import { deleteUnreferencedMedia, mediaUrlsOf } from '@/lib/storage/cleanup'
import { authorize, type AppUser } from '@/lib/access/authorize'
import type { Area } from '@/lib/access/roles'

type AnyTable = PgTable & {
  id: PgColumn
  projectId: PgColumn
}

type Params = { projectId: string; id?: string }

// The generic table shape varies per entity, and Drizzle's query builder overloads don't
// unify cleanly across arbitrary tables — this factory relies on tests (not the type
// checker) to prove runtime correctness, so internals use `any` deliberately.

export function createCrudHandlers<TTable extends AnyTable>(config: {
  table: TTable
  createSchema: z.ZodTypeAny
  updateSchema: z.ZodTypeAny
  /** Which area may read and which may change rows; a Data entity by default. */
  access?: { read: Area; write: Area }
  /** The column naming a row's owner: only they may change it. */
  owner?: PgColumn
}) {
  const { table, createSchema, updateSchema, access = { read: 'library', write: 'data' }, owner } = config
  const db_ = db as any
  const rowFilter = (user: AppUser, projectId: string, id?: string) => and(
    eq(table.id, Number(id)),
    eq(table.projectId, Number(projectId)),
    owner ? eq(owner, user.id) : undefined,
  )

  return {
    async GET(req: Request, { params }: { params: Promise<Params> }) {
      const { projectId } = await params
      const user = await authorize(req, access.read, projectId)
      if (user instanceof Response) return user
      // Without an order Postgres moves a row whenever it is updated.
      const rows = await db_.select().from(table)
        .where(eq(table.projectId, Number(projectId))).orderBy(asc(table.id))
      return Response.json(rows)
    },

    async POST(req: Request, { params }: { params: Promise<Params> }) {
      const { projectId } = await params
      const user = await authorize(req, access.write, projectId)
      if (user instanceof Response) return user
      const body = await req.json()
      const parsed = createSchema.safeParse(body)
      if (!parsed.success) return Response.json(parsed.error.flatten(), { status: 400 })
      const [row] = await db_.insert(table).values({
        ...parsed.data,
        projectId: Number(projectId),
      }).returning()
      return Response.json(row, { status: 201 })
    },

    async PATCH(req: Request, { params }: { params: Promise<Params> }) {
      const { projectId, id } = await params
      const user = await authorize(req, access.write, projectId)
      if (user instanceof Response) return user
      const body = await req.json()
      const parsed = updateSchema.safeParse(body)
      if (!parsed.success) return Response.json(parsed.error.flatten(), { status: 400 })
      const filter = rowFilter(user, projectId, id)
      const [row] = await db_.update(table)
        .set({ ...parsed.data, updatedAt: new Date() })
        .where(filter)
        .returning()
      if (!row) return new Response('Not found', { status: 404 })
      return Response.json(row)
    },

    async DELETE(req: Request, { params }: { params: Promise<Params> }) {
      const { projectId, id } = await params
      const user = await authorize(req, access.write, projectId)
      if (user instanceof Response) return user
      const filter = rowFilter(user, projectId, id)
      const [row] = await db_.delete(table).where(filter).returning()
      if (!row) return new Response('Not found', { status: 404 })
      // The row is gone; drop its uploaded files too (unless another row uses them).
      await deleteUnreferencedMedia(Number(projectId), mediaUrlsOf(table, row))
      return new Response(null, { status: 204 })
    },
  }
}
