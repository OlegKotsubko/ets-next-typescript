'use client'
import { useCallback, useMemo, useState } from 'react'
import {
  Box, Button, Dialog, DialogTitle, DialogContent, DialogActions, TextField, MenuItem,
  IconButton, Snackbar, Alert, Tooltip,
} from '@mui/material'
import { DataGrid, type GridColDef } from '@mui/x-data-grid'
import EditIcon from '@mui/icons-material/Edit'
import DeleteIcon from '@mui/icons-material/Delete'
import { useForm, Controller } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { entityPlural, type EntityDef } from '@/lib/entities/types'
import { MediaWidget } from './MediaWidget'
import { SocialLinksField } from './SocialLinksField'
import { TypedImagesField } from './TypedImagesField'
import { RosterField } from './RosterField'
import { PageHeader } from './PageHeader'
import { ConfirmDeleteDialog } from './ConfirmDeleteDialog'

type EntityApi = Record<string, any>

export function CrudPage<TRow extends { id: number }>({
  projectId, entityDef, api,
}: {
  projectId: string
  entityDef: EntityDef<TRow>
  api: EntityApi
}) {
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState<TRow | null>(null)
  const [deleting, setDeleting] = useState<TRow | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  // Which media fields in the open form are mid-upload; Save waits for all of them.
  const [busyFields, setBusyFields] = useState<Record<string, boolean>>({})
  const setFieldBusy = useCallback((name: string, busy: boolean) => {
    setBusyFields((prev) => (!!prev[name] === busy ? prev : { ...prev, [name]: busy }))
  }, [])
  const uploading = Object.values(busyFields).some(Boolean)

  const plural = entityPlural(entityDef)
  const listHookName = `useList${plural}Query`
  const createHookName = `useCreate${entityDef.entityName}Mutation`
  const updateHookName = `useUpdate${entityDef.entityName}Mutation`
  const deleteHookName = `useDelete${entityDef.entityName}Mutation`

  type Mutate<TArgs> = () => [(args: TArgs) => Promise<unknown> & { unwrap: () => Promise<unknown> }, unknown]

  const useListQuery = api[listHookName] as (projectId: string) => { data?: TRow[] }
  const useCreateMutation = api[createHookName] as Mutate<{ projectId: string; data: unknown }>
  const useUpdateMutation = api[updateHookName] as Mutate<{ projectId: string; id: number; data: unknown }>
  const useDeleteMutation = api[deleteHookName] as Mutate<{ projectId: string; id: number }>

  const { data: rows = [] } = useListQuery(projectId)
  const [createRow] = useCreateMutation()
  const [updateRow] = useUpdateMutation()
  const [deleteRow] = useDeleteMutation()

  const {
    control, handleSubmit, reset, setValue, getValues,
  } = useForm({ resolver: zodResolver(entityDef.createSchema) })

  function openCreate() {
    setEditing(null)
    reset({})
    setBusyFields({})
    setOpen(true)
  }

  function openEdit(row: TRow) {
    setEditing(row)
    reset(row)
    setBusyFields({})
    setOpen(true)
  }

  async function onSubmit(data: Record<string, unknown>) {
    // Nullable DB columns come back as null and empty text fields as ''; both
    // would fail `z.*.optional()`. Strip them so optional fields validate.
    // The exception: a media field the operator emptied while editing keeps its
    // null, which is what clears the saved file.
    const mediaFields = new Set(entityDef.fields.filter((f) => f.widget === 'media').map((f) => f.name))
    const cleaned = Object.fromEntries(
      Object.entries(data).filter(([k, v]) => v !== '' && (v !== null || (editing !== null && mediaFields.has(k)))),
    )
    if (editing) await updateRow({ projectId, id: editing.id, data: cleaned })
    else await createRow({ projectId, data: cleaned })
    setOpen(false)
  }

  // A row's human label for dialogs/notices: its first listed column, else its id.
  function rowLabel(row: TRow): string {
    const first = entityDef.columns[0]
    const value = first ? row[first.field] : undefined
    return typeof value === 'string' && value ? `"${value}"` : `#${row.id}`
  }

  const visibleRows = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return rows
    return rows.filter((r) => [r.id, ...entityDef.columns.map((c) => r[c.field])]
      .some((v) => v != null && String(v).toLowerCase().includes(q)))
  }, [rows, search, entityDef.columns])

  const columns: GridColDef[] = [
    { field: 'id', headerName: 'ID', width: 80 },
    ...entityDef.columns.map((c) => ({ field: c.field, headerName: c.headerName, flex: 1, minWidth: 140 })),
    {
      field: '__actions',
      headerName: 'Actions',
      width: 112,
      align: 'right',
      headerAlign: 'right',
      sortable: false,
      filterable: false,
      disableColumnMenu: true,
      renderCell: (params) => (
        <Box sx={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center', gap: 0.5, height: '100%' }}>
          <Tooltip title="Edit">
            <IconButton size="small"
              color="primary"
              aria-label={`Edit ${entityDef.entityName} ${(params.row as TRow).id}`}
              onClick={() => openEdit(params.row as TRow)}>
              <EditIcon fontSize="small" />
            </IconButton>
          </Tooltip>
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

  return (
    <Box>
      <PageHeader title={plural}
        entity={entityDef.entityName}
        onAdd={openCreate}
        search={search}
        onSearch={setSearch} />
      <DataGrid rows={visibleRows}
        columns={columns}
        getRowId={(r) => (r as TRow).id}
        autoHeight
        disableRowSelectionOnClick
        initialState={{ pagination: { paginationModel: { pageSize: 25 } } }}
        pageSizeOptions={[10, 25, 50, 100]}
        sx={{ bgcolor: 'background.shark' }} />
      <ConfirmDeleteDialog open={deleting !== null}
        title={`Delete ${entityDef.entityName}?`}
        description={deleting ? `${entityDef.entityName} ${rowLabel(deleting)} will be permanently deleted.` : ''}
        onClose={() => setDeleting(null)}
        onConfirm={async () => {
          if (!deleting) return
          const label = rowLabel(deleting)
          await deleteRow({ projectId, id: deleting.id }).unwrap()
          setNotice(`${entityDef.entityName} ${label} has been deleted`)
        }} />
      <Snackbar open={notice !== null}
        autoHideDuration={4000}
        onClose={() => setNotice(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}>
        <Alert severity="success"
          variant="filled"
          onClose={() => setNotice(null)}>
          {notice}
        </Alert>
      </Snackbar>
      <Dialog open={open}
        onClose={() => setOpen(false)}
        fullWidth
        maxWidth="sm">
        <DialogTitle>
          {editing ? `Edit ${entityDef.entityName}` : `Add ${entityDef.entityName}`}
        </DialogTitle>
        <form onSubmit={handleSubmit(onSubmit)}>
          <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            {entityDef.fields.map((field) => (
              <Controller
                key={`${editing ? editing.id : 'new'}-${field.name}`}
                name={field.name}
                control={control}
                render={({ field: rhf, fieldState }) => {
                  if (field.widget === 'select') {
                    return (
                      <TextField
                        select
                        label={field.label}
                        value={rhf.value ?? ''}
                        onChange={rhf.onChange}
                        error={!!fieldState.error}
                        helperText={fieldState.error?.message}
                      >
                        {field.options?.map((o) => <MenuItem key={o.value}
                          value={o.value}>
                          {o.label}
                        </MenuItem>)}
                      </TextField>
                    )
                  }
                  if (field.widget === 'media') {
                    return <MediaWidget projectId={projectId}
                      field={field}
                      value={rhf.value ?? null}
                      onChange={(next, item) => {
                        rhf.onChange(next)
                        // Save the operator typing a name for every upload —
                        // but never overwrite one they already entered.
                        const target = field.autoNameField
                        if (target && item && 'mimeType' in item && !getValues(target)) setValue(target, item.name)
                      }}
                      onBusyChange={setFieldBusy}
                      error={fieldState.error?.message} />
                  }
                  if (field.widget === 'social-links') {
                    return <SocialLinksField label={field.label}
                      value={rhf.value ?? {}}
                      onChange={rhf.onChange} />
                  }
                  if (field.widget === 'typed-images') {
                    return <TypedImagesField projectId={projectId}
                      label={field.label}
                      onBusyChange={(busy) => setFieldBusy(field.name, busy)}
                      photoTypes={field.photoTypes ?? []}
                      value={rhf.value ?? []}
                      onChange={rhf.onChange} />
                  }
                  if (field.widget === 'roster') {
                    return <RosterField label={field.label}
                      projectId={projectId}
                      value={rhf.value ?? []}
                      onChange={rhf.onChange} />
                  }
                  return (
                    <TextField
                      label={field.label}
                      value={rhf.value ?? ''}
                      onChange={rhf.onChange}
                      multiline={field.widget === 'textarea'}
                      error={!!fieldState.error}
                      helperText={fieldState.error?.message}
                    />
                  )
                }}
              />
            ))}
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setOpen(false)}>
Cancel
            </Button>
            <Button type="submit"
              variant="contained"
              disabled={uploading}>
Save
            </Button>
          </DialogActions>
        </form>
      </Dialog>
    </Box>
  )
}
