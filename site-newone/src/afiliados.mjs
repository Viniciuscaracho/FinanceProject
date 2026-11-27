// Regras de links de afiliado e preços.
// Baseadas nas orientações da planilha: nunca usar link comum como se fosse afiliado,
// sem encurtadores externos, sem link para a página inicial e preço só com data de conferência.
import { diasEntre } from './util.mjs';

const PARCEIROS = {
  mercadolivre: {
    nome: 'Mercado Livre',
    deNome: 'do Mercado Livre',
    dominios: ['mercadolivre.com.br', 'mercadolivre.com', 'meli.la'],
    curto: (host, caminho) => host === 'meli.la' || (host === 'mercadolivre.com' && caminho.startsWith('/sec/')),
    rastreio: (params) => [...params.keys()].some((k) => k.startsWith('matt_')),
    ehBusca: (host, caminho) => host.startsWith('lista.') || /^\/(jm\/)?search/.test(caminho),
  },
  shopee: {
    nome: 'Shopee',
    deNome: 'da Shopee',
    dominios: ['shopee.com.br', 'shope.ee', 'shp.ee'],
    curto: (host) => ['s.shopee.com.br', 'shope.ee', 'shp.ee'].includes(host),
    rastreio: (params) =>
      params.has('affiliate_id') ||
      params.get('utm_medium') === 'affiliates' ||
      (params.get('utm_source') ?? '').startsWith('an_'),
    ehBusca: (_host, caminho) => caminho.startsWith('/search'),
  },
};

// Encurtadores e páginas de redirecionamento de terceiros: proibidos pelos programas.
const ENCURTADORES = [
  'bit.ly',
  'tinyurl.com',
  't.co',
  'goo.gl',
  'is.gd',
  'cutt.ly',
  'rebrand.ly',
  'ow.ly',
  'buff.ly',
  'shorturl.at',
  't.ly',
  'tiny.cc',
  'rb.gy',
  'encurtador.com.br',
  'melila.me',
  'linktr.ee',
];

const pertence = (host, dominio) => host === dominio || host.endsWith(`.${dominio}`);

export const parceirosConhecidos = () => Object.keys(PARCEIROS);

// Compara dois links; o caminho diferencia maiúsculas porque os códigos curtos (meli.la/AbC) diferenciam.
export function mesmoLink(a, b) {
  try {
    return new URL(a).href === new URL(b).href;
  } catch {
    return false;
  }
}

function normalizarParaComparar(texto) {
  try {
    const u = new URL(texto);
    return `${u.hostname.replace(/^www\./, '')}${u.pathname.replace(/\/$/, '')}${u.search}`.toLowerCase();
  } catch {
    return String(texto).trim().toLowerCase();
  }
}

/**
 * Valida o link de afiliado de um parceiro.
 * @returns {{ ok: boolean, vazio?: boolean, url: string|null, erros: string[], avisos: string[] }}
 */
export function validarLinkAfiliado(bruto, parceiro, { dominiosExtras = [], buscas = [] } = {}) {
  const regras = PARCEIROS[parceiro];
  if (!regras) throw new Error(`Parceiro desconhecido: ${parceiro}`);

  const texto = String(bruto ?? '').trim();
  if (!texto) return { ok: false, vazio: true, url: null, erros: [], avisos: [] };

  const erros = [];
  const avisos = [];
  let url;
  try {
    url = new URL(texto);
  } catch {
    return {
      ok: false,
      url: null,
      erros: ['não é um endereço válido; cole o link completo gerado no painel, começando com https://'],
      avisos,
    };
  }

  if (url.protocol !== 'https:') erros.push('o link deve começar com https://');

  const host = url.hostname.toLowerCase().replace(/^www\./, '');
  const caminho = url.pathname || '/';

  if (ENCURTADORES.some((d) => pertence(host, d))) {
    erros.push(`"${host}" é um encurtador/redirecionador externo; os programas só aceitam o link gerado no painel oficial`);
  } else {
    const permitidos = [...regras.dominios, ...dominiosExtras.map((d) => d.toLowerCase())];
    if (!permitidos.some((d) => pertence(host, d))) {
      const outro = Object.entries(PARCEIROS).find(([id, r]) => id !== parceiro && r.dominios.some((d) => pertence(host, d)));
      erros.push(
        outro
          ? `este é um link ${outro[1].deNome}, mas está na coluna ${regras.deNome}`
          : `o domínio "${host}" não é um domínio oficial ${regras.deNome}; se o link foi gerado no painel oficial, adicione o domínio em site.config.json (parceiros → ${parceiro} → dominiosExtras)`,
      );
    }
  }

  if (caminho === '/' && !url.search) erros.push('o link aponta para a página inicial; use o link do produto gerado no painel');
  if (regras.ehBusca(host, caminho)) {
    erros.push('é um link de busca/listagem (referência de pesquisa), não o link de afiliado do produto');
  }
  const comparavel = normalizarParaComparar(texto);
  if (buscas.some((b) => b && normalizarParaComparar(b) === comparavel)) {
    erros.push('é o mesmo link de busca da planilha, não o link de afiliado gerado no painel');
  }

  if (!erros.length && !regras.curto(host, caminho) && !regras.rastreio(url.searchParams)) {
    avisos.push('não parece ter rastreamento de afiliado; confirme que foi gerado no painel oficial e não é um link comum');
  }

  return { ok: erros.length === 0, url: erros.length ? null : url.href, erros, avisos };
}

/** Interpreta o conteúdo da célula de preço: número, "38,90" ou "38,90 em 25/11/2026". */
export function lerPreco(bruto) {
  if (bruto === null || bruto === undefined || bruto === '') return null;
  if (typeof bruto === 'number') return Number.isFinite(bruto) ? { valor: bruto, data: null } : null;

  let texto = String(bruto).trim();
  let data = null;
  const br = /(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(texto);
  const iso = /(\d{4})-(\d{2})-(\d{2})/.exec(texto);
  const achada = br ?? iso;
  if (achada) {
    const [a, m, d] = br ? [br[3], br[2], br[1]] : [iso[1], iso[2], iso[3]];
    const candidata = `${a}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`;
    const real = new Date(`${candidata}T00:00:00Z`);
    if (!Number.isNaN(real.getTime()) && real.toISOString().slice(0, 10) === candidata) data = candidata;
    texto = texto.replace(achada[0], ' ');
  }

  const token = /\d[\d.,]*/.exec(texto)?.[0]?.replace(/[.,]$/, '');
  if (!token) return null;
  let numero;
  if (token.includes(',')) numero = Number(token.replace(/\./g, '').replace(',', '.'));
  else if (/^\d{1,3}(\.\d{3})+$/.test(token)) numero = Number(token.replace(/\./g, ''));
  else numero = Number(token);
  return Number.isFinite(numero) ? { valor: numero, data } : null;
}

/** Decide se o preço pode ser exibido: precisa de valor, data de conferência e não pode estar velho. */
export function avaliarPreco(preco, hoje, maxIdadeDias) {
  if (!preco) return { exibir: false, motivo: null };
  if (!(preco.valor > 0)) return { exibir: false, motivo: 'valor inválido' };
  if (!preco.data) return { exibir: false, motivo: 'sem data de conferência (use o formato "38,90 em 25/11/2026")' };
  const idade = diasEntre(preco.data, hoje);
  if (idade < 0) return { exibir: false, motivo: 'a data de conferência está no futuro' };
  if (idade > maxIdadeDias) {
    return { exibir: false, motivo: `conferido há ${idade} dias (limite: ${maxIdadeDias}); atualize ou deixe em branco` };
  }
  return { exibir: true, motivo: null };
}
