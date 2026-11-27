import test from 'node:test';
import assert from 'node:assert/strict';
import { avaliarPreco, lerPreco, mesmoLink, validarLinkAfiliado } from '../src/afiliados.mjs';

const ml = (link, extra = {}) => validarLinkAfiliado(link, 'mercadolivre', extra);
const shopee = (link, extra = {}) => validarLinkAfiliado(link, 'shopee', extra);

test('aceita o link curto gerado no painel do Mercado Livre', () => {
  const r = ml('https://meli.la/2bU648f');
  assert.equal(r.ok, true);
  assert.equal(r.url, 'https://meli.la/2bU648f');
  assert.deepEqual(r.avisos, []);
});

test('célula vazia não é erro: o produto só fica sem link', () => {
  assert.equal(ml('').vazio, true);
  assert.equal(ml(null).ok, false);
});

test('recusa link comum, de busca, da página inicial, encurtador externo e sem https', () => {
  const casos = {
    'https://lista.mercadolivre.com.br/organizador-pia': /busca/,
    'https://shopee.com.br/search?keyword=organizador': /busca/,
    'https://www.mercadolivre.com.br/': /página inicial/,
    'https://bit.ly/abc123': /encurtador/,
    'http://meli.la/abc': /https/,
    'isto nao e um link': /endereço válido/,
  };
  for (const [link, esperado] of Object.entries(casos)) {
    const r = link.includes('shopee') ? shopee(link) : ml(link);
    assert.equal(r.ok, false, link);
    assert.match(r.erros.join(' '), esperado, link);
  }
});

test('recusa link de um parceiro na coluna do outro e domínios desconhecidos', () => {
  assert.match(ml('https://s.shopee.com.br/AbCd').erros[0], /Shopee/);
  assert.match(shopee('https://meli.la/abc').erros[0], /Mercado Livre/);
  assert.match(ml('https://www.exemplo.com/produto').erros[0], /dominiosExtras/);
  assert.equal(ml('https://go.exemplo.com/produto', { dominiosExtras: ['exemplo.com'] }).ok, true);
});

test('recusa o mesmo link de busca que está na planilha', () => {
  const busca = 'https://www.mercadolivre.com.br/jm/produto-organizador';
  const r = ml(busca, { buscas: [busca] });
  assert.equal(r.ok, false);
  assert.match(r.erros.join(' '), /mesmo link de busca/);
});

test('avisa quando o link do produto não tem rastreamento de afiliado', () => {
  const r = ml('https://produto.mercadolivre.com.br/MLB-123456789-organizador-_JM');
  assert.equal(r.ok, true);
  assert.match(r.avisos[0], /rastreamento/);
  assert.deepEqual(ml('https://www.mercadolivre.com.br/organizador/p/MLB123?matt_tool=1&matt_word=abc').avisos, []);
});

test('mesmoLink diferencia maiúsculas no código curto', () => {
  assert.equal(mesmoLink('https://meli.la/2bU648f', 'https://meli.la/2bU648f'), true);
  assert.equal(mesmoLink('https://meli.la/2bU648f', 'https://meli.la/2BU648F'), false);
  assert.equal(mesmoLink('https://meli.la/abc', 'não é link'), false);
});

test('interpreta preços em formatos brasileiros, com e sem data de conferência', () => {
  assert.deepEqual(lerPreco('38,90 em 25/11/2026'), { valor: 38.9, data: '2026-11-25' });
  assert.deepEqual(lerPreco('R$ 1.299,90 (2026-11-20)'), { valor: 1299.9, data: '2026-11-20' });
  assert.deepEqual(lerPreco(19.8), { valor: 19.8, data: null });
  assert.deepEqual(lerPreco('45,00 em 31/02/2026'), { valor: 45, data: null });
  assert.equal(lerPreco(''), null);
  assert.equal(lerPreco('sem preço'), null);
});

test('só exibe preço com data de conferência recente', () => {
  const hoje = '2026-11-26';
  assert.equal(avaliarPreco({ valor: 30, data: '2026-11-20' }, hoje, 14).exibir, true);
  assert.match(avaliarPreco({ valor: 30, data: null }, hoje, 14).motivo, /sem data/);
  assert.match(avaliarPreco({ valor: 30, data: '2026-10-01' }, hoje, 14).motivo, /56 dias/);
  assert.match(avaliarPreco({ valor: 30, data: '2026-12-01' }, hoje, 14).motivo, /futuro/);
  assert.equal(avaliarPreco(null, hoje, 14).exibir, false);
});
