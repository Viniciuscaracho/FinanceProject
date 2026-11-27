// Links e status controlados pelo painel, guardados em dados/links.json.
// O que está aqui vale mais do que as colunas de links e de status da planilha.
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';

export const ARQUIVO_LINKS = 'dados/links.json';
export const STATUS_PUBLICADO = 'Publicado';
export const STATUS_RASCUNHO = 'A pesquisar';
const DOMINIOS_DA_FOTO = ['mercadolivre.com.br', 'mercadolivre.com', 'meli.la', 'mlstatic.com'];

/** { CR001: { mercadolivre, shopee, foto, status } } — só os campos que o painel já gravou. */
export function lerLinks(arquivo) {
  if (!existsSync(arquivo)) return {};
  try {
    const dados = JSON.parse(readFileSync(arquivo, 'utf8'));
    return dados && typeof dados.produtos === 'object' && dados.produtos ? dados.produtos : {};
  } catch (e) {
    throw new Error(`Não foi possível ler ${arquivo}: ${e.message}. Corrija o arquivo ou apague-o (os links voltam a vir da planilha).`);
  }
}

export function gravarLinks(arquivo, produtos, hoje) {
  const ordenado = {};
  for (const id of Object.keys(produtos).sort()) if (Object.keys(produtos[id]).length) ordenado[id] = produtos[id];
  mkdirSync(dirname(arquivo), { recursive: true });
  const temporario = `${arquivo}.tmp`;
  writeFileSync(temporario, `${JSON.stringify({ versao: 1, atualizadoEm: hoje, produtos: ordenado }, null, 2)}\n`);
  renameSync(temporario, arquivo);
}

/** Sobrepõe às linhas da planilha os links e o status do painel. Campo gravado como "" apaga o da planilha. */
export function aplicarLinks(linhas, links) {
  return linhas.map((l) => {
    const o = links[l.id] ?? {};
    return {
      ...l,
      linkMercadolivre: typeof o.mercadolivre === 'string' ? o.mercadolivre : l.linkMercadolivre,
      linkShopee: typeof o.shopee === 'string' ? o.shopee : l.linkShopee,
      linkFoto: typeof o.foto === 'string' ? o.foto : '',
      status: typeof o.status === 'string' && o.status ? o.status : l.status,
    };
  });
}

/** Pega o primeiro endereço http(s) de um texto colado; aceita "[link](link)", espaços ao redor e pontuação colada no fim. */
export function extrairLink(texto) {
  const limpo = String(texto ?? '').trim();
  if (!limpo) return '';
  return /https?:\/\/[^\s\])>"']+/i.exec(limpo)?.[0].replace(/[.,;:!?]+$/, '') ?? limpo;
}

/** O link da foto pode ser o do anúncio (ou de afiliado) do Mercado Livre, ou o endereço da própria imagem. */
export function validarLinkDaFoto(bruto) {
  const texto = String(bruto ?? '').trim();
  if (!texto) return { ok: true, vazio: true, url: '', imagemDireta: false };
  let url;
  try {
    url = new URL(texto);
  } catch {
    return { ok: false, erro: 'não é um endereço válido; cole o link completo, começando com https://' };
  }
  if (url.protocol !== 'https:') return { ok: false, erro: 'o link deve começar com https://' };
  const host = url.hostname.toLowerCase().replace(/^www\./, '');
  if (!DOMINIOS_DA_FOTO.some((d) => host === d || host.endsWith(`.${d}`))) {
    return { ok: false, erro: 'por enquanto só são aceitos links do Mercado Livre (do anúncio ou da imagem)' };
  }
  const imagemDireta = (host === 'mlstatic.com' || host.endsWith('.mlstatic.com')) && /\.(webp|jpe?g|png)$/i.test(url.pathname);
  return { ok: true, url: url.href, imagemDireta };
}
