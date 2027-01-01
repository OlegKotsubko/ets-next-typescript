import { authorize } from '@/lib/access/authorize'
import { storageFailure, uploadAsset, validateUpload } from '@/lib/assets/upload'

/**
 * Stores a file and returns where it landed — WITHOUT inserting any row.
 *
 * This is the half of uploading that the admin forms need: the file widget
 * uploads here, drops the returned URL into the form, and the entity's normal
 * create request inserts the row. (`/assets/upload` does both at once, which
 * would insert a second row if a form used it.)
 */
export async function POST(req: Request, { params }: { params: Promise<{ projectId: string }> }) {
  const { projectId } = await params
  const user = await authorize(req, 'library', projectId)
  if (user instanceof Response) return user

  const formData = await req.formData()
  const file = formData.get('file')
  if (!(file instanceof File)) {
    return Response.json({ error: 'file is required' }, { status: 400 })
  }

  const invalid = validateUpload(file)
  if (invalid) return Response.json({ error: invalid }, { status: 400 })

  try {
    const { url, sizeBytes } = await uploadAsset(projectId, file)
    return Response.json({ url, sizeBytes, mimeType: file.type, name: file.name }, { status: 201 })
  } catch (err) {
    return storageFailure(err)
  }
}
