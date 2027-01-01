import { db } from '@/db'
import { assets } from '@/db/schema'
import { authorize } from '@/lib/access/authorize'
import { storageFailure, uploadAsset, validateUpload } from '@/lib/assets/upload'

export async function POST(req: Request, { params }: { params: Promise<{ projectId: string }> }) {
  const { projectId } = await params
  const user = await authorize(req, 'data', projectId)
  if (user instanceof Response) return user

  const formData = await req.formData()
  const file = formData.get('file')
  if (!(file instanceof File)) {
    return Response.json({ error: 'file is required' }, { status: 400 })
  }
  const invalid = validateUpload(file)
  if (invalid) return Response.json({ error: invalid }, { status: 400 })

  const assetType = formData.get('assetType') === 'background' ? 'background' : 'decor'

  let stored: { url: string; sizeBytes: number }
  try {
    stored = await uploadAsset(projectId, file)
  } catch (err) {
    return storageFailure(err)
  }
  const { url, sizeBytes } = stored
  const [row] = await db.insert(assets).values({
    projectId: Number(projectId),
    name: file.name,
    url,
    mimeType: file.type,
    sizeBytes,
    assetType,
  }).returning()
  return Response.json(row, { status: 201 })
}
