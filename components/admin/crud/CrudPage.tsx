'use client'
import { useMemo, useState } from 'react'
import Link from 'next/link'
import { useParams, useRouter } from 'next/navigation'
import {
  Alert, Box, Button, IconButton, LinearProgress, Link as MuiLink, Snackbar, Tooltip,
} from '@mui/material'
import { DataGrid, type GridColDef, type GridSortModel } from '@mui/x-data-grid'
import ContentCopyIcon from '@mui/icons-material/ContentCopyOutlined'
import DeleteIcon from '@mui/icons-material/Delete'
import { copyText } from '@/lib/clipboard'
import { entityPlural, type EntityDef } from '@/lib/entities/types'
import { ImageCell, IMAGE_CELL_WIDTH } from './ImageCell'
import { EntityForm } from './EntityForm'
import { PageHeader } from './PageHeader'
import { ConfirmDeleteDialog } from './ConfirmDeleteDialog'

type EntityApi = Record<string, any>

/**
 * One Data section: its table at `/data/<section>`, and the record form at
 * `/data/<section>/<id>` (or `/new`). Rendered by the section's layout, so the
 * table's page, sorting and search survive opening a record.
 */
export function CrudPage<TRow extends { id: number }>({
  projectId, entityDef, api,
}: {
  projectId: string
  entityDef: EntityDef<TRow>
  api: EntityApi
}) {
  const router = useRouter()
  const { id: recordId } = useParams<{ id?: string }>()
  const [deleting, setDeleting] = useState<TRow | null>(null)
  // Just deleted from its own page: it is gone from the list before the table is back.
  const [deletedId, setDeletedId] = useState<number | null>(null)
  const [notice, setNotice] = useState<{ text: string; severity: 'success' | 'error' } | null>(null)
  const [search, setSearch] = useState('')
  const [pagination, setPagination] = useState({ page: 0, pageSize: 25 })
  const [sort, setSort] = useState<GridSortModel>([{ field: 'id', sort: 'asc' }])

  const plural = entityPlural(entityDef)
  const listHref = `/projects/${projectId}/data/${plural.toLowerCase()}`
  const listHookName = `useList${plural}Query`
  const createHookName = `useCreate${entityDef.entityName}Mutation`
  const updateHookName = `useUpdate${entityDef.entityName}Mutation`
  const deleteHookName = `useDelete${entityDef.entityName}Mutation`

  type Mutate<TArgs> = () => [(args: TArgs) => Promise<unknown> & { unwrap: () => Promise<unknown> }, unknown]

  const useListQuery = api[listHookName] as (projectId: string) => { data?: TRow[]; isFetching?: boolean; isError?: boolean }
  const useCreateMutation = api[createHookName] as Mutate<{ projectId: string; data: unknown }>
  const useUpdateMutation = api[updateHookName] as Mutate<{ projectId: string; id: number; data: unknown }>
  const useDeleteMutation = api[deleteHookName] as Mutate<{ projectId: string; id: number }>

  const { data, isFetching, isError } = useListQuery(projectId)
  const rows = useMemo(() => data ?? [], [data])
  const editing = rows.find((r) => String(r.id) === recordId) ?? null
  const [createRow] = useCreateMutation()
  const [updateRow] = useUpdateMutation()
  const [deleteRow] = useDeleteMutation()

  async function save(values: Record<string, unknown>) {
    if (editing) await updateRow({ projectId, id: editing.id, data: values })
    else await createRow({ projectId, data: values })
    router.push(listHref)
  }

  // A row's human label for dialogs/notices: its first listed column, else its id.
  function rowLabel(row: TRow): string {
    const first = entityDef.columns[0]
    const value = first ? row[first.field] : undefined
    return typeof value === 'string' && value ? `"${value}"` : `#${row.id}`
  }

  async function copyUrl(url: string) {
    // A locally stored file has a root-relative address; copy one that works anywhere.
    const copied = await copyText(new URL(url, window.location.origin).href)
    setNotice(copied
      ? { text: 'URL copied to clipboard', severity: 'success' }
      : { text: 'Could not copy the URL', severity: 'error' })
  }

  const visibleRows = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return rows
    return rows.filter((r) => [r.id, ...entityDef.columns.map((c) => r[c.field])]
      .some((v) => v != null && String(v).toLowerCase().includes(q)))
  }, [rows, search, entityDef.columns])

  const columns: GridColDef[] = [
    { field: 'id', headerName: 'ID', width: 80 },
    {
      field: '__image',
      headerName: entityDef.listImage.headerName,
      width: IMAGE_CELL_WIDTH[entityDef.listImage.shape] + 48,
      sortable: false,
      filterable: false,
      disableColumnMenu: true,
      renderCell: (params) => (
        <Box sx={{ display: 'flex', alignItems: 'center', height: '100%' }}>
          <ImageCell url={entityDef.listImage.url(params.row as TRow)}
            shape={entityDef.listImage.shape}
            fit={entityDef.listImage.fit} />
        </Box>
      ),
    },
    ...entityDef.columns.map((c, i): GridColDef => ({
      field: c.field,
      headerName: c.headerName,
      flex: 1,
      minWidth: 140,
      // The whole row opens the record; its name is the real link, for the
      // keyboard and for opening in a new tab.
      ...(i === 0 && {
        renderCell: (params) => (
          <MuiLink component={Link}
            href={`${listHref}/${(params.row as TRow).id}`}
            color="inherit"
            underline="hover">
            {params.value || `#${(params.row as TRow).id}`}
          </MuiLink>
        ),
      }),
    })),
    {
      field: '__actions',
      headerName: 'Actions',
      width: entityDef.copyUrl ? 112 : 88,
      align: 'right',
      headerAlign: 'right',
      sortable: false,
      filterable: false,
      disableColumnMenu: true,
      renderCell: (params) => (
        <Box sx={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center', gap: 0.5, height: '100%' }}>
          {entityDef.copyUrl && (
            <Tooltip title="Copy URL">
              <IconButton size="small"
                aria-label={`Copy URL of ${entityDef.entityName} ${(params.row as TRow).id}`}
                onClick={() => copyUrl(entityDef.copyUrl!(params.row as TRow))}>
                <ContentCopyIcon fontSize="small" />
              </IconButton>
            </Tooltip>
          )}
          <Tooltip title="Delete">
            <IconButton size="small"
              color="error"
              aria-label={`Delete ${entityDef.entityName} ${(params.row as TRow).id}`}
              onClick={() => setDeleting(params.row as TRow)}>
              <DeleteIcon fontSize="small" />
            </IconButton>
          </Tooltip>
        </Box>
      ),
    },
  ]

  // Shared by the table and the record's own page.
  const feedback = (
    <>
      <ConfirmDeleteDialog open={deleting !== null}
        title={`Delete ${entityDef.entityName}?`}
        description={deleting ? `${entityDef.entityName} ${rowLabel(deleting)} will be permanently deleted.` : ''}
        onClose={() => setDeleting(null)}
        onConfirm={async () => {
          if (!deleting) return
          const label = rowLabel(deleting)
          await deleteRow({ projectId, id: deleting.id }).unwrap()
          if (recordId) {
            setDeletedId(deleting.id)
            router.push(listHref)
          }
          setNotice({ text: `${entityDef.entityName} ${label} has been deleted`, severity: 'success' })
        }} />
      <Snackbar open={notice !== null}
        autoHideDuration={4000}
        onClose={() => setNotice(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}>
        <Alert severity={notice?.severity}
          variant="filled"
          onClose={() => setNotice(null)}>
          {notice?.text}
        </Alert>
      </Snackbar>
    </>
  )

  if (recordId && recordId !== 'new' && !editing) {
    if (isFetching || recordId === String(deletedId)) return <LinearProgress aria-label={`Loading ${entityDef.entityName}`} />
    return (
      <Alert severity={isError ? 'error' : 'warning'}
        action={(
          <Button color="inherit"
            size="small"
            component={Link}
            href={listHref}>
            {`Back to ${plural}`}
          </Button>
        )}>
        {isError
          ? `Could not load this ${entityDef.entityName.toLowerCase()}.`
          : `There is no ${entityDef.entityName.toLowerCase()} "${recordId}" in this tournament.`}
      </Alert>
    )
  }

  if (recordId) {
    return (
      <>
        <EntityForm key={recordId}
          projectId={projectId}
          entityDef={entityDef}
          row={editing}
          title={editing ? `Edit ${entityDef.entityName} ${rowLabel(editing)}` : `Add ${entityDef.entityName}`}
          onSave={save}
          onCancel={() => router.push(listHref)}
          onDelete={editing ? () => setDeleting(editing) : undefined} />
        {feedback}
      </>
    )
  }

  return (
    <Box>
      <PageHeader title={plural}
        entity={entityDef.entityName}
        onAdd={() => router.push(`${listHref}/new`)}
        search={search}
        onSearch={setSearch} />
      <DataGrid rows={visibleRows}
        columns={columns}
        getRowId={(r) => (r as TRow).id}
        autoHeight
        disableRowSelectionOnClick
        onRowClick={({ id }, event) => {
          // Links and buttons inside the row do their own thing.
          if (!(event.target as HTMLElement).closest('a, button')) router.push(`${listHref}/${id}`)
        }}
        paginationModel={pagination}
        onPaginationModelChange={setPagination}
        sortModel={sort}
        onSortModelChange={setSort}
        pageSizeOptions={[10, 25, 50, 100]}
        sx={{ 'bgcolor': 'background.shark', '& .MuiDataGrid-row': { cursor: 'pointer' } }} />
      {feedback}
    </Box>
  )
}
