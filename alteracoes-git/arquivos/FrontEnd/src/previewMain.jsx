import { StrictMode, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { MemoryRouter } from 'react-router-dom'
import './index.css'
import { WhatsappGroups } from './pages/WhatsappGroups'
import { Products } from './pages/Products'
import { Toaster } from './components/ui/sonner'

// Harness de preview isolado — NÃO faz parte do app real, é só pra
// visualizar as páginas sem precisar do backend Rails (que não está
// disponível neste ambiente) nem de login. Acesse em /preview.html.
function PreviewApp() {
  const [tab, setTab] = useState('groups')

  return (
    <MemoryRouter initialEntries={['/preview']}>
      <div style={{ display: 'flex', gap: 8, padding: '12px 16px 0', borderBottom: '1px solid #e5e7eb' }}>
        <button onClick={() => setTab('groups')} style={{ fontWeight: tab === 'groups' ? 700 : 400, padding: '6px 10px', cursor: 'pointer', background: 'none', border: 'none' }}>
          Grupos WhatsApp
        </button>
        <button onClick={() => setTab('products')} style={{ fontWeight: tab === 'products' ? 700 : 400, padding: '6px 10px', cursor: 'pointer', background: 'none', border: 'none' }}>
          Produtos
        </button>
      </div>
      {tab === 'groups' ? <WhatsappGroups /> : <Products />}
      <Toaster />
    </MemoryRouter>
  )
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <PreviewApp />
  </StrictMode>
)
