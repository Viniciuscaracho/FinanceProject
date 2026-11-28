import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ErroDeBuild, construir } from '../src/build.mjs';
import { anuncio, config, linha, textoEditorial } from './helpers/fixtures.mjs';

const pasta = mkdtempSync(join(tmpdir(), 'build-'));
after(() => rmSync(pasta, { recursive: true, force: true }));

const linhas = [
  linha(),
  linha({ id: 'CR002', linha: 3, nome: 'Prateleira adesiva para banheiro', status: 'A pesquisar', linkMercadolivre: '' }),
  linha({ id: 'CR003', linha: 4, nome: 'Escorredor compacto', categoria: 'Cozinha', linkMercadolivre: 'https://meli.la/CCC333' }),
];
const editorial = { CR001: textoEditorial(), CR002: textoEditorial(), CR003: textoEditorial() };
const anuncios = { CR001: { mercadolivre: anuncio('https://meli.la/AAA111') } };

const gerar = (nome, extras = {}) =>
  construir({ modo: 'producao', saida: join(pasta, nome), config, linhas, editorial, anuncios, hoje: '2026-11-26', ...extras });
const ler = (saida, caminho) => readFileSync(join(saida, caminho), 'utf8');
const todasAsPaginas = (saida) => {
  const lista = [];
  const visitar = (dir) => {
    for (const item of readdirSync(dir, { withFileTypes: true })) {
      if (item.isDirectory()) visitar(join(dir, item.name));
      else if (item.name.endsWith('.html')) lista.push([join(dir, item.name), readFileSync(join(dir, item.name), 'utf8')]);
    }
  };
  visitar(saida);
  return lista;
};

test('a home começa pelas dúvidas da pessoa e apresenta produtos depois', () => {
  const editorialComPerguntas = {
    ...editorial,
    CR001: { ...editorial.CR001, pergunta: 'Pouco espaço embaixo da pia?' },
    CR003: { ...editorial.CR003, pergunta: 'Como organizar a cozinha?' },
  };
  const { saida } = gerar('home-problemas', { editorial: editorialComPerguntas });
  const home = ler(saida, 'index.html');
  const problemas = home.indexOf('id="problemas"');
  const categorias = home.indexOf('id="categorias"');
  const guia = home.indexOf('id="como-funciona"');
  const destaques = home.indexOf('id="destaques"');

  assert.match(home, /<h1>O que está dando trabalho na sua casa\?<\/h1>/);
  assert.match(home, /Ver problemas comuns/);
  assert.match(home, /O que você quer resolver\?/);
  assert.match(home, /<p class="eyebrow">Por problema<\/p>/);
  assert.match(home, /<p class="eyebrow">Por ambiente<\/p>/);
  assert.match(home, /<p class="eyebrow">Guia da solução<\/p>/);
  assert.ok(problemas >= 0 && problemas < categorias && categorias < guia && guia < destaques);
});

test('a chamada da home continua levando a uma seção válida sem perguntas cadastradas', () => {
  const { saida } = gerar('home-sem-perguntas');
  const home = ler(saida, 'index.html');

  assert.match(home, /href="#problemas">Ver problemas comuns/);
  assert.match(home, /id="problemas"/);
  assert.match(home, /Estamos preparando mais temas/);
});

test('a home destaca o especial de Natal e recomenda soluções editoriais relacionadas a problemas', () => {
  const editorialComPerguntas = {
    ...editorial,
    CR001: { ...editorial.CR001, pergunta: 'Pouco espaço embaixo da pia?' },
    CR003: { ...editorial.CR003, pergunta: 'Como organizar a cozinha?' },
  };
  const { saida } = gerar('home-recomendacoes', {
    editorial: editorialComPerguntas,
    produtosLoja: [{ id: 'OLLED-01', nome: 'Luminária de posto de gasolina' }],
  });
  const home = ler(saida, 'index.html');
  const secao = /<section class="secao" id="destaques"[\s\S]*?<\/section>/.exec(home)?.[0];

  assert.match(home, /href="\/natal-em-casa\/#catalogo-natal">Ver a coleção de Natal/);
  assert.match(home, /100 tipos de produtos para pesquisar no Mercado Livre/);
  assert.match(home, /href="\/natal-em-casa\/">Natal<\/a>/);
  assert.match(home, /class="faixa-natal"[\s\S]*Natal em Casa: 100 ideias para decorar/);
  assert.match(home, /class="natal-destaque__in"[\s\S]*aria-label="Árvore de Natal enfeitada com luzes e presentes"/);
  assert.equal([...home.matchAll(/class="natal-home-estilo natal-home-estilo--[^"]+" href="\/natal-em-casa\/#catalogo-natal"/g)].length, 4);
  assert.equal([...home.matchAll(/data-posicao="home-natal"/g)].length, 6);
  assert.equal([...home.matchAll(/class="natal-destaque__categoria"/g)].length, 10);
  assert.match(home, /href="\/natal-em-casa\/#catalogo-natal">Ver todos os 100 produtos/);
  assert.match(home, /href="#categorias">Produtos para casa/);
  assert.match(home, /href="\/natal-em-casa\/#natal-cat-arvore-e-estrutura"/);
  assert.match(secao ?? '', /Soluções para problemas do dia a dia/);
  assert.match(secao ?? '', /href="\/produto\/organizador-ajustavel-para-pia\/"/);
  assert.doesNotMatch(home, /OLLED|Perfil Social Casa Resolvida|Ver produtos da loja/);
});

test('a campanha de Natal publica 100 produtos, com busca direta para links em revisão', () => {
  const { saida } = gerar('campanha-natal');
  const natal = ler(saida, 'natal-em-casa/index.html');
  const sitemap = ler(saida, 'sitemap.xml');
  const links = [...natal.matchAll(/data-posicao="natal"/g)];
  const linksAfiliados = [...natal.matchAll(/data-parceiro="mercadolivre"[^>]*data-posicao="natal"/g)];
  const linksEmRevisao = [...natal.matchAll(/data-link-revisao="true"/g)];

  assert.equal(links.length, 100);
  assert.equal(linksAfiliados.length, 89);
  assert.equal(linksEmRevisao.length, 11);
  assert.match(natal, /href="https:\/\/meli\.la\/14mCTc8"/);
  assert.match(natal, /rel="sponsored nofollow noopener"/);
  assert.match(natal, /Perfil Social Casa Resolvida/);
  assert.match(natal, /<img class="natal-produto__foto" src="https:\/\/http2\.mlstatic\.com\/D_NQ_NP_/);
  assert.match(natal, /alt="Árvore de Natal artificial 1,20 m"/);
  assert.match(natal, /class="natal-produto__sem-foto"/);
  assert.match(natal, /href="https:\/\/lista\.mercadolivre\.com\.br\/kit-de-bolas-natalinas-douradas"[^>]*data-link-revisao="true"/);
  assert.match(natal, /id="natal-cat-arvore-e-estrutura"/);
  assert.doesNotMatch(natal, /href="https:\/\/meli\.la\/22mab9t"/);
  assert.doesNotMatch(natal, /D_NQ_NP_880569-MLB81415877543_122024-P\.webp/);
  assert.doesNotMatch(natal, /D_NQ_NP_651368-CBT80326967972_112024-P\.webp/);
  assert.doesNotMatch(natal, /D_NQ_NP_722995-MLB78651503651_082024-P\.webp/);
  assert.match(natal, /D_NQ_NP_635195-CBT115928472383_082026-P\.webp/);
  assert.match(natal, /D_NQ_NP_808955-MLA120667438231_112026-P\.webp/);
  assert.match(natal, /não aplicam filtros/);
  assert.match(natal, /país de envio e data estimada de entrega/);
  assert.match(natal, /buscas diretas não geram comissão/);
  assert.match(natal, /property="og:image" content="https:\/\/exemplo\.com\.br\/og-natal\.png"/);
  assert.match(natal, /name="twitter:card" content="summary_large_image"/);
  assert.match(sitemap, /https:\/\/exemplo\.com\.br\/natal-em-casa\//);
});

test('a campanha de Natal rejeita imagens que não venham do CDN de produtos do Mercado Livre', () => {
  const produtosNatal = JSON.parse(readFileSync(new URL('../conteudo/produtos-natal.json', import.meta.url), 'utf8'));
  produtosNatal[0].imagemUrl = 'https://example.com/not-a-product-photo.jpg';
  assert.throws(() => gerar('campanha-natal-imagem-invalida', { produtosNatal }), /imagemUrl de NT001 deve ser uma foto de anúncio do Mercado Livre/);
});

test('páginas publicadas recebem imagem Open Graph padrão quando não têm foto própria', () => {
  const { saida } = gerar('preview-social');
  const home = ler(saida, 'index.html');

  assert.match(home, /property="og:image" content="https:\/\/exemplo\.com\.br\/og-casa-resolvida\.png"/);
  assert.match(home, /property="og:image:width" content="1200"/);
  assert.match(home, /property="og:image:height" content="630"/);
  assert.match(home, /name="twitter:card" content="summary_large_image"/);
});

test('mensagem do filtro vazio orienta como voltar a ver as soluções', () => {
  const { saida } = gerar('mensagem-filtro-vazio');
  const categoria = ler(saida, 'categoria/organizacao/index.html');

  assert.match(
    categoria,
    /<p class="vazio" data-vazio hidden>Não há soluções disponíveis nesta loja\. Selecione “Todas” para ver todas as opções\.<\/p>/,
  );
});

test('produção publica só os produtos "Publicado", com a foto do anúncio e a ilustração como reserva', () => {
  const r = gerar('producao');
  assert.equal(r.visiveis.length, 2);
  assert.ok(existsSync(join(r.saida, 'produto/organizador-ajustavel-para-pia/index.html')));
  assert.ok(!existsSync(join(r.saida, 'produto/prateleira-adesiva-para-banheiro/index.html')));

  const comFoto = ler(r.saida, 'produto/organizador-ajustavel-para-pia/index.html');
  assert.match(comFoto, /<img src="https:\/\/http2\.mlstatic\.com\/D_NQ_NP_111-MLB222_012026-O\.webp" srcset="[^"]*2X_111[^"]* 2x" fetchpriority="high"/);
  assert.match(comFoto, /property="og:image" content="https:\/\/http2\.mlstatic\.com\/D_NQ_NP_2X_111/);
  assert.match(comFoto, /Foto do anúncio no Mercado Livre/);

  const semFoto = ler(r.saida, 'produto/escorredor-compacto/index.html');
  assert.doesNotMatch(semFoto, /data-foto/);
  assert.match(r.avisos.join(' '), /CR003: sem foto/);
});

test('botões de afiliado abrem em nova aba, usam rel sponsored, informam a posição e vêm com o aviso de comissão', () => {
  const { saida } = gerar('afiliados');
  const html = ler(saida, 'produto/organizador-ajustavel-para-pia/index.html');
  const botoes = [...html.matchAll(/<a class="btn btn--parceiro"[^>]*>/g)].map((m) => m[0]);
  assert.equal(botoes.length, 2);
  for (const botao of botoes) {
    assert.match(botao, /href="https:\/\/meli\.la\/AAA111"/);
    assert.match(botao, /target="_blank"/);
    assert.match(botao, /rel="sponsored nofollow noopener"/);
  }
  assert.deepEqual(botoes.map((b) => /data-posicao="(\w+)"/.exec(b)[1]).sort(), ['caixa', 'meio']);
  assert.match(html, /Link de afiliado: podemos receber uma comissão/);

  for (const [arquivo, conteudo] of todasAsPaginas(saida)) {
    if (conteudo.includes('href="https://meli.la/')) assert.match(conteudo, /comissão/, `${arquivo} tem link de afiliado sem aviso`);
  }
});

test('produção gera sitemap só com páginas publicadas, libera os buscadores e não vaza links de busca', () => {
  const { saida } = gerar('seo');
  const sitemap = ler(saida, 'sitemap.xml');
  assert.match(sitemap, /https:\/\/exemplo\.com\.br\/produto\/organizador-ajustavel-para-pia\//);
  assert.doesNotMatch(sitemap, /prateleira-adesiva/);
  assert.match(ler(saida, 'robots.txt'), /Allow: \/\n[\s\S]*Sitemap: https:\/\/exemplo\.com\.br\/sitemap\.xml/);

  const home = ler(saida, 'index.html');
  assert.doesNotMatch(home, /noindex/);
  assert.match(home, /<link rel="canonical" href="https:\/\/exemplo\.com\.br\/">/);
  assert.match(ler(saida, '404.html'), /noindex/);
  for (const [arquivo, conteudo] of todasAsPaginas(saida)) {
    if (!conteudo.includes('id="catalogo-natal"')) {
      assert.doesNotMatch(conteudo, /lista\.mercadolivre\.com\.br|shopee\.com\.br\/search/, `${arquivo} expõe link de busca`);
    }
  }
});

test('prévia mostra rascunhos e o painel do editor, bloqueia indexação e não gera sitemap', () => {
  const { saida } = gerar('previa', { modo: 'preview' });
  const rascunho = ler(saida, 'produto/prateleira-adesiva-para-banheiro/index.html');
  assert.match(rascunho, /Rascunho/);
  assert.match(rascunho, /name="robots" content="noindex, nofollow"/);
  assert.match(rascunho, /lista\.mercadolivre\.com\.br/);
  assert.match(ler(saida, 'robots.txt'), /Disallow: \//);
  assert.ok(!existsSync(join(saida, 'sitemap.xml')));
});

test('produção não gera o site quando um produto publicado tem link inválido', () => {
  const ruins = [linha({ linkMercadolivre: 'https://lista.mercadolivre.com.br/organizador' })];
  assert.throws(
    () => gerar('com-erro', { linhas: ruins }),
    (e) => e instanceof ErroDeBuild && e.detalhes.some((d) => /busca/.test(d)),
  );
  assert.ok(!existsSync(join(pasta, 'com-erro')));
});

test('dados estruturados (JSON-LD) são JSON válido: breadcrumb em todas as páginas, organização na home e lista nas categorias', () => {
  const { saida } = gerar('json-ld');
  const blocos = (html) => [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => JSON.parse(m[1]));
  const tipos = (html) => blocos(html).map((b) => b['@type']);

  assert.deepEqual(tipos(ler(saida, 'index.html')), ['WebSite', 'Organization']);
  assert.deepEqual(tipos(ler(saida, 'produto/organizador-ajustavel-para-pia/index.html')), ['BreadcrumbList']);

  const categoria = blocos(ler(saida, 'categoria/organizacao/index.html'));
  assert.deepEqual(categoria.map((b) => b['@type']), ['BreadcrumbList', 'CollectionPage']);
  assert.deepEqual(
    categoria[1].mainEntity.itemListElement.map((i) => i.url),
    ['https://exemplo.com.br/produto/organizador-ajustavel-para-pia/'],
  );
  const migalhas = categoria[0].itemListElement;
  assert.equal(migalhas.at(-1).item, 'https://exemplo.com.br/categoria/organizacao/');

  const semUrl = gerar('json-ld-sem-url', { config: { ...config, url: '' } });
  assert.deepEqual(tipos(ler(semUrl.saida, 'index.html')), ['WebSite']);
  assert.deepEqual(tipos(ler(semUrl.saida, 'categoria/organizacao/index.html')), ['BreadcrumbList']);
});

test('não apaga uma pasta de saída que não foi criada pelo projeto', () => {
  const alheia = join(pasta, 'importante');
  mkdirSync(alheia);
  writeFileSync(join(alheia, 'arquivo.txt'), 'não apague');
  assert.throws(() => gerar('importante'), /não foi criada por este projeto/);
  assert.equal(readFileSync(join(alheia, 'arquivo.txt'), 'utf8'), 'não apague');
});

test('escapa HTML vindo da planilha e do conteúdo editorial', () => {
  const r = gerar('escape', {
    linhas: [linha({ nome: 'Pia <script>alert(1)</script>' })],
    editorial: { CR001: textoEditorial({ problema: '<img src=x onerror=alert(1)>' }) },
    anuncios: {},
  });
  const html = ler(r.saida, 'produto/pia-script-alert-1-script/index.html');
  assert.doesNotMatch(html, /<script>alert/);
  assert.doesNotMatch(html, /<img src=x/);
  assert.match(html, /&lt;img src=x onerror=alert\(1\)&gt;/);
});
