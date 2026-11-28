import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { carregarConfig } from './config.mjs';
import { ARQUIVO_ANUNCIOS, lerAnuncios } from './anuncios.mjs';
import { lerCatalogo, montarProdutos } from './catalogo.mjs';
import { ARQUIVO_LINKS, aplicarLinks, lerLinks } from './links.mjs';
import { aplicarVariaveis, markdownParaHtml, separarFrontMatter } from './markdown.mjs';
import { criarTemplates } from './templates.mjs';
import { executadoDiretamente, hojeISO } from './util.mjs';

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const MARCA = '.casa-resolvida-build';
const EXTENSOES_IMAGEM = ['webp', 'avif', 'jpg', 'jpeg', 'png'];
const LIMITE_IMAGEM_KB = 300;

const TEXTOS_ANALYTICS = {
  nenhum: 'este site não usa ferramentas de análise de audiência no momento.',
  plausible:
    'usamos o Plausible Analytics para medir visitas e cliques nos botões das lojas parceiras. A ferramenta não usa cookies e não coleta dados pessoais; registra apenas informações agregadas, como páginas visitadas, origem da visita (por exemplo, Instagram ou Google), tipo de dispositivo e país.',
  umami:
    'usamos o Umami para medir visitas e cliques nos botões das lojas parceiras. A ferramenta não usa cookies e não coleta dados pessoais; registra apenas informações agregadas, como páginas visitadas, origem da visita, tipo de dispositivo e país.',
  ga4: 'usamos o Google Analytics para medir visitas e cliques nos botões das lojas parceiras. Ele só é ativado se você aceitar os cookies de análise no aviso exibido no site, e você pode mudar sua escolha a qualquer momento em “Preferências de cookies”, no rodapé.',
};
const TEXTO_COOKIES_PADRAO =
  'O site não define cookies próprios. As lojas parceiras podem definir cookies quando você acessa os anúncios; isso é regido pelas políticas delas.';
const TEXTO_COOKIES_GA4 =
  'Com a sua autorização, o Google Analytics usa cookies para distinguir visitantes e sessões. Sem autorização, nenhum cookie de análise é usado. As lojas parceiras também podem definir cookies quando você acessa os anúncios; isso é regido pelas políticas delas.';

export class ErroDeBuild extends Error {
  constructor(mensagem, detalhes = []) {
    super(mensagem);
    this.name = 'ErroDeBuild';
    this.detalhes = detalhes;
  }
}

const escrever = (arquivo, conteudo) => {
  mkdirSync(dirname(arquivo), { recursive: true });
  writeFileSync(arquivo, conteudo);
};

const minificarCss = (css) =>
  css
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\s+/g, ' ')
    .replace(/\s*([{};,>])\s*/g, '$1')
    .replace(/;}/g, '}')
    .trim();

function prepararSaida(saida) {
  if (existsSync(saida)) {
    const vazia = readdirSync(saida).length === 0;
    if (!vazia && !existsSync(join(saida, MARCA))) {
      throw new ErroDeBuild(`A pasta de saída "${saida}" já existe e não foi criada por este projeto; escolha outra com --out.`);
    }
    rmSync(saida, { recursive: true, force: true });
  }
  mkdirSync(saida, { recursive: true });
  writeFileSync(join(saida, MARCA), 'Pasta gerada por npm run build. Pode ser apagada e recriada.\n');
}

function normalizarAnalytics(config, avisos) {
  const a = { provedor: 'nenhum', id: '', dominio: '', script: '' };
  const pedido = String(config.analytics.provedor || 'nenhum').toLowerCase();
  const invalido = (msg) => {
    avisos.push(`site.config.json (analytics): ${msg} A medição ficará desativada.`);
    return a;
  };

  if (pedido === 'nenhum') return a;
  if (!['plausible', 'umami', 'ga4'].includes(pedido)) return invalido(`provedor "${pedido}" desconhecido (use nenhum, plausible, umami ou ga4).`);

  if (pedido === 'plausible') {
    const dominio = config.analytics.dominio || (config.url ? new URL(config.url).hostname : '');
    if (!dominio) return invalido('o Plausible precisa de "dominio" (ou da "url" do site).');
    return { provedor: pedido, id: '', dominio, script: config.analytics.script || '' };
  }
  if (pedido === 'umami') {
    if (!config.analytics.id || !config.analytics.script) return invalido('o Umami precisa de "id" (Website ID) e "script" (endereço do script).');
    return { provedor: pedido, id: config.analytics.id, dominio: '', script: config.analytics.script };
  }
  if (!/^G-[A-Z0-9]+$/i.test(config.analytics.id || '')) return invalido('o GA4 precisa de "id" no formato G-XXXXXXXXXX.');
  return { provedor: pedido, id: config.analytics.id, dominio: '', script: '' };
}

function carregarPaginasDeTexto(raiz, config, analytics, preview, avisos) {
  const email = config.contato.email;
  const emailExibido = email || (preview ? 'seu-email@exemplo.com.br' : '');
  const semEmail = preview ? '(Defina o e-mail de contato em site.config.json.)' : '';

  const variaveis = {
    nome: config.nome,
    email: emailExibido,
    url: config.url,
    analytics: TEXTOS_ANALYTICS[analytics.provedor],
    cookies: analytics.provedor === 'ga4' ? TEXTO_COOKIES_GA4 : TEXTO_COOKIES_PADRAO,
    secaoDuvidas: email
      ? `## Dúvidas\n\nSe algo no site parecer pouco claro, escreva para [${email}](mailto:${email}).`
      : preview
        ? `## Dúvidas\n\n${semEmail}`
        : '',
    contatoDireitos: email ? `Para exercer esses direitos, escreva para [${email}](mailto:${email}).` : semEmail,
  };

  const paginas = [];
  for (const slug of ['sobre', 'transparencia', 'privacidade', 'contato']) {
    const arquivo = join(raiz, 'conteudo', 'paginas', `${slug}.md`);
    if (!existsSync(arquivo)) continue;
    if (slug === 'contato' && !email && !preview) {
      avisos.push('contato: e-mail não configurado em site.config.json; a página Contato (opcional no MVP) não será publicada.');
      continue;
    }
    const { meta, corpo } = separarFrontMatter(readFileSync(arquivo, 'utf8'));
    if (meta.revisado === 'nao') {
      avisos.push(`conteudo/paginas/${slug}.md: texto-base ainda não revisado. Revise com o responsável pelo site e troque "revisado: nao" por "revisado: sim" no topo do arquivo.`);
    }
    paginas.push({
      slug,
      titulo: meta.titulo || slug,
      descricao: meta.descricao || '',
      html: markdownParaHtml(aplicarVariaveis(corpo, variaveis), { basePath: config.basePath }),
    });
  }
  return paginas;
}

// Foto própria (conteudo/imagens/<ID>.webp) tem prioridade sobre a foto do anúncio.
function publicarImagens(raiz, saida, produtos, avisos) {
  const pasta = join(raiz, 'conteudo', 'imagens');
  if (!existsSync(pasta)) return;
  const arquivos = new Set(readdirSync(pasta));
  for (const p of produtos) {
    const ext = EXTENSOES_IMAGEM.find((e) => arquivos.has(`${p.id}.${e}`));
    if (!ext) continue;
    const origem = join(pasta, `${p.id}.${ext}`);
    const kb = Math.round(statSync(origem).size / 1024);
    if (kb > LIMITE_IMAGEM_KB) avisos.push(`${p.id}: a imagem ${p.id}.${ext} tem ${kb} KB; comprima para menos de ${LIMITE_IMAGEM_KB} KB para o site carregar rápido.`);
    const destino = join(saida, 'img', 'produtos', `${p.id}.${ext}`);
    mkdirSync(dirname(destino), { recursive: true });
    copyFileSync(origem, destino);
    p.foto = { src: `/img/produtos/${p.id}.${ext}`, grande: null, remota: false, origem: null };
  }
}

function publicarAsset(saida, origem, nome, extensao, transformar = (x) => x) {
  const conteudo = Buffer.from(transformar(readFileSync(origem, 'utf8')));
  const hash = createHash('sha1').update(conteudo).digest('hex').slice(0, 8);
  const relativo = `assets/${nome}.${hash}.${extensao}`;
  escrever(join(saida, relativo), conteudo);
  return `/${relativo}`;
}

function validarProdutosNatal(produtos) {
  if (!Array.isArray(produtos) || produtos.length !== 100) {
    throw new ErroDeBuild('conteudo/produtos-natal.json precisa conter exatamente 100 itens.');
  }

  const ids = new Set();
  for (const [indice, produto] of produtos.entries()) {
    const numero = String(indice + 1).padStart(3, '0');
    if (produto.id !== `NT${numero}` || !produto.nome?.trim() || !produto.categoria?.trim()) {
      throw new ErroDeBuild(`conteudo/produtos-natal.json: item ${indice + 1} precisa ter ID sequencial NT${numero}, nome e categoria.`);
    }
    if (ids.has(produto.id)) {
      throw new ErroDeBuild(`conteudo/produtos-natal.json: ID duplicado "${produto.id}".`);
    }
    ids.add(produto.id);

    let busca;
    let afiliado;
    try {
      busca = new URL(produto.buscaUrl);
      afiliado = new URL(produto.affiliateUrl);
    } catch {
      throw new ErroDeBuild(`conteudo/produtos-natal.json: item ${produto.id} precisa de links válidos para busca e afiliado.`);
    }
    if (busca.protocol !== 'https:' || busca.hostname !== 'lista.mercadolivre.com.br') {
      throw new ErroDeBuild(`conteudo/produtos-natal.json: a busca de ${produto.id} deve ser do Mercado Livre em HTTPS.`);
    }
    if (afiliado.protocol !== 'https:' || afiliado.hostname !== 'meli.la') {
      throw new ErroDeBuild(`conteudo/produtos-natal.json: o link afiliado de ${produto.id} deve ser meli.la em HTTPS.`);
    }
    if (produto.imagemUrl) {
      let imagem;
      try {
        imagem = new URL(produto.imagemUrl);
      } catch {
        throw new ErroDeBuild(`conteudo/produtos-natal.json: imagemUrl de ${produto.id} inválida.`);
      }
      if (imagem.protocol !== 'https:' || imagem.hostname !== 'http2.mlstatic.com' || !imagem.pathname.startsWith('/D_NQ_NP_')) {
        throw new ErroDeBuild(`conteudo/produtos-natal.json: imagemUrl de ${produto.id} deve ser uma foto de anúncio do Mercado Livre em HTTPS.`);
      }
    }
  }
}

/** Lê a planilha, o conteúdo editorial e o cache de anúncios e monta os produtos (usado pelo build e pelo kit de Pins). */
export function carregarCatalogo(opcoes = {}) {
  const raiz = opcoes.raiz ?? RAIZ;
  const hoje = opcoes.hoje ?? hojeISO();
  const config = opcoes.config ?? carregarConfig(raiz);
  const planilha = resolve(raiz, opcoes.planilha ?? config.planilha.arquivo);
  if (!opcoes.linhas && !existsSync(planilha)) {
    throw new ErroDeBuild(`Planilha não encontrada: ${planilha}. Copie o arquivo para dados/catalogo.xlsx ou use --planilha "caminho".`);
  }
  const linhas = opcoes.linhas ?? aplicarLinks(lerCatalogo(planilha, config.planilha.aba), lerLinks(join(raiz, ARQUIVO_LINKS)));

  const arquivoEditorial = join(raiz, 'conteudo', 'produtos.json');
  const editorial = opcoes.editorial ?? (existsSync(arquivoEditorial) ? JSON.parse(readFileSync(arquivoEditorial, 'utf8')) : {});
  const anuncios = opcoes.anuncios ?? lerAnuncios(join(raiz, ARQUIVO_ANUNCIOS));

  return { raiz, hoje, config, linhas, ...montarProdutos(linhas, { config, editorial, anuncios, hoje }) };
}

/**
 * Gera o site. `modo`: 'producao' (somente produtos "Publicado") ou 'preview' (inclui rascunhos).
 * As opções `config`, `linhas`, `editorial` e `anuncios` permitem injetar dados (usado nos testes).
 */
export function construir(opcoes = {}) {
  const modo = opcoes.modo ?? 'producao';
  const preview = modo === 'preview';
  const { raiz, hoje, config, produtos, erros, avisos } = carregarCatalogo(opcoes);
  const saida = resolve(opcoes.saida ?? join(raiz, preview ? 'preview' : 'dist'));

  if (erros.length && !preview) {
    throw new ErroDeBuild(`O site não foi gerado: ${erros.length} problema(s) impedem a publicação.`, erros);
  }

  const analytics = normalizarAnalytics(config, avisos);
  const visiveis = preview ? produtos : produtos.filter((p) => p.publicado);
  const arquivoProdutosNatal = join(raiz, 'conteudo', 'produtos-natal.json');
  if (!opcoes.produtosNatal && !existsSync(arquivoProdutosNatal)) {
    throw new ErroDeBuild('Catálogo de Natal não encontrado: conteúdo esperado em conteudo/produtos-natal.json.');
  }
  const produtosNatal = opcoes.produtosNatal ?? JSON.parse(readFileSync(arquivoProdutosNatal, 'utf8'));
  validarProdutosNatal(produtosNatal);

  prepararSaida(saida);
  publicarImagens(raiz, saida, visiveis, avisos);
  for (const p of visiveis) {
    if (p.publicado && !p.foto) avisos.push(`${p.id}: sem foto; use "Atualizar fotos" no painel, rode "npm run anuncios" ou coloque conteudo/imagens/${p.id}.webp. O card usa uma ilustração.`);
  }

  const assets = {
    css: publicarAsset(saida, join(raiz, 'src', 'assets', 'site.css'), 'site', 'css', minificarCss),
    js: publicarAsset(saida, join(raiz, 'src', 'assets', 'site.js'), 'site', 'js'),
  };
  copyFileSync(join(raiz, 'src', 'assets', 'favicon.svg'), join(saida, 'favicon.svg'));
  copyFileSync(join(raiz, 'src', 'assets', 'og-casa-resolvida.png'), join(saida, 'og-casa-resolvida.png'));
  copyFileSync(join(raiz, 'src', 'assets', 'og-natal.png'), join(saida, 'og-natal.png'));

  const paginasTexto = carregarPaginasDeTexto(raiz, config, analytics, preview, avisos);
  const ctx = {
    config,
    modo,
    assets,
    analytics,
    produtos: visiveis,
    produtosNatal,
    ano: hoje.slice(0, 4),
    temContato: paginasTexto.some((p) => p.slug === 'contato'),
  };
  const t = criarTemplates(ctx);

  const paginas = [{ caminho: '/', html: t.inicio() }];
  paginas.push({ caminho: '/natal-em-casa/', html: t.natal() });
  for (const cat of config.categorias) paginas.push({ caminho: t.caminhoCategoria(cat), html: t.categoria(cat) });
  for (const p of visiveis) paginas.push({ caminho: t.caminhoProduto(p), html: t.produto(p) });
  for (const doc of paginasTexto) paginas.push({ caminho: `/${doc.slug}/`, html: t.texto(doc) });

  for (const pagina of paginas) {
    const destino = pagina.caminho === '/' ? 'index.html' : `${pagina.caminho.slice(1)}index.html`;
    escrever(join(saida, destino), String(pagina.html));
  }
  escrever(join(saida, '404.html'), String(t.erro404()));

  // robots, sitemap e cabeçalhos
  if (preview) {
    escrever(join(saida, 'robots.txt'), 'User-agent: *\nDisallow: /\n');
  } else {
    const sitemapUrl = config.url ? `${config.url}${config.basePath}/sitemap.xml` : null;
    escrever(join(saida, 'robots.txt'), `User-agent: *\nAllow: /\n${sitemapUrl ? `\nSitemap: ${sitemapUrl}\n` : ''}`);
    if (config.url) {
      const urls = paginas.map((p) => `  <url><loc>${config.url}${config.basePath}${p.caminho}</loc></url>`).join('\n');
      escrever(join(saida, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`);
    }
  }
  escrever(
    join(saida, '_headers'),
    `/*
  X-Content-Type-Options: nosniff
  X-Frame-Options: DENY
  Referrer-Policy: strict-origin-when-cross-origin
  Permissions-Policy: camera=(), microphone=(), geolocation=()
  Strict-Transport-Security: max-age=31536000

/assets/*
  Cache-Control: public, max-age=31536000, immutable

/img/*
  Cache-Control: public, max-age=604800
`,
  );

  // avisos de lançamento (não bloqueiam)
  if (!preview) {
    if (visiveis.length < 10) {
      avisos.push(`lançamento: o escopo do MVP pede ao menos 10 páginas de produto bem preenchidas; hoje há ${visiveis.length} publicada(s).`);
    }
    for (const cat of config.categorias) {
      if (!visiveis.some((p) => p.categoria.slug === cat.slug)) avisos.push(`lançamento: a categoria "${cat.nome}" ainda não tem produtos publicados.`);
    }
    if (!config.url) avisos.push('site.config.json: defina "url" (ex.: https://casaresolvida.com.br) para gerar sitemap.xml e endereços canônicos.');
    if (analytics.provedor === 'nenhum') avisos.push('medição: nenhuma ferramenta configurada em site.config.json (analytics). O MVP pede visitas e cliques nos botões de afiliado.');
  }

  return { saida, modo, produtos, visiveis, erros, avisos, paginas: paginas.length + 1 };
}

// ---------- Linha de comando ----------
function lerArgumentos(argv) {
  const opcoes = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--preview') opcoes.modo = 'preview';
    else if (a === '--planilha') opcoes.planilha = argv[++i];
    else if (a === '--out') opcoes.saida = argv[++i];
    else throw new ErroDeBuild(`Opção desconhecida: ${a}. Use --preview, --planilha "caminho" ou --out "pasta".`);
  }
  return opcoes;
}

export function imprimirResumo(r, log = console.log) {
  const rascunhos = r.produtos.length - r.produtos.filter((p) => p.publicado).length;
  log(`\nCasa Resolvida: site gerado em modo ${r.modo === 'preview' ? 'PRÉ-VISUALIZAÇÃO' : 'PRODUÇÃO'}`);
  log(`  pasta: ${r.saida}`);
  log(`  páginas: ${r.paginas}`);
  log(`  produtos na planilha: ${r.produtos.length} (publicados: ${r.produtos.length - rascunhos}, rascunhos: ${rascunhos})`);
  log(`  produtos neste site: ${r.visiveis.length}`);
  if (r.erros.length) {
    log(`\nProblemas encontrados (${r.erros.length}) — corrija antes de publicar:`);
    r.erros.forEach((e) => log(`  ✗ ${e}`));
  }
  if (r.avisos.length) {
    log(`\nAvisos (${r.avisos.length}):`);
    r.avisos.forEach((a) => log(`  • ${a}`));
  }
  log('');
}

if (executadoDiretamente(import.meta.url)) {
  try {
    imprimirResumo(construir(lerArgumentos(process.argv.slice(2))));
  } catch (e) {
    console.error(`\n${e.message}`);
    (e.detalhes ?? []).forEach((d) => console.error(`  ✗ ${d}`));
    console.error('');
    process.exitCode = 1;
  }
}
