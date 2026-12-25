import { db } from '@/db'
import { assets } from '@/db/schema'
import { auth } from '@/lib/auth'
import { storageFailure, uploadAsset, validateUpload } from '@/lib/assets/upload'

export async function POST(req: Request, { params }: { params: Promise<{ projectId: string }> }) {
  const session = await auth.api.getSession({ headers: req.headers })
  if (!session) return new Response('Unauthorized', { status: 401 })

  const { projectId } = await params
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
