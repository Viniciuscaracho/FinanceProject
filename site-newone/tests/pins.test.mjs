import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { montarProdutos } from '../src/catalogo.mjs';
import { descricaoDoPin, gerarKit, linkDoPin, montarPins, palavrasChave, promptDaImagem, textoAlternativo, tituloDoPin } from '../src/pins.mjs';
import { anuncio, config as configBase, linha, textoEditorial } from './helpers/fixtures.mjs';

const pasta = mkdtempSync(join(tmpdir(), 'pins-'));
after(() => rmSync(pasta, { recursive: true, force: true }));

const config = { ...configBase, categorias: configBase.categorias.map((c) => (c.slug === 'organizacao' ? { ...c, quadro: 'Organização da casa' } : c)) };
const linhas = [
  linha({ id: 'CR001', nome: 'Pia', linkMercadolivre: 'https://meli.la/AAA111' }),
  linha({ id: 'CR002', linha: 3, nome: 'Gaveta', linkMercadolivre: 'https://meli.la/BBB222' }),
  linha({ id: 'CR003', linha: 4, nome: 'Panela', categoria: 'Cozinha', linkMercadolivre: 'https://meli.la/CCC333' }),
  linha({ id: 'CR004', linha: 5, nome: 'Cesto', prioridade: 'Média', linkMercadolivre: 'https://meli.la/DDD444' }),
  linha({ id: 'CR005', linha: 6, nome: 'Rascunho', status: 'A pesquisar', linkMercadolivre: '' }),
];
const editorial = Object.fromEntries(['CR001', 'CR002', 'CR003', 'CR004', 'CR005'].map((id) => [id, textoEditorial({ pergunta: id === 'CR001' ? 'Pouco espaço embaixo da pia?' : '' })]));
const anuncios = { CR001: { mercadolivre: anuncio('https://meli.la/AAA111') } };
const produtos = () => montarProdutos(linhas, { config, editorial, anuncios, hoje: '2026-11-26' }).produtos;
const publicados = () => produtos().filter((p) => p.publicado);

test('título e descrição respeitam os limites do Pinterest e a descrição termina com o aviso de afiliado', () => {
  const [p] = publicados();
  const longo = { ...p, titulo: 'Título muito longo '.repeat(10), solucao: 'Uma solução bem detalhada que explica muita coisa. '.repeat(20) };
  assert.ok(tituloDoPin(longo).length <= 100);
  assert.ok(tituloDoPin(longo).endsWith('…'));
  const descricao = descricaoDoPin(longo);
  assert.ok(descricao.length <= 500);
  assert.ok(descricao.endsWith('Alguns links do nosso site são de afiliado.'));
  assert.match(descricaoDoPin(p), /^Pouco espaço embaixo da pia\? A solução\./);
});

test('o link do Pin leva à página do produto no site com UTM do Pinterest e respeita o basePath', () => {
  const [p] = publicados();
  const link = new URL(linkDoPin(p, 'https://exemplo.com.br/casa'));
  assert.equal(link.pathname, '/casa/produto/pia/');
  assert.deepEqual(Object.fromEntries(link.searchParams), { utm_source: 'pinterest', utm_medium: 'social', utm_campaign: 'organizacao', utm_content: 'CR001' });
});

test('os Pins alternam categorias, começam pelos de prioridade alta e usam a foto do anúncio como referência', () => {
  const pins = montarPins(publicados(), { base: 'https://exemplo.com.br' });
  assert.deepEqual(pins.map((p) => p.id), ['CR001', 'CR003', 'CR002', 'CR004']);
  assert.equal(pins[0].quadro, 'Organização da casa');
  assert.equal(pins[1].quadro, 'Cozinha');
  assert.match(pins[0].fotoReferencia, /^https:\/\/http2\.mlstatic\.com\/D_NQ_NP_2X_/);
  assert.equal(pins[1].fotoReferencia, null);
  assert.equal(pins[3].prioridade, 'Média');
});

test('palavras-chave não repetem, ficam em minúsculas e não passam de seis', () => {
  const [p] = publicados();
  const chaves = palavrasChave({ ...p, termoBusca: 'Pia', nome: 'pia', pergunta: 'Pia?' });
  assert.deepEqual(chaves, ['pia', 'organização da casa']);
  assert.ok(palavrasChave(p).length <= 6);
});

test('o prompt da imagem pede foto vertical fiel ao produto, sem texto nem marcas', () => {
  const [p] = publicados();
  const prompt = promptDaImagem(p);
  assert.match(prompt, /vertical \(proporção 2:3/);
  assert.match(prompt, /\(Pia\): aproveita espaço embaixo da pia\./);
  assert.match(prompt, /idêntico ao da referência/);
  assert.match(prompt, /Sem texto, sem logotipos, sem marcas visíveis/);
  assert.equal(textoAlternativo(p), 'Pia: aproveita espaço embaixo da pia.');
});

test('gera o kit só com produtos publicados e avisa quando o endereço do site não está definido', () => {
  const semUrl = gerarKit({ config: { ...config, url: '' }, linhas, editorial, anuncios, saida: join(pasta, 'sem-url.md') });
  assert.equal(semUrl.total, 4);
  assert.equal(semUrl.urlDeExemplo, true);
  const texto = readFileSync(semUrl.arquivo, 'utf8');
  assert.match(texto, /Kit de Pins — Casa Resolvida/);
  assert.match(texto, /usam `https:\/\/SEU-DOMINIO\.com\.br`/);
  assert.doesNotMatch(texto, /Rascunho/);
  assert.match(texto, /Título \(\d+\/100\)/);
  assert.match(texto, /Descrição \(\d+\/500\)/);

  const comUrl = gerarKit({ config, linhas, editorial, anuncios, url: 'https://casa.exemplo.com.br/', saida: join(pasta, 'com-url.md') });
  assert.equal(comUrl.urlDeExemplo, false);
  const final = readFileSync(comUrl.arquivo, 'utf8');
  assert.match(final, /https:\/\/casa\.exemplo\.com\.br\/produto\/pia\/\?utm_source=pinterest/);
  assert.doesNotMatch(final, /SEU-DOMINIO/);
});

test('recusa endereço sem https e catálogo sem produtos publicados', () => {
  assert.throws(() => gerarKit({ config, linhas, editorial, anuncios, url: 'http://exemplo.com.br', saida: join(pasta, 'x.md') }), /https:\/\//);
  assert.throws(() => gerarKit({ config, linhas, editorial, anuncios, url: 'https://exemplo.com.br/loja', saida: join(pasta, 'x.md') }), /https:\/\//);
  const rascunhos = linhas.map((l) => ({ ...l, status: 'A pesquisar' }));
  assert.throws(() => gerarKit({ config, linhas: rascunhos, editorial, anuncios, saida: join(pasta, 'y.md') }), /Nenhum produto está como "Publicado"/);
});
