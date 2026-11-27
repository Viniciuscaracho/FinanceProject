import { join, resolve } from 'node:path';
import { abrirPlanilha } from './xlsx.mjs';
import { chave, hojeISO, slugify } from './util.mjs';
import { avaliarPreco, lerPreco, mesmoLink, validarLinkAfiliado } from './afiliados.mjs';
import { ARQUIVO_LINKS, aplicarLinks, lerLinks } from './links.mjs';

const COLUNAS = {
  id: ['id'],
  nome: ['produto candidato', 'produto'],
  categoria: ['categoria'],
  resumo: ['problema que resolve'],
  termoBusca: ['termo de busca'],
  prioridade: ['prioridade inicial', 'prioridade'],
  risco: ['risco de devolucao expectativa', 'risco'],
  cuidados: ['cuidados antes de publicar'],
  buscaMercadolivre: ['busca mercado livre'],
  buscaShopee: ['busca shopee'],
  linkMercadolivre: ['link afiliado ml', 'link afiliado mercado livre'],
  linkShopee: ['link afiliado shopee'],
  preco: ['preco conferido', 'preco'],
  status: ['status'],
};

const OBRIGATORIAS = {
  id: 'ID',
  nome: 'Produto candidato',
  categoria: 'Categoria',
  resumo: 'Problema que resolve',
  linkMercadolivre: 'Link afiliado ML',
  linkShopee: 'Link afiliado Shopee',
  status: 'Status',
};

const CAMPOS_EDITORIAIS = {
  titulo: 'título',
  problema: 'o problema',
  solucao: 'a solução',
  observar: 'o que observar antes de comprar',
  paraQuem: 'para quem pode valer a pena',
  atencao: 'pontos de atenção',
};

const texto = (v) => (v === null || v === undefined ? '' : String(v).trim());

/** Lê a aba do catálogo e devolve uma linha-objeto por produto (sem validar). */
export function lerCatalogo(caminho, aba) {
  const linhas = abrirPlanilha(caminho).linhas(aba);
  const cabecalho = linhas[0] ?? [];

  const indice = {};
  cabecalho.forEach((titulo, i) => {
    const k = chave(titulo);
    for (const [campo, nomes] of Object.entries(COLUNAS)) {
      if (indice[campo] === undefined && nomes.includes(k)) indice[campo] = i;
    }
  });

  const faltando = Object.entries(OBRIGATORIAS).filter(([campo]) => indice[campo] === undefined);
  if (faltando.length) {
    throw new Error(`A aba "${aba}" não tem a(s) coluna(s): ${faltando.map(([, rotulo]) => rotulo).join(', ')}.`);
  }

  const itens = [];
  linhas.slice(1).forEach((linha, i) => {
    if (!linha.some((v) => v !== null && v !== '')) return;
    const valor = (campo) => (indice[campo] === undefined ? null : (linha[indice[campo]] ?? null));
    itens.push({
      linha: i + 2,
      id: texto(valor('id')),
      nome: texto(valor('nome')),
      categoria: texto(valor('categoria')),
      resumo: texto(valor('resumo')),
      termoBusca: texto(valor('termoBusca')),
      prioridade: texto(valor('prioridade')),
      risco: texto(valor('risco')),
      cuidados: texto(valor('cuidados')),
      buscaMercadolivre: texto(valor('buscaMercadolivre')),
      buscaShopee: texto(valor('buscaShopee')),
      linkMercadolivre: texto(valor('linkMercadolivre')),
      linkShopee: texto(valor('linkShopee')),
      preco: valor('preco'),
      status: texto(valor('status')),
    });
  });
  return itens;
}

/** Linhas da planilha com os links e o status do painel (dados/links.json) por cima. */
export function lerLinhasDoCatalogo(raiz, config) {
  const planilha = resolve(raiz, config.planilha.arquivo);
  return aplicarLinks(lerCatalogo(planilha, config.planilha.aba), lerLinks(join(raiz, ARQUIVO_LINKS)));
}

const nivelPrioridade = (txt) => ({ alta: 1, media: 2, baixa: 3 })[chave(txt)] ?? 2;

// ---------- Conferência entre o produto da planilha e o anúncio lido ----------
export const LIMITE_AFINIDADE = 0.34;
const PALAVRAS_FRACAS = new Set(['para', 'com', 'sem', 'kit', 'uma', 'por', 'pecas']);
const radicais = (texto) =>
  new Set(
    chave(texto)
      .split(' ')
      .filter((p) => p.length >= 4 && !PALAVRAS_FRACAS.has(p))
      .map((p) => p.slice(0, 5)),
  );

/** Fração (0 a 1) das palavras do produto esperado que aparecem no título do anúncio. */
export function afinidade(esperado, titulo) {
  const alvo = radicais(esperado);
  if (!alvo.size) return 1;
  const achados = radicais(titulo);
  let ok = 0;
  for (const r of alvo) if (achados.has(r)) ok += 1;
  return ok / alvo.size;
}

/**
 * Combina planilha + conteúdo editorial, valida e devolve os produtos.
 * `erros` bloqueiam a publicação; `avisos` são apenas informativos.
 */
export function montarProdutos(linhas, { config, editorial = {}, anuncios = {}, hoje = hojeISO() }) {
  const erros = [];
  const avisos = [];
  const idsVistos = new Set();
  const slugsVistos = new Map();

  const categorias = new Map();
  for (const c of config.categorias) {
    categorias.set(chave(c.nome), c);
    categorias.set(c.slug, c);
  }

  const produtos = [];
  linhas.forEach((l, ordem) => {
    const rotulo = `${l.id || '(sem ID)'} (linha ${l.linha})`;
    const erro = (msg) => erros.push(`${rotulo}: ${msg}`);
    const aviso = (msg) => avisos.push(`${rotulo}: ${msg}`);

    if (!l.id) {
      aviso('linha sem ID; ignorada.');
      return;
    }
    if (idsVistos.has(l.id)) {
      erro('ID repetido na planilha.');
      return;
    }
    idsVistos.add(l.id);

    const categoria = categorias.get(chave(l.categoria));
    if (!categoria) {
      erro(`categoria "${l.categoria}" não existe em site.config.json.`);
      return;
    }

    const publicado = chave(l.status) === 'publicado';
    const ed = editorial[l.id] ?? {};
    const slug = slugify(ed.slug || l.nome);
    if (!slug) {
      erro('não foi possível gerar o endereço (slug) a partir do nome.');
      return;
    }
    if (slugsVistos.has(slug)) erro(`o endereço "/produto/${slug}/" já é usado por ${slugsVistos.get(slug)}.`);
    slugsVistos.set(slug, l.id);

    const camposFaltando = Object.entries(CAMPOS_EDITORIAIS)
      .filter(([campo]) => (campo === 'observar' ? !Array.isArray(ed.observar) || !ed.observar.length : !texto(ed[campo])))
      .map(([, rotuloCampo]) => rotuloCampo);

    const buscas = { mercadolivre: l.buscaMercadolivre, shopee: l.buscaShopee };
    const brutos = { mercadolivre: l.linkMercadolivre, shopee: l.linkShopee };
    const links = [];
    const linksPendentes = [];
    const linksInvalidos = [];
    for (const [parceiro, info] of Object.entries(config.parceiros)) {
      const r = validarLinkAfiliado(brutos[parceiro], parceiro, {
        dominiosExtras: info.dominiosExtras ?? [],
        buscas: [buscas.mercadolivre, buscas.shopee],
      });
      if (r.vazio) {
        linksPendentes.push(parceiro);
        continue;
      }
      if (!r.ok) {
        linksInvalidos.push({ parceiro, nome: info.nome, erros: r.erros });
        for (const m of r.erros) (publicado ? erro : aviso)(`link ${info.nome}: ${m}.`);
        continue;
      }
      links.push({ parceiro, nome: info.nome, botao: info.botao, url: r.url });
      for (const m of r.avisos) aviso(`link ${info.nome}: ${m}.`);
    }

    // A foto vem da leitura do anúncio (painel ou npm run anuncios), mas só vale enquanto o link do produto for o mesmo.
    let foto = null;
    let anuncio = null;
    for (const link of links) {
      const lido = anuncios[l.id]?.[link.parceiro];
      if (!lido) continue;
      if (!mesmoLink(lido.link, link.url)) {
        aviso(`o link ${link.nome} mudou desde a última leitura do anúncio; use "Atualizar fotos" no painel (ou rode "npm run anuncios") para atualizar a foto.`);
        continue;
      }
      anuncio = { parceiro: link.parceiro, nome: link.nome, titulo: lido.titulo ?? null, verificadoEm: lido.verificadoEm };
      if (lido.imagem) foto = { src: lido.imagem, grande: lido.imagemGrande ?? null, remota: true, origem: link.nome };
      if (publicado && lido.titulo && afinidade(`${l.nome} ${l.termoBusca}`, lido.titulo) < LIMITE_AFINIDADE) {
        aviso(`o anúncio lido ("${lido.titulo}") parece ser outro produto; confira o link ${link.nome} deste produto.`);
      }
      break;
    }

    const precoLido = lerPreco(l.preco);
    const avaliacao = avaliarPreco(precoLido, hoje, config.precos.maxIdadeDias);
    if (precoLido && !avaliacao.exibir) aviso(`o preço informado não será exibido: ${avaliacao.motivo}.`);

    if (publicado) {
      if (!links.length && !linksInvalidos.length) {
        erro('está como "Publicado", mas não tem link de afiliado (cole um no painel ou preencha "Link afiliado ML" e/ou "Link afiliado Shopee" na planilha).');
      }
      if (camposFaltando.length) erro(`conteúdo editorial incompleto em conteudo/produtos.json: faltam ${camposFaltando.join(', ')}.`);
    }

    produtos.push({
      id: l.id,
      linha: l.linha,
      ordem,
      slug,
      nome: l.nome,
      titulo: texto(ed.titulo) || l.nome,
      resumo: l.resumo,
      termoBusca: l.termoBusca,
      categoria,
      prioridade: nivelPrioridade(l.prioridade),
      risco: l.risco,
      cuidados: l.cuidados,
      status: l.status || 'A pesquisar',
      publicado,
      problema: texto(ed.problema),
      solucao: texto(ed.solucao),
      observar: Array.isArray(ed.observar) ? ed.observar.map(texto).filter(Boolean) : [],
      paraQuem: texto(ed.paraQuem),
      atencao: texto(ed.atencao),
      pergunta: texto(ed.pergunta),
      destaque: ed.destaque === true,
      icone: texto(ed.icone),
      foto,
      anuncio,
      imagemAlt: texto(ed.imagemAlt),
      links,
      linksPendentes,
      linksInvalidos,
      buscas,
      preco: precoLido && avaliacao.exibir ? precoLido : null,
      camposFaltando,
    });
  });

  for (const id of Object.keys(editorial)) {
    if (!idsVistos.has(id)) avisos.push(`conteudo/produtos.json: o ID "${id}" não existe na planilha.`);
  }

  return { produtos, erros, avisos };
}

export const ordenar = (lista) => [...lista].sort((a, b) => a.prioridade - b.prioridade || a.ordem - b.ordem);

// Alterna entre categorias para dar variedade (ex.: destaques da home).
export function intercalarPorCategoria(lista, max) {
  const filas = new Map();
  for (const p of ordenar(lista)) {
    if (!filas.has(p.categoria.slug)) filas.set(p.categoria.slug, []);
    filas.get(p.categoria.slug).push(p);
  }
  const resultado = [];
  const grupos = [...filas.values()];
  while (resultado.length < max && grupos.some((g) => g.length)) {
    for (const g of grupos) {
      if (resultado.length >= max) break;
      if (g.length) resultado.push(g.shift());
    }
  }
  return resultado;
}

export function escolherDestaques(produtos, max = 8) {
  const marcados = ordenar(produtos).filter((p) => p.destaque);
  return marcados.length ? marcados.slice(0, max) : intercalarPorCategoria(produtos, max);
}

export function relacionados(produto, produtos, quantidade = 3) {
  const mesmaCategoria = ordenar(produtos).filter((p) => p.categoria.slug === produto.categoria.slug);
  const pos = mesmaCategoria.findIndex((p) => p.id === produto.id);
  const resto = [...mesmaCategoria.slice(pos + 1), ...mesmaCategoria.slice(0, Math.max(pos, 0))];
  return resto.filter((p) => p.id !== produto.id).slice(0, quantidade);
}
