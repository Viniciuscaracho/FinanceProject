import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { atualizarAnuncios, escolherFonte, extrairAnuncio, lerAnuncios, limparTitulo, variantesDaImagem } from '../src/anuncios.mjs';
import { afinidade } from '../src/catalogo.mjs';
import { config, linha } from './helpers/fixtures.mjs';
import { leitorFalso } from './helpers/projeto.mjs';

const pagina = (metas) =>
  `<html><head><title>Casa Resolvida | Perfil Social</title>${metas.map(([chave, valor, atributo = 'property']) => `<meta ${atributo}="${chave}" content="${valor}"/>`).join('')}</head></html>`;
const FOTO = 'https://http2.mlstatic.com/D_NQ_NP_663860-MLB102426594340_122025-P.webp';

test('extrai título e foto da página do link, tirando o preço do título', () => {
  const html = pagina([
    ['og:title', 'Organizador Ajustável Para Debaixo Pia - R$ 68,79'],
    ['og:image', FOTO],
  ]);
  assert.deepEqual(extrairAnuncio(html), { titulo: 'Organizador Ajustável Para Debaixo Pia', imagem: FOTO });
});

test('prefere o título limpo do twitter e decodifica entidades HTML', () => {
  const html = pagina([
    ['og:title', 'Kit &quot;Tom &amp; Jerry&quot; - R$ 1.299,00'],
    ['twitter:title', 'Kit &quot;Tom &amp; Jerry&quot;', 'name'],
    ['og:image', FOTO],
  ]);
  assert.equal(extrairAnuncio(html).titulo, 'Kit "Tom & Jerry"');
});

test('não aceita página sem título ou com imagem genérica do site no lugar da foto do produto', () => {
  assert.match(extrairAnuncio(pagina([['og:image', FOTO]])).erro, /título/);
  const generica = pagina([
    ['og:title', 'Mercado Livre'],
    ['og:image', 'https://http2.mlstatic.com/frontend-assets/ui-navigation/logo.png'],
  ]);
  assert.match(extrairAnuncio(generica).erro, /foto do produto/);
});

test('limpa sufixos de preço e de site do título', () => {
  assert.equal(limparTitulo('Escorredor - R$ 19,80'), 'Escorredor');
  assert.equal(limparTitulo('Escorredor | Mercado Livre'), 'Escorredor');
  assert.equal(limparTitulo('Kit 2 - 3 peças'), 'Kit 2 - 3 peças');
});

test('deriva os tamanhos médio (~500 px) e grande (~1000 px) da foto', () => {
  assert.deepEqual(variantesDaImagem(FOTO), {
    media: 'https://http2.mlstatic.com/D_NQ_NP_663860-MLB102426594340_122025-O.webp',
    grande: 'https://http2.mlstatic.com/D_NQ_NP_2X_663860-MLB102426594340_122025-O.webp',
  });
  const jaGrande = 'https://http2.mlstatic.com/D_Q_NP_2X_111-MLB222_012026-F.jpg';
  assert.equal(variantesDaImagem(jaGrande).media, 'https://http2.mlstatic.com/D_Q_NP_111-MLB222_012026-O.jpg');
  assert.deepEqual(variantesDaImagem('https://exemplo.com/foto.jpg'), { media: 'https://exemplo.com/foto.jpg', grande: null });
});

test('aponta anúncios que parecem ser outro produto', () => {
  const esperado = 'Escorredor retrátil de silicone escorredor retrátil silicone pia';
  assert.ok(afinidade(esperado, 'Escorredor De Macarrão Multiuso Branco') < 0.34);
  assert.ok(afinidade(esperado, 'Escorredor Retrátil Dobrável Silicone Para Pia') >= 0.34);
  assert.ok(afinidade('Organizador ajustável para pia', 'Organizador Ajustável Para Debaixo Pia Prateleira') >= 0.34);
});

test('lê o cache de anúncios: ausente vira vazio e arquivo corrompido dá instrução clara', () => {
  const pasta = mkdtempSync(join(tmpdir(), 'anuncios-'));
  try {
    const arquivo = join(pasta, 'anuncios.json');
    assert.deepEqual(lerAnuncios(arquivo), {});
    writeFileSync(arquivo, JSON.stringify({ versao: 1, anuncios: { CR001: { mercadolivre: { link: 'x' } } } }));
    assert.equal(lerAnuncios(arquivo).CR001.mercadolivre.link, 'x');
    writeFileSync(arquivo, '{ quebrado');
    assert.throws(() => lerAnuncios(arquivo), /npm run anuncios/);
  } finally {
    rmSync(pasta, { recursive: true, force: true });
  }
});

test('escolhe de onde ler a foto: link do Mercado Livre, link da foto, ou pede um link da foto quando só há Shopee', () => {
  const ml = escolherFonte(linha(), config);
  assert.deepEqual([ml.parceiro, ml.link, ml.fonte, ml.imagemDireta], ['mercadolivre', 'https://meli.la/AAA111', '', false]);

  const imagem = 'https://http2.mlstatic.com/D_NQ_NP_9-O.webp';
  const direta = escolherFonte(linha({ linkFoto: imagem }), config);
  assert.deepEqual([direta.fonte, direta.imagemDireta], [imagem, true]);

  const soShopee = linha({ linkMercadolivre: '', linkShopee: 'https://s.shopee.com.br/AbCdEf' });
  assert.match(escolherFonte(soShopee, config).erro, /só pode ser lida do Mercado Livre/);
  const comFoto = escolherFonte({ ...soShopee, linkFoto: 'https://meli.la/FOTO01' }, config);
  assert.deepEqual([comFoto.parceiro, comFoto.fonte], ['shopee', 'https://meli.la/FOTO01']);

  assert.deepEqual(escolherFonte(linha({ linkMercadolivre: '' }), config), { vazio: true });
  assert.match(escolherFonte(linha({ linkMercadolivre: 'https://exemplo.com/x' }), config).erro, /link Mercado Livre inválido/);
  assert.match(escolherFonte(linha({ linkFoto: 'https://exemplo.com/foto.jpg' }), config).erro, /link da foto inválido/);
});

// Roda atualizarAnuncios numa pasta temporária, com o leitor de anúncios trocado por um falso (sem rede).
async function comPasta(corpo) {
  const raiz = mkdtempSync(join(tmpdir(), 'leitura-'));
  try {
    await corpo(raiz, (extras = {}) => atualizarAnuncios({ raiz, config, linhas: [linha()], pausaMs: 0, ...extras }), () => lerAnuncios(join(raiz, 'dados', 'anuncios.json')));
  } finally {
    rmSync(raiz, { recursive: true, force: true });
  }
}

test('lê a foto uma vez e guarda; lê de novo só quando o link ou a fonte da foto mudam, ou quando pedem', () =>
  comPasta(async (_raiz, rodar, cache) => {
    const leitor = leitorFalso();

    let r = await rodar({ leitor });
    assert.equal(r.resultados[0].situacao, 'ok');
    assert.equal(leitor.chamadas[0].parceiro, 'mercadolivre');
    assert.equal(cache().CR001.mercadolivre.link, 'https://meli.la/AAA111');
    assert.match(cache().CR001.mercadolivre.imagem, /mlstatic/);

    r = await rodar({ leitor });
    assert.equal(r.resultados[0].situacao, 'cache');
    assert.equal(leitor.chamadas.length, 1);

    await rodar({ leitor, forcar: true });
    assert.equal(leitor.chamadas.length, 2);

    const imagem = 'https://http2.mlstatic.com/D_NQ_NP_9-O.webp';
    await rodar({ leitor, linhas: [linha({ linkFoto: imagem })] });
    assert.equal(leitor.chamadas.length, 3);
    assert.equal(leitor.chamadas[2].imagemDireta, true);
    assert.equal(cache().CR001.mercadolivre.fonte, imagem);

    await rodar({ leitor, linhas: [linha({ linkMercadolivre: 'https://meli.la/OUTRO22' })] });
    assert.equal(leitor.chamadas.length, 4);
    assert.equal(cache().CR001.mercadolivre.link, 'https://meli.la/OUTRO22');
    assert.equal(cache().CR001.mercadolivre.fonte, undefined);
  }));

test('aponta o anúncio cujo título não parece ser do produto, sem deixar de guardar a foto', () =>
  comPasta(async (_raiz, rodar, cache) => {
    const r = await rodar({ leitor: leitorFalso({ titulo: 'Escorredor De Macarrão Multiuso Branco' }) });
    assert.equal(r.resultados[0].situacao, 'confira');
    assert.ok(cache().CR001.mercadolivre.imagem);
  }));

test('falha ao ler: mantém a foto anterior se o link é o mesmo e descarta se o link mudou', () =>
  comPasta(async (_raiz, rodar, cache) => {
    await rodar({ leitor: leitorFalso() });
    const falha = leitorFalso({ erro: 'falha de rede' });

    let r = await rodar({ leitor: falha, forcar: true });
    assert.deepEqual([r.resultados[0].situacao, r.resultados[0].detalhe], ['erro', 'falha de rede']);
    assert.ok(cache().CR001, 'a leitura anterior continua valendo');

    r = await rodar({ leitor: falha, linhas: [linha({ linkMercadolivre: 'https://meli.la/OUTRO22' })] });
    assert.equal(r.resultados[0].situacao, 'erro');
    assert.equal(cache().CR001, undefined, 'a foto do link antigo não pode ficar no produto');
  }));

test('só lê o produto pedido, não lê produto sem link e tira do cache o que saiu da planilha', () =>
  comPasta(async (raiz, rodar, cache) => {
    mkdirSync(join(raiz, 'dados'));
    writeFileSync(join(raiz, 'dados', 'anuncios.json'), JSON.stringify({ versao: 1, anuncios: { CR099: { mercadolivre: { link: 'https://meli.la/X', imagem: 'https://http2.mlstatic.com/x-O.webp' } } } }));
    const leitor = leitorFalso();
    const linhas = [linha(), linha({ id: 'CR002', nome: 'Escorredor compacto', linkMercadolivre: 'https://meli.la/BBB222' }), linha({ id: 'CR003', linkMercadolivre: '' })];

    const r = await rodar({ leitor, linhas, somenteId: 'CR002' });
    assert.deepEqual(r.resultados.map((x) => x.id), ['CR002']);
    assert.deepEqual(leitor.chamadas.map((c) => c.link), ['https://meli.la/BBB222']);
    assert.deepEqual(Object.keys(cache()), ['CR002']);

    await rodar({ leitor, linhas });
    assert.deepEqual(Object.keys(cache()).sort(), ['CR001', 'CR002']);
  }));
