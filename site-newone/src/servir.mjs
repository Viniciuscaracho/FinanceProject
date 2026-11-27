// Servidor local: mostra o site e o painel de links (/painel/). Só responde neste computador.
//   npm start                  -> pré-visualização (inclui rascunhos) e painel
//   npm run painel             -> o mesmo, abrindo o painel no navegador
//   npm start -- --producao    -> versão publicável (somente produtos "Publicado")
import { exec, spawn } from 'node:child_process';
import { randomBytes, timingSafeEqual } from 'node:crypto';
import { existsSync, readFileSync, statSync, watch } from 'node:fs';
import { createServer } from 'node:http';
import { dirname, extname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as painel from './painel.mjs';
import { executadoDiretamente } from './util.mjs';

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const PASTA_DO_PAINEL = join(dirname(fileURLToPath(import.meta.url)), 'painel');
const LIMITE_DO_CORPO = 64 * 1024;
// Só aceita pedidos feitos para este computador: bloqueia acesso pela rede e ataques de "DNS rebinding".
const HOST_LOCAL = /^(localhost|127\.0\.0\.1|\[::1\])(:\d{1,5})?$/i;

const TIPOS = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.xml': 'application/xml; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
};

const ARQUIVOS_DO_PAINEL = {
  '/painel/painel.js': ['painel.js', TIPOS['.js']],
  '/painel/painel.css': ['painel.css', TIPOS['.css']],
};
const CABECALHOS_DO_PAINEL = {
  'Content-Security-Policy':
    "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' https://*.mlstatic.com data:; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
  'X-Frame-Options': 'DENY',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
};

function responder(res, status, corpo, tipo = 'text/plain; charset=utf-8', extras = {}) {
  res.writeHead(status, { 'Content-Type': tipo, 'Cache-Control': 'no-store', ...extras });
  res.end(corpo);
}
const json = (res, status, dados) => responder(res, status, JSON.stringify(dados), 'application/json; charset=utf-8', { 'X-Content-Type-Options': 'nosniff' });

function caminhoDoPedido(url) {
  if (!url.startsWith('/') || url.startsWith('//')) return null;
  try {
    return decodeURIComponent(url.split('?')[0]);
  } catch {
    return null;
  }
}

function lerCorpoJson(req) {
  return new Promise((ok, erro) => {
    const partes = [];
    let tamanho = 0;
    let estourou = false;
    req.on('data', (parte) => {
      if (estourou) return;
      tamanho += parte.length;
      if (tamanho > LIMITE_DO_CORPO) {
        estourou = true;
        erro(Object.assign(new Error('Pedido grande demais.'), { status: 413 }));
        return;
      }
      partes.push(parte);
    });
    req.on('end', () => {
      if (estourou) return;
      try {
        ok(JSON.parse(Buffer.concat(partes).toString('utf8') || '{}'));
      } catch {
        erro(Object.assign(new Error('Os dados enviados não são um JSON válido.'), { status: 400 }));
      }
    });
    req.on('error', erro);
  });
}

function tokenValido(recebido, esperado) {
  const a = Buffer.from(String(recebido ?? ''));
  const b = Buffer.from(esperado);
  return a.length === b.length && timingSafeEqual(a, b);
}

/**
 * Cria o servidor. `raiz` é a pasta do projeto (planilha, conteúdo, dados); `pasta` é o site gerado que será servido.
 * `acoes` permite trocar as funções do painel (nos testes); `compilar` refaz a pré-visualização depois de uma mudança.
 */
export function criarServidor({ raiz = RAIZ, pasta, token, compilar = async () => {}, acoes = painel }) {
  // As mudanças rodam uma de cada vez, para dois cliques seguidos não gravarem os mesmos arquivos ao mesmo tempo.
  let fila = Promise.resolve();
  const emFila = (tarefa) => {
    const resultado = fila.then(tarefa, tarefa);
    fila = resultado.catch(() => {});
    return resultado;
  };

  async function api(req, res, caminho, host) {
    if (!tokenValido(req.headers['x-painel-token'], token)) return json(res, 403, { erro: 'Acesso negado. Recarregue o painel (F5).' });
    if (req.method === 'POST') {
      const origem = req.headers.origin;
      if (origem && origem !== `http://${host}`) return json(res, 403, { erro: 'Origem não permitida.' });
      if (!/^application\/json\s*(;|$)/i.test(req.headers['content-type'] ?? '')) return json(res, 415, { erro: 'Envie os dados em JSON.' });
    } else if (req.method !== 'GET') {
      return json(res, 405, { erro: 'Método não permitido.' });
    }

    let corpo = {};
    if (req.method === 'POST') {
      try {
        corpo = await lerCorpoJson(req);
      } catch (e) {
        return json(res, e.status ?? 400, { erro: e.message });
      }
    }

    try {
      const rota = `${req.method} ${caminho}`;
      if (rota === 'GET /api/produtos') return json(res, 200, acoes.listarProdutos({ raiz }));
      if (rota === 'POST /api/salvar') {
        const r = await emFila(() => acoes.salvarCampo(corpo, { raiz }));
        if (r.ok) await compilar();
        return json(res, r.status, r);
      }
      if (rota === 'POST /api/fotos') {
        const r = await emFila(() => acoes.atualizarFotos(corpo, { raiz }));
        await compilar();
        return json(res, r.status, r);
      }
      if (rota === 'POST /api/producao') {
        const r = await emFila(() => acoes.gerarProducao(raiz));
        return json(res, r.status, r);
      }
    } catch (e) {
      return json(res, 500, { erro: e.message });
    }
    return json(res, 404, { erro: 'Rota não encontrada.' });
  }

  function servirPainel(res, caminho) {
    if (caminho === '/painel/') {
      const html = readFileSync(join(PASTA_DO_PAINEL, 'index.html'), 'utf8').replace('{{TOKEN}}', token);
      return responder(res, 200, html, TIPOS['.html'], CABECALHOS_DO_PAINEL);
    }
    const [arquivo, tipo] = ARQUIVOS_DO_PAINEL[caminho];
    return responder(res, 200, readFileSync(join(PASTA_DO_PAINEL, arquivo)), tipo, CABECALHOS_DO_PAINEL);
  }

  function arquivoDoSite(relativo) {
    const alvo = resolve(pasta, `.${relativo}`);
    if (alvo !== pasta && !alvo.startsWith(pasta + sep)) return { proibido: true };
    if (existsSync(alvo) && statSync(alvo).isDirectory()) {
      if (!relativo.endsWith('/')) return { redirecionar: `${relativo}/` };
      const indice = join(alvo, 'index.html');
      return existsSync(indice) ? { arquivo: indice } : {};
    }
    return existsSync(alvo) ? { arquivo: alvo } : {};
  }

  function servirSite(res, caminho) {
    const { arquivo, redirecionar, proibido } = arquivoDoSite(caminho);
    if (proibido) return responder(res, 403, 'Acesso negado');
    if (redirecionar) return responder(res, 301, '', TIPOS['.txt'], { Location: redirecionar });
    if (arquivo) return responder(res, 200, readFileSync(arquivo), TIPOS[extname(arquivo)] ?? 'application/octet-stream');
    const pagina404 = join(pasta, '404.html');
    return responder(res, 404, existsSync(pagina404) ? readFileSync(pagina404) : 'Página não encontrada', TIPOS['.html']);
  }

  async function atender(req, res) {
    const host = req.headers.host ?? '';
    if (!HOST_LOCAL.test(host)) return responder(res, 403, 'Endereço não permitido.');
    const caminho = caminhoDoPedido(req.url ?? '/');
    if (caminho === null) return responder(res, 400, 'Endereço inválido.');
    if (caminho.startsWith('/api/')) return api(req, res, caminho, host);
    if (caminho === '/painel') return responder(res, 301, '', TIPOS['.txt'], { Location: '/painel/' });
    if (caminho === '/painel/' || ARQUIVOS_DO_PAINEL[caminho]) return servirPainel(res, caminho);
    return servirSite(res, caminho);
  }

  return createServer((req, res) => {
    atender(req, res).catch((e) => {
      if (!res.headersSent) responder(res, 500, `Erro interno: ${e.message}`);
      else res.end();
    });
  });
}

function abrirNavegador(url) {
  const comando = process.platform === 'win32' ? `start "" "${url}"` : process.platform === 'darwin' ? `open "${url}"` : `xdg-open "${url}"`;
  exec(comando, () => {});
}

// ---------- Linha de comando ----------
if (executadoDiretamente(import.meta.url)) {
  const argumentos = process.argv.slice(2);
  const producao = argumentos.includes('--producao');
  const abrir = argumentos.includes('--abrir');
  const indicePorta = argumentos.indexOf('--porta');
  const porta = Number(indicePorta >= 0 ? argumentos[indicePorta + 1] : 4173) || 4173;
  const pasta = join(RAIZ, producao ? 'dist' : 'preview');

  // Cada compilação roda em um processo novo para sempre usar o código atual de src/ (módulos já carregados ficam em cache).
  let emAndamento = null;
  let pendente = false;
  const compilar = () => {
    if (emAndamento) {
      pendente = true;
      return emAndamento;
    }
    emAndamento = (async () => {
      do {
        pendente = false;
        const filho = spawn(process.execPath, [join(RAIZ, 'src', 'build.mjs'), ...(producao ? [] : ['--preview'])], { cwd: RAIZ, stdio: 'inherit' });
        await new Promise((fim) => filho.on('close', fim));
      } while (pendente);
      emAndamento = null;
    })();
    return emAndamento;
  };

  const servidor = criarServidor({ raiz: RAIZ, pasta, token: randomBytes(16).toString('hex'), compilar });
  servidor.on('error', (e) => {
    if (e.code !== 'EADDRINUSE') {
      console.error(e.message);
      process.exit(1);
    }
    if (abrir) {
      console.log(`A porta ${porta} já está em uso: o painel provavelmente já está aberto em outra janela. Abrindo o navegador nele...`);
      abrirNavegador(`http://127.0.0.1:${porta}/painel/`);
      return setTimeout(() => process.exit(0), 500);
    }
    console.error(`A porta ${porta} já está em uso. Use: npm start -- --porta ${porta + 1}`);
    process.exit(1);
  });

  servidor.listen(porta, '127.0.0.1', () => {
    console.log(`Site (${producao ? 'produção' : 'pré-visualização'}):  http://localhost:${porta}`);
    console.log(`Painel de links:           http://localhost:${porta}/painel/`);
    console.log('Edite a planilha, o conteúdo ou o código: o site é recompilado sozinho. Pressione Ctrl+C para sair.\n');
    compilar();
    if (abrir) abrirNavegador(`http://127.0.0.1:${porta}/painel/`);

    let espera;
    const aoMudar = (_evento, nome) => {
      if (nome && /(^~\$|\.tmp$|\.swp$)/.test(String(nome))) return;
      clearTimeout(espera);
      espera = setTimeout(compilar, 400);
    };
    for (const alvo of ['src', 'conteudo', 'dados']) watch(join(RAIZ, alvo), { recursive: true }, aoMudar);
    watch(join(RAIZ, 'site.config.json'), aoMudar);
  });
}
