import { useNavigate } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'

const T = {
  bg: '#F7FAF8',
  dark: '#0D1710',
  brand: '#1B6E3A',
  text: '#111111',
  muted: '#6B6B6B',
  border: '#DDE8E1',
  light: '#EBF3EE',
}

const DISPLAY = { fontFamily: "'Space Grotesk', system-ui, sans-serif" }

function Section({ title, children }) {
  return (
    <section style={{ marginBottom: 40 }}>
      <h2 style={{ ...DISPLAY, fontSize: 20, fontWeight: 600, color: T.dark, marginBottom: 12 }}>
        {title}
      </h2>
      <div style={{ color: T.text, lineHeight: 1.8, fontSize: 15 }}>
        {children}
      </div>
    </section>
  )
}

function P({ children }) {
  return <p style={{ marginBottom: 12 }}>{children}</p>
}

function Li({ children }) {
  return (
    <li style={{ marginBottom: 8, paddingLeft: 8 }}>
      {children}
    </li>
  )
}

export function PrivacyPolicy() {
  const navigate = useNavigate()

  return (
    <div style={{ background: T.bg, minHeight: '100vh', ...DISPLAY }}>
      {/* Header */}
      <header style={{ background: '#fff', borderBottom: `1px solid ${T.border}`, padding: '16px 24px', display: 'flex', alignItems: 'center', gap: 16, position: 'sticky', top: 0, zIndex: 10 }}>
        <button
          onClick={() => navigate(-1)}
          style={{ display: 'flex', alignItems: 'center', gap: 6, background: 'none', border: 'none', cursor: 'pointer', color: T.brand, fontWeight: 500, fontSize: 14 }}
        >
          <ArrowLeft size={16} />
          Voltar
        </button>
        <div style={{ width: 1, height: 20, background: T.border }} />
        <span style={{ fontSize: 14, color: T.muted }}>orbinutri.com.br</span>
      </header>

      {/* Content */}
      <main style={{ maxWidth: 760, margin: '0 auto', padding: '48px 24px 80px' }}>
        <div style={{ marginBottom: 48 }}>
          <div style={{ display: 'inline-block', background: T.light, color: T.brand, fontSize: 12, fontWeight: 600, padding: '4px 12px', borderRadius: 20, marginBottom: 16, letterSpacing: 1, textTransform: 'uppercase' }}>
            Legal
          </div>
          <h1 style={{ fontSize: 36, fontWeight: 700, color: T.dark, marginBottom: 12, lineHeight: 1.2 }}>
            Política de Privacidade
          </h1>
          <p style={{ color: T.muted, fontSize: 14 }}>
            Última atualização: 22 de dezembro de 2026
          </p>
        </div>

        <Section title="1. Quem somos e a quem se aplica">
          <P>A <strong>Orbi</strong> é uma plataforma de atendimento e vendas pelo WhatsApp, desenvolvida e operada por Vinicius Caracho, com sede no Brasil. Contato: <a href="mailto:contato@orbinutri.com.br" style={{ color: T.brand }}>contato@orbinutri.com.br</a>.</P>
          <P>Esta política vale para duas categorias de pessoas:</P>
          <ul style={{ paddingLeft: 20 }}>
            <Li><strong>Usuários da Orbi:</strong> lojas, vendedoras e profissionais que criam uma conta. Sobre os dados dessas contas, a Orbi é a controladora.</Li>
            <Li><strong>Clientes dos usuários:</strong> pessoas que conversam com uma loja ou participam de um grupo atendido por ela. A loja é a controladora desses dados, e a Orbi os trata como operadora, em nome da loja.</Li>
          </ul>
        </Section>

        <Section title="2. Dados que tratamos e para quê">
          <ul style={{ paddingLeft: 20 }}>
            <Li><strong>Nome, e-mail e foto da conta (login com Google ou cadastro):</strong> criar e proteger o acesso.</Li>
            <Li><strong>Catálogo, preços, estoque, fotos e registros de venda:</strong> operar o serviço contratado.</Li>
            <Li><strong>Número de telefone e nome de perfil de quem escreve para a loja:</strong> identificar a conversa e o contato.</Li>
            <Li><strong>Mensagens de texto, áudios, imagens e documentos enviados ao número da loja:</strong> exibir a conversa, sugerir respostas e apoiar a venda.</Li>
            <Li><strong>Comprovantes de pagamento enviados por imagem:</strong> sinalizar o pagamento para a loja conferir.</Li>
            <Li><strong>Nome de grupos, participantes e mensagens de grupos monitorados:</strong> resumir o grupo e identificar pedidos.</Li>
            <Li><strong>Dados de pacientes, em contas de profissionais de saúde (nome, contato e informações nutricionais):</strong> prestar o serviço de agenda e acompanhamento ao profissional.</Li>
            <Li><strong>Dados de uso e registros técnicos:</strong> segurança, correção de erros e melhoria do produto.</Li>
          </ul>
          <P>Dados de cartão de crédito são processados pelos provedores de pagamento e não são armazenados pela Orbi.</P>
          <P><strong>Mensagens do WhatsApp</strong></P>
          <P>As conversas privadas chegam pela plataforma oficial do WhatsApp Business, da Meta. A leitura de grupos usa uma conexão com o número que participa deles.</P>
          <P>O conteúdo de um grupo só aparece na Orbi depois que o grupo é marcado para monitoramento. O sistema pode guardar uma cópia técnica das mensagens recebidas pelo número conectado em registros internos.</P>
          <P>As respostas sugeridas por inteligência artificial só são enviadas depois que uma pessoa as revisa e aprova. A plataforma também pode enviar mensagens automáticas, como confirmações e lembretes de agendamento.</P>
          <P>Conversas podem conter informações sobre saúde, que a lei considera sensíveis. A loja deve pedir apenas o necessário e informar seus clientes sobre o uso da Orbi.</P>
        </Section>

        <Section title="3. Inteligência artificial, compartilhamento e guarda">
          <P>Usamos serviços de inteligência artificial para redigir sugestões de resposta, resumir grupos, analisar comprovantes e transcrever áudios. O conteúdo necessário a cada tarefa é enviado ao fornecedor.</P>
          <ul style={{ paddingLeft: 20 }}>
            <Li><strong>Meta (WhatsApp):</strong> envio e recebimento de mensagens.</Li>
            <Li><strong>Anthropic:</strong> sugestões de resposta, resumos e análise de imagens.</Li>
            <Li><strong>OpenAI:</strong> transcrição de áudios.</Li>
            <Li><strong>ElevenLabs:</strong> geração de voz em funções de áudio.</Li>
            <Li><strong>Google:</strong> login, agenda, contatos autorizados e medição de uso do site.</Li>
            <Li><strong>Supabase:</strong> autenticação e banco de dados.</Li>
            <Li><strong>Cloudflare:</strong> hospedagem do site e tráfego.</Li>
            <Li><strong>Stripe e AbacatePay:</strong> pagamentos.</Li>
            <Li><strong>Sentry:</strong> monitoramento de erros.</Li>
          </ul>
          <P>Também podemos entregar dados a autoridades quando a lei ou uma ordem judicial exigir. Não vendemos dados pessoais nem os usamos para publicidade de terceiros.</P>
          <P>Alguns fornecedores processam dados fora do Brasil, conforme os mecanismos de transferência internacional previstos na LGPD.</P>
          <P>O tráfego é protegido por HTTPS. O acesso aos dados de cada conta é separado das demais.</P>
          <P>Guardamos os dados enquanto a conta estiver ativa ou pelo prazo que a lei exigir. Após o encerramento da conta ou um pedido de exclusão, os dados pessoais são excluídos em até 90 dias.</P>
        </Section>

        <Section title="4. Seus direitos">
          <P>Pela LGPD (Lei nº 13.709/2018), você pode pedir confirmação do tratamento, acesso, correção, anonimização, bloqueio, eliminação e portabilidade dos seus dados. Também pode revogar um consentimento.</P>
          <P>Escreva para <a href="mailto:contato@orbinutri.com.br" style={{ color: T.brand }}>contato@orbinutri.com.br</a>. Os passos para exclusão estão em <a href="/exclusao-de-dados" style={{ color: T.brand }}>orbinutri.com.br/exclusao-de-dados</a>. Se você é cliente de uma loja, também pode pedir diretamente a ela.</P>
        </Section>

        <Section title="5. Integrações com Google">
          <P>O uso de informações recebidas das APIs do Google segue a <a href="https://developers.google.com/terms/api-services-user-data-policy" target="_blank" rel="noopener noreferrer" style={{ color: T.brand }}>Política de Dados do Usuário dos Serviços de API do Google</a>, incluindo os requisitos de Uso Limitado.</P>
          <ul style={{ paddingLeft: 20 }}>
            <Li><strong>Login:</strong> recebemos nome, e-mail e foto, usados para criar e autenticar a conta.</Li>
            <Li><strong>Contatos:</strong> com sua autorização (<code>contacts.readonly</code>), importamos nomes, e-mails e telefones para a sua agenda na Orbi.</Li>
            <Li><strong>Agenda:</strong> com sua autorização (<code>calendar</code>), criamos, editamos e excluímos os eventos gerados pela Orbi.</Li>
          </ul>
          <P>Você pode revogar os acessos em <a href="https://myaccount.google.com/permissions" target="_blank" rel="noopener noreferrer" style={{ color: T.brand }}>myaccount.google.com/permissions</a>. Dados obtidos do Google não são vendidos nem usados em anúncios.</P>
        </Section>

        <Section title="6. Cookies e medição">
          <P>Usamos cookies e armazenamento local para manter sua sessão e preferências. Usamos o Google Analytics para medir o uso do site.</P>
        </Section>

        <Section title="7. Alterações">
          <P>Avisaremos por e-mail ou dentro da plataforma quando houver mudança importante nesta política.</P>
        </Section>

        {/* Footer link */}
        <div style={{ borderTop: `1px solid ${T.border}`, paddingTop: 32, marginTop: 48, display: 'flex', gap: 24, flexWrap: 'wrap' }}>
          <a href="/termos-de-uso" style={{ color: T.brand, fontSize: 14, textDecoration: 'none', fontWeight: 500 }}>
            Termos de Uso →
          </a>
          <a href="mailto:contato@orbinutri.com.br" style={{ color: T.muted, fontSize: 14, textDecoration: 'none' }}>
            contato@orbinutri.com.br
          </a>
        </div>
      </main>
    </div>
  )
}
