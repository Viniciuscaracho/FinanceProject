import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { request } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import * as painel from '../src/painel.mjs';
import { criarServidor } from '../src/servir.mjs';
import { config } from './helpers/fixtures.mjs';
import { criarProjeto, leitorFalso } from './helpers/projeto.mjs';

const TOKEN = 'token-de-teste';
const raiz = criarProjeto();
const pasta = mkdtempSync(join(tmpdir(), 'site-'));
writeFileSync(join(pasta, 'index.html'), '<h1>Site de teste</h1>');
writeFileSync(join(pasta, '404.html'), 'Página sumiu');

let compilacoes = 0;
const leitor = leitorFalso({ titulo: 'Escorredor Compacto Para Pia' });
const acoes = {
  listarProdutos: (o) => painel.listarProdutos({ ...o, config }),
  salvarCampo: (c, o) => painel.salvarCampo(c, { ...o, config, leitor, pausaMs: 0 }),
  atualizarFotos: (c, o) => painel.atualizarFotos(c, { ...o, config, leitor, pausaMs: 0 }),
  gerarProducao: async () => ({ ok: true, status: 200, texto: 'Site gerado' }),
};

const servidores = [];
async function iniciar(opcoes) {
  const servidor = criarServidor({ raiz, pasta, token: TOKEN, ...opcoes });
  await new Promise((pronto) => servidor.listen(0, '127.0.0.1', pronto));
  servidores.push(servidor);
  return servidor;
}
let servidor;
before(async () => {
  servidor = await iniciar({ acoes, compilar: async () => void compilacoes++ });
});
after(() => {
  servidores.forEach((s) => s.close());
  rmSync(raiz, { recursive: true, force: true });
  rmSync(pasta, { recursive: true, force: true });
});

function pedir(alvo, { metodo = 'GET', caminho = '/', host, cabecalhos = {}, corpo } = {}) {
  const { port } = alvo.address();
  return new Promise((ok, erro) => {
    const req = request({ host: '127.0.0.1', port, method: metodo, path: caminho, agent: false, headers: { Host: host ?? `localhost:${port}`, ...cabecalhos } }, (res) => {
      const partes = [];
      res.on('data', (p) => partes.push(p));
      res.on('end', () => ok({ status: res.statusCode, cabecalhos: res.headers, texto: Buffer.concat(partes).toString('utf8') }));
    });
    req.on('error', erro);
    req.end(corpo);
  });
}
const get = (caminho, extras = {}) => pedir(servidor, { caminho, ...extras });
const api = (caminho, cabecalhos = {}) => get(caminho, { cabecalhos: { 'X-Painel-Token': TOKEN, ...cabecalhos } });
const post = (caminho, dados, { alvo = servidor, cabecalhos = {}, corpo = JSON.stringify(dados) } = {}) =>
  pedir(alvo, { metodo: 'POST', caminho, corpo, cabecalhos: { 'X-Painel-Token': TOKEN, 'Content-Type': 'application/json', ...cabecalhos } });

test('só responde a pedidos feitos para este computador (bloqueia outros nomes de host)', async () => {
  const { port } = servidor.address();
  for (const host of ['evil.example', 'localhost.evil.example', '127.0.0.1.evil.example', `evil.example:${port}`]) {
    for (const caminho of ['/', '/painel/', '/api/produtos']) {
      assert.equal((await get(caminho, { host })).status, 403, `${host} ${caminho}`);
    }
  }
  for (const host of [`localhost:${port}`, `127.0.0.1:${port}`, `[::1]:${port}`]) {
    assert.equal((await get('/', { host })).status, 200, host);
  }
});

test('serve o site e a página 404 e não sai da pasta do site', async () => {
  assert.match((await get('/')).texto, /Site de teste/);
  const ausente = await get('/nao-existe');
  assert.deepEqual([ausente.status, ausente.texto], [404, 'Página sumiu']);

  for (const caminho of ['/../package.json', '/..%2f..%2fpackage.json', '/%2e%2e/%2e%2e/package.json', '/..\\..\\package.json']) {
    const r = await get(caminho);
    assert.ok([403, 404].includes(r.status), `${caminho} -> ${r.status}`);
    assert.doesNotMatch(r.texto, /casa-resolvida/, caminho);
  }
  assert.equal((await get('//evil.example/x')).status, 400);
  assert.equal((await get('/%E0%A4%A')).status, 400);
});

test('o painel é servido só pela lista de arquivos permitidos, com o token e cabeçalhos de proteção', async () => {
  const pagina = await get('/painel/');
  assert.equal(pagina.status, 200);
  assert.match(pagina.texto, new RegExp(`name="painel-token" content="${TOKEN}"`));
  assert.doesNotMatch(pagina.texto, /\{\{TOKEN\}\}/);
  assert.match(pagina.cabecalhos['content-security-policy'], /default-src 'none'.*script-src 'self'.*frame-ancestors 'none'/);
  assert.equal(pagina.cabecalhos['x-frame-options'], 'DENY');
  assert.equal(pagina.cabecalhos['cache-control'], 'no-store');

  assert.deepEqual([(await get('/painel')).status, (await get('/painel')).cabecalhos.location], [301, '/painel/']);
  assert.match((await get('/painel/painel.js')).cabecalhos['content-type'], /javascript/);
  assert.match((await get('/painel/painel.css')).cabecalhos['content-type'], /css/);
  assert.equal((await get('/painel/index.html')).status, 404, 'só os três arquivos do painel são servidos');
  assert.equal((await get('/painel/../servir.mjs')).status, 404);
});

test('a API exige o token, e os pedidos que alteram dados exigem JSON e a mesma origem', async () => {
  const { port } = servidor.address();
  assert.equal((await get('/api/produtos')).status, 403);
  for (const token of ['errado', `${TOKEN}x`, '']) {
    assert.equal((await get('/api/produtos', { cabecalhos: { 'X-Painel-Token': token } })).status, 403, token);
  }
  const lista = await api('/api/produtos');
  assert.equal(lista.status, 200);
  assert.deepEqual(JSON.parse(lista.texto).produtos.map((p) => p.id), ['CR001', 'CR002', 'CR003']);

  const pedido = { id: 'CR002', campo: 'mercadolivre', valor: 'https://meli.la/BBB222' };
  assert.equal((await post('/api/salvar', pedido, { cabecalhos: { 'X-Painel-Token': 'errado' } })).status, 403);
  assert.equal((await post('/api/salvar', pedido, { cabecalhos: { 'Content-Type': 'text/plain' } })).status, 415);
  assert.equal((await post('/api/salvar', pedido, { cabecalhos: { Origin: 'http://evil.example' } })).status, 403);
  assert.equal((await post('/api/salvar', pedido, { cabecalhos: { Origin: `http://localhost:${port}` } })).status, 200);

  for (const metodo of ['PUT', 'DELETE']) assert.equal((await pedir(servidor, { metodo, caminho: '/api/salvar', cabecalhos: { 'X-Painel-Token': TOKEN } })).status, 405);
  assert.equal((await api('/api/nao-existe')).status, 404);
});

test('salvar pela API grava o link, refaz a pré-visualização e só então responde; recusas não refazem nada', async () => {
  const antes = compilacoes;
  const ok = await post('/api/salvar', { id: 'CR001', campo: 'mercadolivre', valor: 'https://meli.la/NOVO01' });
  const corpo = JSON.parse(ok.texto);
  assert.deepEqual([ok.status, corpo.ok, corpo.produto.mercadolivre.valor, corpo.produto.foto.estado], [200, true, 'https://meli.la/NOVO01', 'ok']);
  assert.equal(compilacoes, antes + 1);
  assert.equal(JSON.parse((await api('/api/produtos')).texto).produtos[0].mercadolivre.valor, 'https://meli.la/NOVO01');

  const recusado = await post('/api/salvar', { id: 'CR001', campo: 'mercadolivre', valor: 'https://exemplo.com/x' });
  assert.deepEqual([recusado.status, JSON.parse(recusado.texto).ok], [422, false]);
  assert.equal(compilacoes, antes + 1);

  const fotos = JSON.parse((await post('/api/fotos', { forcar: false })).texto);
  assert.deepEqual([fotos.ok, fotos.produtos.length], [true, 3]);
  assert.equal(compilacoes, antes + 2);

  assert.deepEqual(JSON.parse((await post('/api/producao', {})).texto), { ok: true, status: 200, texto: 'Site gerado' });
});

test('recusa pedido grande demais ou que não é JSON', async () => {
  const grande = await post('/api/salvar', null, { corpo: JSON.stringify({ id: 'CR001', campo: 'mercadolivre', valor: 'x'.repeat(70 * 1024) }) });
  assert.equal(grande.status, 413);
  const quebrado = await post('/api/salvar', null, { corpo: '{ruim' });
  assert.equal(quebrado.status, 400);
  assert.match(JSON.parse(quebrado.texto).erro, /JSON/);
});

test('as mudanças rodam uma de cada vez e um erro numa ação não trava as seguintes', async () => {
  let ativas = 0;
  let picoDeAtivas = 0;
  let falhar = false;
  const lento = await iniciar({
    acoes: {
      ...acoes,
      salvarCampo: async () => {
        ativas++;
        picoDeAtivas = Math.max(picoDeAtivas, ativas);
        await new Promise((fim) => setTimeout(fim, 40));
        ativas--;
        if (falhar) throw new Error('quebrou');
        return { ok: true, status: 200 };
      },
    },
  });

  const respostas = await Promise.all([1, 2, 3].map(() => post('/api/salvar', {}, { alvo: lento })));
  assert.deepEqual(respostas.map((r) => r.status), [200, 200, 200]);
  assert.equal(picoDeAtivas, 1);

  falhar = true;
  const erro = await post('/api/salvar', {}, { alvo: lento });
  assert.equal(erro.status, 500);
  assert.equal(JSON.parse(erro.texto).erro, 'quebrou');
  falhar = false;
  assert.equal((await post('/api/salvar', {}, { alvo: lento })).status, 200);
});
