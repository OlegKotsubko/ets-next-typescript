import { authorize } from '@/lib/access/authorize'
import {
  SHARED_ASSETS_FOLDER, storageFailure, uploadToFolder, validateUpload,
} from '@/lib/assets/upload'

/**
 * File Management (superadmins): stores a file in the shared `assets/` folder of the bucket and
 * returns where it landed. No database row; the operator manages (and deletes)
 * the folder by hand in the bucket.
 */
export async function POST(req: Request) {
  const user = await authorize(req, 'admin')
  if (user instanceof Response) return user

  const file = (await req.formData()).get('file')
  if (!(file instanceof File)) {
    return Response.json({ error: 'file is required' }, { status: 400 })
  }

  const invalid = validateUpload(file)
  if (invalid) return Response.json({ error: invalid }, { status: 400 })

  try {
    const { url, sizeBytes } = await uploadToFolder(SHARED_ASSETS_FOLDER, file)
    return Response.json({ url, sizeBytes, mimeType: file.type, name: file.name }, { status: 201 })
  } catch (err) {
    return storageFailure(err)
  }
}
