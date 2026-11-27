import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { lerAnuncios } from '../src/anuncios.mjs';
import { lerLinks } from '../src/links.mjs';
import { atualizarFotos, listarProdutos, salvarCampo } from '../src/painel.mjs';
import { config, textoEditorial } from './helpers/fixtures.mjs';
import { criarProjeto, leitorFalso } from './helpers/projeto.mjs';

const pastas = [];
after(() => pastas.forEach((p) => rmSync(p, { recursive: true, force: true })));
const novoProjeto = (opcoes) => {
  const raiz = criarProjeto(opcoes);
  pastas.push(raiz);
  return raiz;
};
const salvar = (raiz, pedido, leitor = leitorFalso({ titulo: 'Escorredor Compacto Para Pia' })) => salvarCampo(pedido, { raiz, config, leitor, pausaMs: 0 });
const arquivoLinks = (raiz) => join(raiz, 'dados', 'links.json');
const cacheDeFotos = (raiz) => lerAnuncios(join(raiz, 'dados', 'anuncios.json'));
const impressao = (arquivo) => createHash('sha256').update(readFileSync(arquivo)).digest('hex');

test('lista os produtos da planilha com o estado de cada link e da foto, e um resumo', () => {
  const { produtos, resumo } = listarProdutos({ raiz: novoProjeto(), config });
  assert.deepEqual(
    produtos.map((p) => [p.id, p.publicado, p.pronto, p.mercadolivre.estado, p.shopee.estado, p.foto.estado]),
    [
      ['CR001', true, true, 'ok', 'vazio', 'falta'],
      ['CR002', false, false, 'vazio', 'vazio', 'vazio'],
      ['CR003', false, true, 'vazio', 'ok', 'falta'],
    ],
  );
  assert.deepEqual(resumo, { total: 3, publicados: 1, rascunhos: 2, semFoto: 1, comAtencao: 0 });
});

test('salva o link colado (até em Markdown), lê a foto e não mexe na planilha', async () => {
  const raiz = novoProjeto();
  const planilha = join(raiz, 'dados', 'catalogo.xlsx');
  const antes = impressao(planilha);

  const r = await salvar(raiz, { id: 'CR002', campo: 'mercadolivre', valor: ' [https://meli.la/BBB222](https://meli.la/BBB222) ' });

  assert.equal(r.ok, true);
  assert.equal(r.produto.mercadolivre.valor, 'https://meli.la/BBB222');
  assert.deepEqual([r.produto.foto.estado, r.leitura.situacao], ['ok', 'ok']);
  assert.match(r.produto.foto.url, /^https:\/\/http2\.mlstatic\.com\//);
  assert.equal(r.produto.foto.titulo, 'Escorredor Compacto Para Pia');
  assert.deepEqual(lerLinks(arquivoLinks(raiz)), { CR002: { mercadolivre: 'https://meli.la/BBB222' } });
  assert.equal(cacheDeFotos(raiz).CR002.mercadolivre.link, 'https://meli.la/BBB222');
  assert.equal(impressao(planilha), antes);
});

test('recusa link inválido ou do parceiro errado, sem gravar nada e sem tentar ler a foto', async () => {
  const raiz = novoProjeto();
  const leitor = leitorFalso();
  for (const valor of ['https://exemplo.com/produto', 'https://s.shopee.com.br/AbCdEf', 'https://lista.mercadolivre.com.br/organizador-ajustavel', 'qualquer texto']) {
    const r = await salvar(raiz, { id: 'CR002', campo: 'mercadolivre', valor }, leitor);
    assert.deepEqual([r.ok, r.status], [false, 422], valor);
    assert.match(r.erro, /Mercado Livre/, valor);
  }
  assert.equal(existsSync(arquivoLinks(raiz)), false);
  assert.equal(leitor.chamadas.length, 0);
});

test('link sem código de rastreio é salvo, mas devolve o aviso para aparecer na tela', async () => {
  const r = await salvar(novoProjeto(), { id: 'CR002', campo: 'mercadolivre', valor: 'https://www.mercadolivre.com.br/organizador/p/MLB123' });
  assert.equal(r.ok, true);
  assert.match(r.avisos[0], /rastreamento/);
});

test('rascunho com foto de outro produto também aparece como "pede atenção" (o build só avisa dos publicados)', async () => {
  const raiz = novoProjeto();
  const link = { id: 'CR002', campo: 'mercadolivre', valor: 'https://meli.la/BBB222' };

  const trocado = await salvar(raiz, link, leitorFalso({ titulo: 'Organizador Ajustável Para Debaixo Pia' }));
  assert.equal(trocado.produto.publicado, false);
  assert.match(trocado.produto.avisos.join(' '), /parece ser outro produto/);
  assert.equal(trocado.resumo.comAtencao, 1);
  assert.match(listarProdutos({ raiz, config }).produtos[1].avisos.join(' '), /parece ser outro produto/);

  const certo = await salvar(raiz, { ...link, valor: 'https://meli.la/BBB333' }, leitorFalso({ titulo: 'Escorredor Compacto Para Pia' }));
  assert.deepEqual([certo.produto.avisos, certo.resumo.comAtencao], [[], 0]);
});

test('publicar exige link válido e texto da página; despublicar volta o produto para rascunho', async () => {
  const raiz = novoProjeto({ editorial: { CR001: textoEditorial(), CR002: textoEditorial() } });

  let r = await salvar(raiz, { id: 'CR002', campo: 'status', valor: 'Publicado' });
  assert.deepEqual([r.ok, r.status], [false, 422]);
  assert.match(r.erro, /link de afiliado/);

  r = await salvar(raiz, { id: 'CR003', campo: 'status', valor: 'Publicado' });
  assert.deepEqual([r.ok, r.status], [false, 422]);
  assert.match(r.erro, /conteudo\/produtos\.json/);
  assert.equal(existsSync(arquivoLinks(raiz)), false, 'o bloqueio não grava nada');

  await salvar(raiz, { id: 'CR002', campo: 'mercadolivre', valor: 'https://meli.la/BBB222' });
  r = await salvar(raiz, { id: 'CR002', campo: 'status', valor: 'Publicado' });
  assert.equal(r.ok, true);
  assert.deepEqual([r.produto.publicado, r.resumo.publicados], [true, 2]);

  r = await salvar(raiz, { id: 'CR002', campo: 'status', valor: 'A pesquisar' });
  assert.deepEqual([r.produto.publicado, r.resumo.publicados], [false, 1]);
  assert.equal(lerLinks(arquivoLinks(raiz)).CR002.status, 'A pesquisar');

  r = await salvar(raiz, { id: 'CR002', campo: 'status', valor: 'qualquer coisa' });
  assert.deepEqual([r.ok, r.status], [false, 422]);
});

test('apagar o link tira o da planilha e a foto guardada, e o produto publicado passa a pedir atenção', async () => {
  const raiz = novoProjeto();
  const leitor = leitorFalso();
  await atualizarFotos({}, { raiz, config, leitor, pausaMs: 0 });
  assert.ok(cacheDeFotos(raiz).CR001);

  const r = await salvar(raiz, { id: 'CR001', campo: 'mercadolivre', valor: '' }, leitor);
  assert.equal(r.ok, true);
  assert.deepEqual([r.produto.mercadolivre.estado, r.produto.foto.estado], ['vazio', 'vazio']);
  assert.equal(cacheDeFotos(raiz).CR001, undefined);
  assert.ok(r.produto.problemas.length, 'publicado sem link é um problema');
  assert.equal(r.resumo.comAtencao, 1);
});

test('se a foto não puder ser lida, o link continua salvo e a resposta explica o motivo', async () => {
  const raiz = novoProjeto();
  const r = await salvar(raiz, { id: 'CR001', campo: 'mercadolivre', valor: 'https://meli.la/NOVO01' }, leitorFalso({ erro: 'falha de rede' }));
  assert.equal(r.ok, true);
  assert.deepEqual([r.leitura.situacao, r.leitura.detalhe], ['erro', 'falha de rede']);
  assert.deepEqual([r.produto.mercadolivre.valor, r.produto.foto.estado], ['https://meli.la/NOVO01', 'falta']);
  assert.equal(lerLinks(arquivoLinks(raiz)).CR001.mercadolivre, 'https://meli.la/NOVO01');
});

test('link da foto: aceita a imagem direta do Mercado Livre, recusa outros sites e destrava produto só com Shopee', async () => {
  const raiz = novoProjeto();
  const leitor = leitorFalso({ titulo: null });
  const imagem = 'https://http2.mlstatic.com/D_NQ_NP_777-MLB1_012026-O.webp';

  let r = await salvar(raiz, { id: 'CR001', campo: 'foto', valor: imagem }, leitor);
  assert.equal(r.ok, true);
  assert.deepEqual([leitor.chamadas[0].imagemDireta, r.produto.foto.fonte, r.produto.foto.estado], [true, imagem, 'ok']);

  r = await salvar(raiz, { id: 'CR001', campo: 'foto', valor: 'https://exemplo.com/foto.jpg' }, leitor);
  assert.deepEqual([r.ok, r.status], [false, 422]);
  assert.match(r.erro, /Link da foto/);

  // CR003 só tem link da Shopee: sem o link da foto não há de onde ler; com ele a foto aparece.
  r = await salvar(raiz, { id: 'CR003', campo: 'shopee', valor: 'https://s.shopee.com.br/AbCdEf' }, leitor);
  assert.equal(r.ok, true);
  assert.match(r.leitura.detalhe, /Mercado Livre/);
  assert.equal(r.produto.foto.estado, 'falta');

  r = await salvar(raiz, { id: 'CR003', campo: 'foto', valor: 'https://meli.la/FOTO01' }, leitorFalso({ titulo: 'Prateleira Adesiva Para Banheiro' }));
  assert.deepEqual([r.produto.foto.estado, r.leitura.situacao], ['ok', 'ok']);
});

test('recusa produto que não existe, campo desconhecido e dados que não são texto', async () => {
  const raiz = novoProjeto();
  assert.deepEqual(await salvar(raiz, { id: 'CR999', campo: 'mercadolivre', valor: 'https://meli.la/A' }), { ok: false, status: 404, erro: 'Produto não encontrado.' });
  assert.deepEqual(await salvar(raiz, { id: 'CR001', campo: 'preco', valor: '10' }), { ok: false, status: 400, erro: 'Campo inválido.' });
  assert.equal((await salvar(raiz, { id: 'CR002', campo: 'mercadolivre', valor: { a: 1 } })).status, 422);
  assert.equal((await salvar(raiz, undefined)).status, 404);
  assert.equal(existsSync(arquivoLinks(raiz)), false);
});

test('atualizar fotos lê só o que falta, não repete o que já foi lido e relê o produto pedido quando forçado', async () => {
  const raiz = novoProjeto();
  const leitor = leitorFalso();
  const rodar = (pedido) => atualizarFotos(pedido, { raiz, config, leitor, pausaMs: 0 });

  let r = await rodar({});
  assert.deepEqual([r.leituras.lidos, r.leituras.emCache], [1, 0]);
  assert.deepEqual(r.leituras.erros.map((e) => e.id), ['CR003'], 'produto só com Shopee e sem link da foto é avisado, não ignorado');
  assert.match(r.leituras.erros[0].detalhe, /Mercado Livre/);
  assert.deepEqual([r.produtos[0].foto.estado, r.resumo.semFoto], ['ok', 0]);

  r = await rodar({});
  assert.deepEqual([r.leituras.lidos, r.leituras.emCache], [0, 1]);
  assert.equal(leitor.chamadas.length, 1);

  r = await rodar({ id: 'CR001', forcar: true });
  assert.equal(r.leituras.lidos, 1);
  assert.equal(leitor.chamadas.length, 2);

  const quebrado = leitorFalso({ erro: 'o link respondeu HTTP 404' });
  r = await atualizarFotos({ forcar: true }, { raiz, config, leitor: quebrado, pausaMs: 0 });
  assert.deepEqual(r.leituras.erros.find((e) => e.id === 'CR001'), { id: 'CR001', detalhe: 'o link respondeu HTTP 404' });
});
