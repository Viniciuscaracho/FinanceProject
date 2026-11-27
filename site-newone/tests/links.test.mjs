import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { aplicarLinks, extrairLink, gravarLinks, lerLinks, validarLinkDaFoto } from '../src/links.mjs';
import { linha } from './helpers/fixtures.mjs';

test('o painel passa por cima da planilha; campo gravado vazio apaga o da planilha; o resto continua igual', () => {
  const planilha = [
    linha(),
    linha({ id: 'CR002', linkMercadolivre: 'https://meli.la/BBB222', linkShopee: 'https://s.shopee.com.br/X', status: 'A pesquisar' }),
    linha({ id: 'CR003', linkMercadolivre: 'https://meli.la/CCC333' }),
  ];
  const links = {
    CR001: { mercadolivre: 'https://meli.la/NOVO01', foto: 'https://http2.mlstatic.com/D_NQ_NP_1-O.webp' },
    CR002: { mercadolivre: '', status: 'Publicado' },
  };
  const [a, b, c] = aplicarLinks(planilha, links);

  assert.equal(a.linkMercadolivre, 'https://meli.la/NOVO01');
  assert.equal(a.linkFoto, 'https://http2.mlstatic.com/D_NQ_NP_1-O.webp');
  assert.equal(a.status, 'Publicado');
  assert.equal(b.linkMercadolivre, '');
  assert.equal(b.linkShopee, 'https://s.shopee.com.br/X');
  assert.equal(b.status, 'Publicado');
  assert.equal(c.linkMercadolivre, 'https://meli.la/CCC333');
  assert.equal(c.linkFoto, '');
  assert.equal(planilha[1].linkMercadolivre, 'https://meli.la/BBB222', 'não altera as linhas originais');
});

test('aceita o link colado de qualquer jeito: com espaços, em Markdown ou no meio de um texto', () => {
  assert.equal(extrairLink('  https://meli.la/2bU648f \n'), 'https://meli.la/2bU648f');
  assert.equal(extrairLink('[https://meli.la/2bU648f](https://meli.la/2bU648f)'), 'https://meli.la/2bU648f');
  assert.equal(extrairLink('Olha este: https://meli.la/12a8jKn, é bom'), 'https://meli.la/12a8jKn');
  assert.equal(extrairLink('https://meli.la/12a8jKn.'), 'https://meli.la/12a8jKn');
  assert.equal(extrairLink(''), '');
  assert.equal(extrairLink(null), '');
  assert.equal(extrairLink('meli.la/sem-protocolo'), 'meli.la/sem-protocolo');
});

test('link da foto: aceita anúncio ou imagem do Mercado Livre e recusa o resto', () => {
  assert.deepEqual(validarLinkDaFoto(''), { ok: true, vazio: true, url: '', imagemDireta: false });
  assert.equal(validarLinkDaFoto('https://meli.la/2bU648f').imagemDireta, false);
  assert.ok(validarLinkDaFoto('https://www.mercadolivre.com.br/social/casa?x=1').ok);
  const imagem = validarLinkDaFoto('https://http2.mlstatic.com/D_NQ_NP_663860-MLB1_122025-O.webp');
  assert.ok(imagem.ok && imagem.imagemDireta);
  assert.equal(validarLinkDaFoto('https://http2.mlstatic.com/frontend/pagina').imagemDireta, false);

  for (const ruim of ['http://meli.la/abc', 'https://exemplo.com/foto.jpg', 'https://mercadolivre.com.br.golpe.com/x', 'https://naomlstatic.com/a.webp', 'foto da pia', 'javascript:alert(1)']) {
    const r = validarLinkDaFoto(ruim);
    assert.equal(r.ok, false, ruim);
    assert.ok(r.erro, ruim);
  }
});

test('grava os links em ordem, sem sobras, e lê de volta; arquivo ausente é vazio e corrompido explica o que fazer', () => {
  const pasta = mkdtempSync(join(tmpdir(), 'links-'));
  try {
    const arquivo = join(pasta, 'dados', 'links.json');
    assert.deepEqual(lerLinks(arquivo), {});

    gravarLinks(arquivo, { CR010: { shopee: 'https://s.shopee.com.br/X' }, CR002: { mercadolivre: 'https://meli.la/B' }, CR005: {} }, '2026-11-26');
    const gravado = JSON.parse(readFileSync(arquivo, 'utf8'));
    assert.deepEqual(Object.keys(gravado.produtos), ['CR002', 'CR010']);
    assert.equal(gravado.atualizadoEm, '2026-11-26');
    assert.deepEqual(readdirSync(join(pasta, 'dados')), ['links.json'], 'sem arquivo temporário sobrando');
    assert.equal(lerLinks(arquivo).CR002.mercadolivre, 'https://meli.la/B');

    writeFileSync(arquivo, '{ quebrado');
    assert.throws(() => lerLinks(arquivo), /links\.json.*apague/);
    assert.ok(existsSync(arquivo), 'não apaga sozinho um arquivo que não consegue ler');
  } finally {
    rmSync(pasta, { recursive: true, force: true });
  }
});
