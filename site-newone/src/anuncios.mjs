// Lê, nos links de afiliado (e nos links de foto do painel), o título e a foto de cada anúncio e guarda em dados/anuncios.json.
// O build usa somente esse arquivo e nunca acessa a internet.
// O painel (npm run painel) já faz isso sozinho ao salvar um link; o comando abaixo serve para reler tudo.
//   npm run anuncios                -> lê apenas links novos, alterados ou sem foto
//   npm run anuncios -- --forcar    -> lê todos de novo
//   npm run anuncios -- --id CR001  -> lê só um produto
import { execFile } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { mesmoLink, validarLinkAfiliado } from './afiliados.mjs';
import { LIMITE_AFINIDADE, afinidade, lerLinhasDoCatalogo } from './catalogo.mjs';
import { carregarConfig } from './config.mjs';
import { validarLinkDaFoto } from './links.mjs';
import { executadoDiretamente, hojeISO } from './util.mjs';

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), '..');
export const ARQUIVO_ANUNCIOS = 'dados/anuncios.json';
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36';
const CABECALHOS = { 'user-agent': UA, 'accept-language': 'pt-BR,pt;q=0.9', accept: 'text/html,application/xhtml+xml,image/*,*/*;q=0.8' };
const CODIGOS_TLS = new Set([
  'UNABLE_TO_VERIFY_LEAF_SIGNATURE',
  'UNABLE_TO_GET_ISSUER_CERT',
  'UNABLE_TO_GET_ISSUER_CERT_LOCALLY',
  'SELF_SIGNED_CERT_IN_CHAIN',
  'DEPTH_ZERO_SELF_SIGNED_CERT',
  'CERT_UNTRUSTED',
]);
const execArquivo = promisify(execFile);
const dormir = (ms) => new Promise((r) => setTimeout(r, ms));

// ---------- Leitura do cache (usada também pelo build) ----------
export function lerAnuncios(arquivo) {
  if (!existsSync(arquivo)) return {};
  try {
    const dados = JSON.parse(readFileSync(arquivo, 'utf8'));
    return dados && typeof dados.anuncios === 'object' && dados.anuncios ? dados.anuncios : {};
  } catch (e) {
    throw new Error(`Não foi possível ler ${arquivo}: ${e.message}. Apague o arquivo e rode "npm run anuncios".`);
  }
}

function gravarAnuncios(arquivo, anuncios, hoje) {
  const ordenado = {};
  for (const id of Object.keys(anuncios).sort()) if (Object.keys(anuncios[id]).length) ordenado[id] = anuncios[id];
  mkdirSync(dirname(arquivo), { recursive: true });
  writeFileSync(arquivo, `${JSON.stringify({ versao: 1, atualizadoEm: hoje, anuncios: ordenado }, null, 2)}\n`);
}

// ---------- Extração a partir do HTML ----------
const ENTIDADES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
const entidadesHtml = (s) =>
  s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (tudo, e) => {
    if (e[0] === '#') {
      const n = e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      try {
        return String.fromCodePoint(n);
      } catch {
        return tudo;
      }
    }
    return ENTIDADES[e.toLowerCase()] ?? tudo;
  });

function lerMetas(html) {
  const metas = {};
  for (const m of html.matchAll(/<meta\s+([^>]*?)\/?>/gi)) {
    const attrs = {};
    for (const a of m[1].matchAll(/([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) attrs[a[1].toLowerCase()] = a[2] ?? a[3];
    const nome = (attrs.property ?? attrs.name ?? '').toLowerCase();
    if (nome && attrs.content !== undefined && !(nome in metas)) metas[nome] = entidadesHtml(attrs.content);
  }
  return metas;
}

// "Produto - R$ 68,79" e "Produto | Mercado Livre" -> "Produto"
export const limparTitulo = (t) =>
  String(t ?? '')
    .replace(/\s+[-–—]\s*R\$\s*[\d.,]+\s*$/u, '')
    .replace(/\s*\|\s*Mercado\s*Livre\s*$/iu, '')
    .replace(/\s+/g, ' ')
    .trim();

/** Título e foto do anúncio, lidos das metatags da página de compartilhamento do link. */
export function extrairAnuncio(html) {
  const metas = lerMetas(html);
  const titulo = limparTitulo(metas['twitter:title'] || metas['og:title']);
  const imagem = metas['og:image'] || metas['twitter:image'] || '';
  if (!titulo) return { erro: 'a página não informa o título do anúncio' };
  // Fotos de produto ficam em mlstatic.com/D_...; qualquer outra coisa é imagem genérica do site.
  if (!/^https:\/\/[\w.-]*mlstatic\.com\/D_/.test(imagem)) return { erro: 'a página não traz a foto do produto' };
  return { titulo, imagem };
}

/** O CDN do Mercado Livre serve a mesma foto em vários tamanhos; -O tem ~500 px e 2X_..-O ~1000 px. */
export function variantesDaImagem(url) {
  const m = /^(https:\/\/http2\.mlstatic\.com\/D_N?Q_NP_)(?:2X_)?([\w-]+?)-[A-Z]\.(webp|jpg)$/.exec(url);
  if (!m) return { media: url, grande: null };
  const [, prefixo, id, ext] = m;
  return { media: `${prefixo}${id}-O.${ext}`, grande: `${prefixo}2X_${id}-O.${ext}` };
}

// ---------- Rede ----------
// Se o Node não confia na cadeia de certificados da rede (comum em redes corporativas), usa o curl do sistema.
let usarCurl = false;

async function curl(url, { corpo }) {
  const exe = process.platform === 'win32' ? 'curl.exe' : 'curl';
  const formato = '%{http_code}\t%{content_type}\t%{url_effective}';
  const args = ['-sL', '-m', '30', '--max-redirs', '10', '-A', UA, '-H', 'Accept-Language: pt-BR,pt;q=0.9'];
  if (corpo) args.push('-w', `\\n${formato}`);
  else args.push('-o', process.platform === 'win32' ? 'NUL' : '/dev/null', '-w', formato);
  args.push(url);
  const { stdout } = await execArquivo(exe, args, { encoding: 'utf8', maxBuffer: 32 * 1024 * 1024 });
  const corte = stdout.lastIndexOf('\n');
  const [status, tipo, final] = (corpo ? stdout.slice(corte + 1) : stdout).split('\t');
  return { status: Number(status), tipo: tipo ?? '', url: (final ?? url).trim(), html: corpo ? stdout.slice(0, corte) : '' };
}

async function baixarPagina(url) {
  if (!usarCurl) {
    try {
      const r = await fetch(url, { redirect: 'follow', headers: CABECALHOS, signal: AbortSignal.timeout(30000) });
      return { status: r.status, url: r.url, html: await r.text() };
    } catch (e) {
      if (!CODIGOS_TLS.has(e?.cause?.code)) throw e;
      usarCurl = true;
    }
  }
  return curl(url, { corpo: true });
}

async function imagemOk(url) {
  try {
    if (!usarCurl) {
      try {
        const r = await fetch(url, { headers: CABECALHOS, signal: AbortSignal.timeout(30000) });
        const ok = r.ok && /^image\//i.test(r.headers.get('content-type') ?? '');
        await r.body?.cancel();
        return ok;
      } catch (e) {
        if (!CODIGOS_TLS.has(e?.cause?.code)) throw e;
        usarCurl = true;
      }
    }
    const r = await curl(url, { corpo: false });
    return r.status === 200 && /^image\//i.test(r.tipo);
  } catch {
    return false;
  }
}

async function lerAnuncioML(link) {
  let pagina;
  for (let tentativa = 0; tentativa < 2; tentativa++) {
    try {
      pagina = await baixarPagina(link);
      break;
    } catch (e) {
      if (e?.code === 'ENOENT') return { erro: 'o Node não confia nos certificados desta rede e o "curl" não está instalado; instale o curl ou configure NODE_EXTRA_CA_CERTS' };
      if (tentativa === 1) return { erro: `falha de rede (${e?.cause?.code ?? e?.message ?? 'desconhecida'})` };
      await dormir(2000);
    }
  }
  if (pagina.status !== 200) return { erro: `o link respondeu HTTP ${pagina.status}` };

  let host = '';
  try {
    host = new URL(pagina.url).hostname;
  } catch {
    /* host vazio cai na checagem abaixo */
  }
  if (!/(^|\.)mercadolivre\.com(\.br)?$/.test(host)) return { erro: `o link terminou em "${host || pagina.url}", e não no Mercado Livre` };

  const base = extrairAnuncio(pagina.html);
  if (base.erro) return base;

  const foto = await prepararImagem(base.imagem);
  if (!foto) return { erro: 'não foi possível carregar a foto do anúncio' };
  return { titulo: base.titulo, ...foto };
}

/** Confere que a foto existe e escolhe os tamanhos médio (~500 px) e grande (~1000 px). */
async function prepararImagem(urlDaFoto) {
  const v = variantesDaImagem(urlDaFoto);
  const media = (await imagemOk(v.media)) ? v.media : (await imagemOk(urlDaFoto)) ? urlDaFoto : null;
  if (!media) return null;
  const grande = v.grande && media === v.media && (await imagemOk(v.grande)) ? v.grande : null;
  return { imagem: media, imagemGrande: grande };
}

async function lerImagemDireta(url) {
  const foto = await prepararImagem(url);
  return foto ? { titulo: null, ...foto } : { erro: 'não foi possível carregar a imagem desse endereço' };
}

/** Lê título e foto de onde o alvo manda: o endereço da imagem ou a página do anúncio. */
export const lerFonte = (alvo) => (alvo.imagemDireta ? lerImagemDireta(alvo.fonte) : lerAnuncioML(alvo.fonte || alvo.link));

/**
 * Decide de onde vem a foto de um produto: do link da foto (se houver) ou do link de afiliado do Mercado Livre.
 * A foto fica ligada ao primeiro link de afiliado válido, que é o que o build confere.
 */
export function escolherFonte(l, config) {
  const erros = [];
  let escolhido = null;
  for (const [parceiro, bruto] of [['mercadolivre', l.linkMercadolivre], ['shopee', l.linkShopee]]) {
    if (!bruto) continue;
    const v = validarLinkAfiliado(bruto, parceiro, { dominiosExtras: config.parceiros[parceiro]?.dominiosExtras ?? [], buscas: [l.buscaMercadolivre, l.buscaShopee] });
    if (v.ok) {
      escolhido = { parceiro, link: v.url };
      break;
    }
    erros.push(`link ${config.parceiros[parceiro]?.nome ?? parceiro} inválido: ${v.erros.join('; ')}`);
  }
  if (!escolhido) return erros.length ? { erro: erros.join(' | ') } : { vazio: true };

  const foto = validarLinkDaFoto(l.linkFoto);
  if (!foto.ok) return { erro: `link da foto inválido: ${foto.erro}` };
  if (foto.vazio && escolhido.parceiro !== 'mercadolivre') {
    return { erro: 'a foto só pode ser lida do Mercado Livre; cole o link da foto do anúncio ou use uma foto própria (conteudo/imagens)' };
  }
  return { ...escolhido, fonte: foto.url, imagemDireta: foto.imagemDireta };
}

// ---------- Orquestração ----------
export async function atualizarAnuncios({ raiz = RAIZ, forcar = false, somenteId = null, pausaMs = 500, log = () => {}, leitor = lerFonte, config = carregarConfig(raiz), linhas = null } = {}) {
  const linhasAtuais = linhas ?? lerLinhasDoCatalogo(raiz, config);
  const arquivo = join(raiz, ARQUIVO_ANUNCIOS);
  const anuncios = lerAnuncios(arquivo);
  const hoje = hojeISO();

  const idsDaPlanilha = new Set(linhasAtuais.map((l) => l.id));
  for (const id of Object.keys(anuncios)) if (!idsDaPlanilha.has(id)) delete anuncios[id];

  const resultados = [];
  const registrar = (r) => {
    resultados.push(r);
    log(r);
  };

  let primeiro = true;
  for (const l of linhasAtuais) {
    if (!l.id || (somenteId && l.id !== somenteId)) continue;

    const alvo = escolherFonte(l, config);
    if (alvo.vazio) {
      delete anuncios[l.id];
      continue;
    }
    if (alvo.erro) {
      delete anuncios[l.id];
      registrar({ id: l.id, produto: l.nome, situacao: 'erro', detalhe: alvo.erro });
      continue;
    }

    const atual = anuncios[l.id]?.[alvo.parceiro];
    const igual = !!atual && mesmoLink(atual.link, alvo.link) && (atual.fonte ?? '') === alvo.fonte;
    if (!forcar && atual?.imagem && igual) {
      const confere = !atual.titulo || afinidade(`${l.nome} ${l.termoBusca}`, atual.titulo) >= LIMITE_AFINIDADE;
      registrar({ id: l.id, produto: l.nome, situacao: confere ? 'cache' : 'confira', titulo: atual.titulo ?? null });
      continue;
    }

    if (!primeiro) await dormir(pausaMs);
    primeiro = false;
    const r = await leitor(alvo);
    if (r.erro) {
      // Mantém a leitura anterior se nada mudou (a falha pode ser passageira); descarta se o link ou a fonte mudaram.
      if (atual && !igual) delete anuncios[l.id];
      registrar({ id: l.id, produto: l.nome, situacao: 'erro', detalhe: r.erro });
      continue;
    }

    anuncios[l.id] = {
      [alvo.parceiro]: {
        link: alvo.link,
        ...(alvo.fonte ? { fonte: alvo.fonte } : {}),
        titulo: r.titulo ?? null,
        imagem: r.imagem,
        ...(r.imagemGrande ? { imagemGrande: r.imagemGrande } : {}),
        verificadoEm: hoje,
      },
    };
    const confere = !r.titulo || afinidade(`${l.nome} ${l.termoBusca}`, r.titulo) >= LIMITE_AFINIDADE;
    registrar({ id: l.id, produto: l.nome, situacao: confere ? 'ok' : 'confira', titulo: r.titulo ?? null });
  }

  gravarAnuncios(arquivo, anuncios, hoje);
  return { resultados, arquivo };
}

// ---------- Linha de comando ----------
const ROTULOS = { ok: 'ok      ', cache: 'em cache', confira: 'CONFIRA ', erro: 'ERRO    ' };

function imprimir(r) {
  const base = `  ${r.id}  ${ROTULOS[r.situacao]}  `;
  if (r.situacao === 'erro') console.log(`${base}${r.produto}: ${r.detalhe}`);
  else if (r.situacao === 'confira') console.log(`${base}catálogo: "${r.produto}"  |  anúncio: "${r.titulo}"  (o anúncio parece ser outro produto)`);
  else console.log(`${base}${r.titulo ?? '(foto lida do link da foto)'}`);
}

if (executadoDiretamente(import.meta.url)) {
  const args = process.argv.slice(2);
  const posId = args.indexOf('--id');
  const opcoes = { forcar: args.includes('--forcar'), somenteId: posId >= 0 ? args[posId + 1] : null, log: imprimir };
  console.log('\nLendo as fotos dos anúncios a partir dos links de afiliado (painel e planilha)...\n');
  try {
    const { resultados, arquivo } = await atualizarAnuncios(opcoes);
    const conta = (s) => resultados.filter((r) => r.situacao === s).length;
    console.log(`\nResumo: ${conta('ok')} lidos, ${conta('cache')} já estavam em cache, ${conta('confira')} para conferir, ${conta('erro')} com erro.`);
    console.log(`Arquivo atualizado: ${arquivo}`);
    if (conta('erro')) {
      console.log('Os produtos com erro continuam sem foto do anúncio; corrija o link (no painel ou na planilha) e rode o comando de novo.');
      process.exitCode = 1;
    }
    console.log('');
  } catch (e) {
    console.error(`\n${e.message}\n`);
    process.exitCode = 1;
  }
}
