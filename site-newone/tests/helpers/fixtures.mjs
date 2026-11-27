// Dados de exemplo compartilhados pelos testes (não dependem da planilha real).
export const config = {
  nome: 'Casa Resolvida',
  slogan: 'Pequenas soluções. Uma casa mais prática.',
  descricao: 'Guia de soluções simples para a casa.',
  idioma: 'pt-BR',
  url: 'https://exemplo.com.br',
  basePath: '',
  contato: { email: 'oi@exemplo.com.br' },
  redes: { instagram: '', pinterest: '', tiktok: '' },
  analytics: { provedor: 'nenhum', id: '', dominio: '', script: '' },
  precos: { maxIdadeDias: 14 },
  planilha: { arquivo: 'dados/catalogo.xlsx', aba: 'Catálogo 30' },
  parceiros: {
    mercadolivre: { nome: 'Mercado Livre', botao: 'Ver opções no Mercado Livre', dominiosExtras: [] },
    shopee: { nome: 'Shopee', botao: 'Ver opções na Shopee', dominiosExtras: [] },
  },
  categorias: [
    { slug: 'organizacao', nome: 'Organização', tom: 'salvia', descricao: 'Pia, gavetas e cantos.', intro: 'Soluções de organização.' },
    { slug: 'cozinha', nome: 'Cozinha', tom: 'areia', descricao: 'Pia e bancada.', intro: 'Soluções para a cozinha.' },
    { slug: 'lavanderia', nome: 'Lavanderia', tom: 'menta', descricao: 'Roupa e limpeza.', intro: 'Soluções para a lavanderia.' },
    { slug: 'manutencao', nome: 'Manutenção', tom: 'terracota', descricao: 'Pequenos reparos.', intro: 'Soluções de manutenção.' },
  ],
};

export const linha = (extra = {}) => ({
  linha: 2,
  id: 'CR001',
  nome: 'Organizador ajustável para pia',
  categoria: 'Organização',
  resumo: 'Aproveita espaço embaixo da pia',
  termoBusca: 'organizador ajustável embaixo da pia',
  prioridade: 'Alta',
  risco: 'Baixo',
  cuidados: '',
  buscaMercadolivre: 'https://lista.mercadolivre.com.br/organizador-ajustavel',
  buscaShopee: 'https://shopee.com.br/search?keyword=organizador',
  linkMercadolivre: 'https://meli.la/AAA111',
  linkShopee: '',
  preco: null,
  status: 'Publicado',
  ...extra,
});

export const textoEditorial = (extra = {}) => ({
  titulo: 'Título do produto',
  problema: 'O problema.',
  solucao: 'A solução.',
  observar: ['Meça o espaço.'],
  paraQuem: 'Para quem precisa.',
  atencao: 'Confira as medidas.',
  ...extra,
});

export const anuncio = (link, extra = {}) => ({
  link,
  titulo: 'Título do anúncio no Mercado Livre',
  imagem: 'https://http2.mlstatic.com/D_NQ_NP_111-MLB222_012026-O.webp',
  imagemGrande: 'https://http2.mlstatic.com/D_NQ_NP_2X_111-MLB222_012026-O.webp',
  verificadoEm: '2026-11-26',
  ...extra,
});
