// Lógica do painel de links: lista os produtos, valida e grava o que o usuário cola e lê a foto do anúncio.
// O servidor (servir.mjs) só expõe estas funções por HTTP.
import { execFile } from 'node:child_process';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { validarLinkAfiliado } from './afiliados.mjs';
import { atualizarAnuncios } from './anuncios.mjs';
import { carregarCatalogo } from './build.mjs';
import { LIMITE_AFINIDADE, afinidade, lerCatalogo } from './catalogo.mjs';
import { carregarConfig } from './config.mjs';
import { ARQUIVO_LINKS, STATUS_PUBLICADO, STATUS_RASCUNHO, aplicarLinks, extrairLink, gravarLinks, lerLinks, validarLinkDaFoto } from './links.mjs';
import { hojeISO } from './util.mjs';

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const CAMPOS = ['mercadolivre', 'shopee', 'foto', 'status'];
const recusar = (status, erro) => ({ ok: false, status, erro });
const semPrefixo = (texto) => texto.replace(/^[^:]*:\s*/, '');

function estadoDoLink(valor, invalido) {
  if (!valor) return { valor: '', estado: 'vazio', mensagem: '' };
  if (invalido) return { valor, estado: 'erro', mensagem: invalido.erros.join('; ') };
  return { valor, estado: 'ok', mensagem: '' };
}

/** Todos os produtos da planilha, com o estado de cada link e da foto, e um resumo para o topo da tela. */
export function listarProdutos(opcoes = {}) {
  const c = carregarCatalogo(opcoes);
  const porId = new Map(c.produtos.map((p) => [p.id, p]));
  const doProduto = (lista, id) => lista.filter((t) => t.startsWith(`${id} (`)).map(semPrefixo);

  const produtos = c.linhas
    .filter((l) => l.id)
    .map((l) => {
      const p = porId.get(l.id);
      const invalido = (parceiro) => p?.linksInvalidos.find((x) => x.parceiro === parceiro);
      const temLink = (p?.links.length ?? 0) > 0;
      const foto = p?.foto?.remota ? p.foto : null;
      const avisos = doProduto(c.avisos, l.id);
      // O build só avisa de anúncio trocado em produto publicado; aqui vale para todos, para o usuário ver o que ainda pede decisão.
      if (p && !p.publicado && p.anuncio?.titulo && afinidade(`${l.nome} ${l.termoBusca}`, p.anuncio.titulo) < LIMITE_AFINIDADE) {
        avisos.push(`o anúncio lido ("${p.anuncio.titulo}") parece ser outro produto; confira o link ${p.anuncio.nome} deste produto.`);
      }
      return {
        id: l.id,
        nome: l.nome,
        categoria: l.categoria,
        status: l.status || STATUS_RASCUNHO,
        publicado: !!p?.publicado,
        pronto: !!p && temLink && p.camposFaltando.length === 0,
        mercadolivre: estadoDoLink(l.linkMercadolivre, invalido('mercadolivre')),
        shopee: estadoDoLink(l.linkShopee, invalido('shopee')),
        foto: {
          fonte: l.linkFoto,
          url: foto?.src ?? null,
          titulo: p?.anuncio?.titulo ?? null,
          lidaEm: p?.anuncio?.verificadoEm ?? null,
          estado: foto ? 'ok' : temLink ? 'falta' : 'vazio',
        },
        problemas: doProduto(c.erros, l.id),
        avisos,
      };
    });

  const publicados = produtos.filter((p) => p.publicado);
  const resumo = {
    total: produtos.length,
    publicados: publicados.length,
    rascunhos: produtos.length - publicados.length,
    semFoto: publicados.filter((p) => p.foto.estado !== 'ok').length,
    comAtencao: produtos.filter((p) => p.problemas.length || p.avisos.length || p.mercadolivre.estado === 'erro' || p.shopee.estado === 'erro').length,
  };
  return { produtos, resumo };
}

function normalizar(campo, valor, linha, config) {
  if (campo === 'status') {
    return valor === STATUS_PUBLICADO || valor === STATUS_RASCUNHO ? { valor } : { erro: 'Status inválido.' };
  }
  const link = extrairLink(valor);
  if (campo === 'foto') {
    const r = validarLinkDaFoto(link);
    return r.ok ? { valor: r.url, avisos: [] } : { erro: `Link da foto: ${r.erro}.` };
  }
  if (!link) return { valor: '', avisos: [] };
  const r = validarLinkAfiliado(link, campo, {
    dominiosExtras: config.parceiros[campo]?.dominiosExtras ?? [],
    buscas: [linha.buscaMercadolivre, linha.buscaShopee],
  });
  return r.ok ? { valor: r.url, avisos: r.avisos } : { erro: `${config.parceiros[campo]?.nome ?? campo}: ${r.erros.join('; ')}.` };
}

// Publicar exige o mesmo que o build exige: link de afiliado válido e texto da página completo.
function motivoParaNaoPublicar(id, base, links, config, opcoes, raiz) {
  const simulados = { ...links, [id]: { ...(links[id] ?? {}), status: STATUS_PUBLICADO } };
  const c = carregarCatalogo({ ...opcoes, raiz, config, linhas: aplicarLinks(base, simulados) });
  const p = c.produtos.find((x) => x.id === id);
  const motivos = [];
  if (!p) motivos.push('o produto tem um problema no catálogo (rode o build para ver)');
  else {
    if (!p.links.length) motivos.push('cole um link de afiliado válido');
    if (p.camposFaltando.length) motivos.push(`faltam os textos da página (${p.camposFaltando.join(', ')}) em conteudo/produtos.json`);
  }
  return motivos.length ? `Ainda não dá para publicar: ${motivos.join('; ')}.` : null;
}

/**
 * Grava um campo de um produto (link de afiliado, link da foto ou status) e, se mudou um link, lê a foto.
 * campo: 'mercadolivre' | 'shopee' | 'foto' | 'status'. Link vazio apaga o valor.
 */
export async function salvarCampo({ id, campo, valor } = {}, opcoes = {}) {
  const raiz = opcoes.raiz ?? RAIZ;
  const config = opcoes.config ?? carregarConfig(raiz);
  const base = lerCatalogo(resolve(raiz, config.planilha.arquivo), config.planilha.aba);
  const linha = base.find((l) => l.id === id);
  if (!linha) return recusar(404, 'Produto não encontrado.');
  if (!CAMPOS.includes(campo)) return recusar(400, 'Campo inválido.');

  const novo = normalizar(campo, valor, linha, config);
  if (novo.erro) return recusar(422, novo.erro);

  const arquivo = join(raiz, ARQUIVO_LINKS);
  const links = lerLinks(arquivo);
  if (campo === 'status' && novo.valor === STATUS_PUBLICADO) {
    const bloqueio = motivoParaNaoPublicar(id, base, links, config, opcoes, raiz);
    if (bloqueio) return recusar(422, bloqueio);
  }

  links[id] = { ...(links[id] ?? {}), [campo]: novo.valor };
  gravarLinks(arquivo, links, hojeISO());

  let leitura = null;
  if (campo !== 'status') {
    const r = await atualizarAnuncios({ raiz, config, somenteId: id, pausaMs: 0, leitor: opcoes.leitor });
    leitura = r.resultados[0] ?? null;
  }
  const { produtos, resumo } = listarProdutos({ ...opcoes, raiz, config });
  return { ok: true, status: 200, produto: produtos.find((p) => p.id === id), resumo, leitura, avisos: novo.avisos ?? [] };
}

/** Relê as fotos de um produto (ou de todos). Sem `forcar`, só lê o que é novo, mudou ou está sem foto. */
export async function atualizarFotos({ id = null, forcar = false } = {}, opcoes = {}) {
  const raiz = opcoes.raiz ?? RAIZ;
  const config = opcoes.config ?? carregarConfig(raiz);
  const r = await atualizarAnuncios({ raiz, config, forcar, somenteId: id || null, pausaMs: opcoes.pausaMs ?? 400, leitor: opcoes.leitor });
  const { produtos, resumo } = listarProdutos({ ...opcoes, raiz, config });
  const conta = (situacao) => r.resultados.filter((x) => x.situacao === situacao).length;
  return {
    ok: true,
    status: 200,
    produtos,
    resumo,
    leituras: { lidos: conta('ok'), emCache: conta('cache'), conferir: conta('confira'), erros: r.resultados.filter((x) => x.situacao === 'erro').map((x) => ({ id: x.id, detalhe: x.detalhe })) },
  };
}

/** Roda o build de produção (pasta dist/) e devolve o que ele escreveu, para mostrar no painel. */
export function gerarProducao(raiz = RAIZ) {
  return new Promise((concluir) => {
    execFile(process.execPath, [join(raiz, 'src', 'build.mjs')], { cwd: raiz, encoding: 'utf8', maxBuffer: 8 * 1024 * 1024 }, (erro, stdout, stderr) => {
      concluir({ ok: !erro, status: 200, texto: `${stdout}${stderr}`.replace(/\r/g, '').trim() });
    });
  });
}
