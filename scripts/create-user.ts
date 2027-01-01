// Creates a superadmin: the way in to a new database. Everyone else is added
// on the /users page.
// Usage: npx tsx scripts/create-user.ts <email> <password> "<name>"
import { config } from 'dotenv'

config({ path: ['.env.local', '.env'] })

const [, , email, password, name] = process.argv
if (!email || !password || !name) {
  console.error('Usage: npx tsx scripts/create-user.ts <email> <password> "<name>"')
  process.exit(1)
}

// Wrapped in main() rather than top-level await: the repo has no "type":"module",
// so tsx transpiles this to CJS, where top-level await is unavailable.
async function main() {
  // Dynamic imports so dotenv runs before @/lib/auth reads process.env.
  const { createUserSchema } = await import('../db/schemas/users')
  const { auth } = await import('../lib/auth')

  const input = createUserSchema.safeParse({ email, password, name, roles: ['superadmin'], projectIds: [] })
  if (!input.success) {
    console.error(input.error.issues.map((i) => i.message).join('\n'))
    process.exit(1)
  }
  try {
    // Without request headers this is a trusted server call.
    await auth.api.createUser({ body: { email, password, name: input.data.name, role: 'superadmin' } })
    console.log(`Created superadmin ${email}`)
  } catch (err) {
    console.error(`Failed to create ${email}:`, err instanceof Error ? err.message : err)
    process.exit(1)
  }
}

void main()
