import test from 'node:test';
import assert from 'node:assert/strict';
import { escolherDestaques, montarProdutos, relacionados } from '../src/catalogo.mjs';
import { anuncio, config, linha, textoEditorial } from './helpers/fixtures.mjs';

const montar = (linhas, extras = {}) =>
  montarProdutos(linhas, { config, editorial: { CR001: textoEditorial() }, hoje: '2026-11-26', ...extras });

test('produto publicado com link válido e conteúdo completo não tem erros', () => {
  const { produtos, erros } = montar([linha()]);
  assert.deepEqual(erros, []);
  assert.equal(produtos[0].publicado, true);
  assert.equal(produtos[0].slug, 'organizador-ajustavel-para-pia');
  assert.deepEqual(produtos[0].links.map((l) => l.parceiro), ['mercadolivre']);
  assert.deepEqual(produtos[0].linksPendentes, ['shopee']);
});

test('publicado sem link de afiliado é erro; rascunho sem link não é', () => {
  const semLink = { linkMercadolivre: '' };
  assert.match(montar([linha(semLink)]).erros.join(' '), /não tem link de afiliado/);
  assert.deepEqual(montar([linha({ ...semLink, status: 'A pesquisar' })]).erros, []);
});

test('link inválido bloqueia produto publicado, mas em rascunho vira só aviso', () => {
  const busca = { linkMercadolivre: 'https://lista.mercadolivre.com.br/organizador' };
  const publicado = montar([linha(busca)]);
  assert.match(publicado.erros.join(' '), /link Mercado Livre: .*busca/);
  const rascunho = montar([linha({ ...busca, status: 'A pesquisar' })]);
  assert.deepEqual(rascunho.erros, []);
  assert.match(rascunho.avisos.join(' '), /link Mercado Livre/);
});

test('publicado sem conteúdo editorial é erro e diz o que falta', () => {
  const r = montar([linha()], { editorial: { CR001: textoEditorial({ problema: '', observar: [] }) } });
  assert.match(r.erros.join(' '), /faltam o problema, o que observar antes de comprar/);
});

test('categoria inexistente e ID repetido são erros', () => {
  assert.match(montar([linha({ categoria: 'Jardim' })]).erros.join(' '), /categoria "Jardim"/);
  assert.match(montar([linha(), linha({ linha: 3 })]).erros.join(' '), /ID repetido/);
});

test('dois produtos com o mesmo endereço (slug) são erro', () => {
  const editorial = { CR001: textoEditorial(), CR002: textoEditorial() };
  const r = montar([linha(), linha({ id: 'CR002', linha: 3, linkMercadolivre: 'https://meli.la/BBB222' })], { editorial });
  assert.match(r.erros.join(' '), /já é usado por CR001/);
});

test('a foto do anúncio só vale enquanto o link da planilha é o mesmo da leitura', () => {
  const certo = montar([linha()], { anuncios: { CR001: { mercadolivre: anuncio('https://meli.la/AAA111') } } });
  assert.equal(certo.produtos[0].foto.src, 'https://http2.mlstatic.com/D_NQ_NP_111-MLB222_012026-O.webp');
  assert.equal(certo.produtos[0].foto.origem, 'Mercado Livre');
  assert.equal(certo.produtos[0].anuncio.titulo, 'Título do anúncio no Mercado Livre');

  const trocado = montar([linha()], { anuncios: { CR001: { mercadolivre: anuncio('https://meli.la/OUTRO99') } } });
  assert.equal(trocado.produtos[0].foto, null);
  assert.match(trocado.avisos.join(' '), /mudou desde a última leitura/);
});

test('avisa quando o anúncio lido parece ser outro produto, mas só em produto publicado', () => {
  const lido = { CR001: { mercadolivre: anuncio('https://meli.la/AAA111', { titulo: 'Escorredor De Macarrão Multiuso Branco' }) } };
  assert.match(montar([linha()], { anuncios: lido }).avisos.join(' '), /parece ser outro produto/);
  assert.doesNotMatch(montar([linha({ status: 'A pesquisar' })], { anuncios: lido }).avisos.join(' '), /parece ser outro produto/);
  const certo = { CR001: { mercadolivre: anuncio('https://meli.la/AAA111', { titulo: 'Organizador Ajustável Para Debaixo Pia' }) } };
  assert.doesNotMatch(montar([linha()], { anuncios: certo }).avisos.join(' '), /parece ser outro produto/);
});

test('preço só é exibido com data de conferência recente', () => {
  const comData = montar([linha({ preco: '38,90 em 25/11/2026' })]);
  assert.equal(comData.produtos[0].preco.valor, 38.9);
  const semData = montar([linha({ preco: 38.9 })]);
  assert.equal(semData.produtos[0].preco, null);
  assert.match(semData.avisos.join(' '), /não será exibido.*sem data/);
});

test('destaques alternam categorias e relacionados ficam na mesma categoria', () => {
  const editorial = Object.fromEntries(['CR001', 'CR002', 'CR003', 'CR004'].map((id) => [id, textoEditorial()]));
  const nomes = { CR001: 'Pia', CR002: 'Gaveta', CR003: 'Panela', CR004: 'Cesto' };
  const categorias = { CR001: 'Organização', CR002: 'Organização', CR003: 'Cozinha', CR004: 'Organização' };
  const { produtos } = montar(
    Object.keys(nomes).map((id, i) => linha({ id, linha: i + 2, nome: nomes[id], categoria: categorias[id], linkMercadolivre: `https://meli.la/${id}` })),
    { editorial },
  );
  const destaques = escolherDestaques(produtos, 3).map((p) => p.id);
  assert.deepEqual(destaques, ['CR001', 'CR003', 'CR002']);
  const rel = relacionados(produtos[0], produtos, 5).map((p) => p.id);
  assert.deepEqual(rel.sort(), ['CR002', 'CR004']);
});
