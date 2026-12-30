import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { Provider } from 'react-redux'
import { configureStore } from '@reduxjs/toolkit'
import { assetsApi } from '@/store/apis/assetsApi'
import { assetsEntityDef } from '@/lib/entities/assets'
import { CrudPage } from '@/components/admin/crud/CrudPage'

const nav = vi.hoisted(() => ({ params: {} as { id?: string }, push: vi.fn() }))
vi.mock('next/navigation', async (original) => ({
  ...await original<typeof import('next/navigation')>(),
  useParams: () => nav.params,
  useRouter: () => ({ push: nav.push }),
}))

function renderWithStore(ui: React.ReactElement) {
  const store = configureStore({
    reducer: { [assetsApi.reducerPath]: assetsApi.reducer },
    middleware: (gd) => gd().concat(assetsApi.middleware),
  })
  return render(<Provider store={store}>
    {ui}
  </Provider>)
}

describe('CrudPage', () => {
  it('renders an Add button for the entity', () => {
    renderWithStore(<CrudPage projectId="proj-1"
      entityDef={assetsEntityDef}
      api={assetsApi} />)
    expect(screen.getByRole('button', { name: /add asset/i })).toBeInTheDocument()
  })
})
