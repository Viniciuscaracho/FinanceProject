const wrap = { maxWidth: 720, margin: '0 auto', padding: '48px 24px 80px', lineHeight: 1.8, fontSize: 15, color: '#111', fontFamily: "'Space Grotesk', system-ui, sans-serif" }
const h2 = { fontSize: 20, fontWeight: 600, margin: '32px 0 8px', color: '#111' }
const EMAIL = 'contato@orbinutri.com.br'

/* Instruções de exclusão de dados (exigidas pela Meta no cadastro do app). */
export function DataDeletion() {
  return (
    <div style={{ background: '#fff', minHeight: '100vh' }}>
    <main style={wrap}>
      <h1 style={{ fontSize: 32, fontWeight: 700, color: '#111' }}>Exclusão de dados</h1>
      <p>Como pedir a exclusão dos seus dados na Orbi.</p>

      <h2 style={h2}>Como pedir</h2>
      <ol style={{ paddingLeft: 20, listStyle: 'decimal' }}>
        <li>Envie um e-mail para <a href={`mailto:${EMAIL}?subject=Exclusão de dados`}>{EMAIL}</a> com o assunto "Exclusão de dados".</li>
        <li>Informe o e-mail da sua conta. Se você é cliente de uma loja que usa a Orbi, informe o seu número de WhatsApp e o nome da loja.</li>
        <li>Podemos pedir uma confirmação de identidade antes de excluir.</li>
      </ol>

      <h2 style={h2}>O que é excluído</h2>
      <p>Dados de conta e dados pessoais associados a você, incluindo contatos e mensagens de WhatsApp registrados na plataforma. Registros que a lei obrigue a guardar são mantidos pelo prazo legal.</p>

      <h2 style={h2}>Prazo</h2>
      <p>Os dados pessoais são excluídos em até 90 dias.</p>

      <p style={{ marginTop: 32 }}><a href="/politica-de-privacidade">Política de Privacidade</a> · <a href="/termos-de-uso">Termos de Uso</a></p>
    </main>
    </div>
  )
}
