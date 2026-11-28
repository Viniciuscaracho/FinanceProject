import { bruto, h } from './html.mjs';
import { icone, iconeDeCategoria } from './icones.mjs';
import { dataBR, esc, formatarBRL, slugify, truncar } from './util.mjs';
import { intercalarPorCategoria, ordenar, relacionados } from './catalogo.mjs';

const COLUNA_DO_LINK = { mercadolivre: 'Link afiliado ML', shopee: 'Link afiliado Shopee' };
const NOMES_REDES = { instagram: 'Instagram', pinterest: 'Pinterest', tiktok: 'TikTok' };

const frase = (texto) => (/[.!?…]$/.test(texto) ? texto : `${texto}.`);
const jsonLd = (dados) => bruto(`<script type="application/ld+json">${JSON.stringify(dados).replace(/</g, '\\u003c')}</script>`);

const LOGO_MARCA = bruto(
  '<svg class="logo__marca" viewBox="0 0 32 32" aria-hidden="true" focusable="false"><rect class="logo__fundo" width="32" height="32" rx="9"/><path class="logo__traco" d="M7.5 15.2 16 8l8.5 7.2"/><path class="logo__traco" d="M9.5 14v9a1 1 0 0 0 1 1h11a1 1 0 0 0 1-1v-9"/><path class="logo__traco logo__check" d="M13 18.5l2.5 2.5 4.5-5"/></svg>',
);

// Ilustração decorativa do topo da home: uma prateleira arrumada.
const ILUSTRACAO_HERO = bruto(`<svg class="hero__arte" viewBox="0 0 480 420" aria-hidden="true" focusable="false">
<rect width="480" height="420" rx="34" fill="#e8efe8"/>
<circle cx="392" cy="86" r="46" fill="#f5eee0"/>
<rect x="44" y="40" width="96" height="116" rx="10" fill="#faf8f3" stroke="#b7cbbb" stroke-width="4"/>
<path d="M92 40v116M44 98h96" stroke="#b7cbbb" stroke-width="4"/>
<rect x="36" y="196" width="408" height="12" rx="6" fill="#1e3d33"/>
<path d="M70 208v22h20M410 208v22h-20" stroke="#1e3d33" stroke-width="7" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
<rect x="64" y="140" width="56" height="56" rx="10" fill="#eadfc9"/><rect x="70" y="128" width="44" height="14" rx="5" fill="#b45a36"/>
<rect x="140" y="112" width="40" height="84" rx="12" fill="#7f9d89"/><rect x="150" y="98" width="20" height="16" rx="4" fill="#2c5545"/>
<path d="M208 196l8-50h76l8 50z" fill="#c4704c"/><path d="M212 172h84M215 150h78" stroke="#b45a36" stroke-width="4"/>
<rect x="346" y="154" width="48" height="42" rx="8" fill="#eadfc9"/>
<path d="M370 154c-24-6-30-34-26-52 24 4 36 26 26 52zM370 154c20-8 36-26 34-48-22 6-36 26-34 48z" fill="#3b6b57"/>
<rect x="36" y="342" width="408" height="12" rx="6" fill="#1e3d33"/>
<path d="M70 354v22h20M410 354v22h-20" stroke="#1e3d33" stroke-width="7" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
<rect x="66" y="270" width="92" height="72" rx="10" fill="#faf8f3" stroke="#7f9d89" stroke-width="4"/><path d="M66 296h92" stroke="#7f9d89" stroke-width="4"/>
<rect x="176" y="290" width="70" height="52" rx="10" fill="#b7cbbb"/><rect x="176" y="276" width="70" height="14" rx="5" fill="#7f9d89"/>
<path d="M276 342v-34a8 8 0 0 1 8-8h52a8 8 0 0 1 8 8v34z" fill="#f8e9e1" stroke="#c4704c" stroke-width="4"/><path d="M336 312h22a10 10 0 0 1 0 20h-22" fill="none" stroke="#c4704c" stroke-width="4"/>
<rect x="388" y="304" width="36" height="38" rx="8" fill="#2c5545"/><rect x="394" y="294" width="24" height="12" rx="4" fill="#d3e0d5"/>
</svg>`);

const ILUSTRACAO_NATAL_BANNER = bruto(`<svg class="natal-destaque__arte" viewBox="0 0 400 340" role="img" aria-label="Árvore de Natal enfeitada com luzes e presentes">
<polygon points="200,28 250,110 150,110" fill="#2f8a5c"/>
<polygon points="200,80 275,185 125,185" fill="#27774e"/>
<polygon points="200,140 300,265 100,265" fill="#1f6b4a"/>
<rect x="182" y="265" width="36" height="34" fill="#7a5230"/>
<polygon points="200,6 207,22 225,23 211,34 216,51 200,42 184,51 189,34 175,23 193,22" fill="#e0b24a"/>
<g>
  <circle class="natal-banner-luz" cx="178" cy="92" r="5" fill="#ffd54a"/><circle class="natal-banner-luz" cx="222" cy="100" r="5" fill="#ff5c7a"/>
  <circle class="natal-banner-luz" cx="165" cy="150" r="5" fill="#ff5c7a"/><circle class="natal-banner-luz" cx="205" cy="150" r="5" fill="#ffd54a"/><circle class="natal-banner-luz" cx="245" cy="160" r="5" fill="#7ad7ff"/>
  <circle class="natal-banner-luz" cx="140" cy="215" r="5" fill="#ffd54a"/><circle class="natal-banner-luz" cx="185" cy="222" r="5" fill="#7ad7ff"/><circle class="natal-banner-luz" cx="232" cy="216" r="5" fill="#ff5c7a"/><circle class="natal-banner-luz" cx="268" cy="240" r="5" fill="#ffd54a"/>
</g>
<circle cx="196" cy="118" r="7" fill="#b0243a"/><circle cx="225" cy="175" r="7" fill="#e0b24a"/><circle cx="160" cy="185" r="7" fill="#b0243a"/><circle cx="210" cy="245" r="7" fill="#e0b24a"/>
<rect x="84" y="276" width="52" height="40" fill="#b0243a"/><rect x="106" y="276" width="8" height="40" fill="#e0b24a"/><rect x="84" y="292" width="52" height="8" fill="#e0b24a"/>
<rect x="262" y="286" width="44" height="30" fill="#e0b24a"/><rect x="280" y="286" width="8" height="30" fill="#b0243a"/>
<rect x="140" y="296" width="36" height="20" fill="#fffdf8"/><rect x="154" y="296" width="8" height="20" fill="#b0243a"/>
</svg>`);

export function criarTemplates(ctx) {
  const { config, modo, assets, analytics } = ctx;
  const preview = modo === 'preview';
  const url = (caminho) => `${config.basePath}${caminho}`;
  const abs = (caminho) => (config.url ? `${config.url}${config.basePath}${caminho}` : null);
  const parceiros = Object.entries(config.parceiros);

  const caminhoCategoria = (cat) => `/categoria/${cat.slug}/`;
  const caminhoProduto = (p) => `/produto/${p.slug}/`;

  const paginasMenu = [
    ...config.categorias.map((c) => ({ href: caminhoCategoria(c), nome: c.nome })),
    { href: '/natal-em-casa/', nome: 'Natal' },
    { href: '/sobre/', nome: 'Sobre' },
  ];

  // Foto do anúncio (ou própria) com a ilustração como reserva: se a foto não carregar, o site.js troca para ela.
  const midia = (p, classe, { principal = false, decorativa = false } = {}) => {
    const ilustracao = icone(p.icone || iconeDeCategoria(p.categoria.slug), 'midia__icone');
    const foto = p.foto;
    if (!foto) return h`<div class="${classe} ${classe}--arte">${ilustracao}</div>`;
    const src = foto.remota ? foto.src : url(foto.src);
    const srcset = principal && foto.grande ? bruto(` srcset="${esc(src)} 1x, ${esc(foto.grande)} 2x"`) : '';
    const carga = bruto(principal ? ' fetchpriority="high"' : ' loading="lazy"');
    const alt = decorativa ? '' : p.imagemAlt || p.nome;
    return h`<div class="${classe} ${classe}--foto" data-midia="${classe}"><img src="${src}"${srcset}${carga} decoding="async" alt="${alt}" data-foto><span class="midia__reserva">${ilustracao}</span></div>`;
  };

  const precoLinha = (p, classe = 'preco') =>
    p.preco
      ? h`<p class="${classe}">Referência: <strong>${formatarBRL(p.preco.valor)}</strong> <span>conferido em ${dataBR(p.preco.data)}; pode mudar conforme vendedor, frete e cupom.</span></p>`
      : '';

  function card(p) {
    const lojas = p.links.map((l) => l.parceiro).join(' ');
    return h`<li class="grade__item" data-ordem="${p.prioridade * 1000 + p.ordem}" data-nome="${p.nome}" data-lojas="${lojas}">
  <article class="card tom-${p.categoria.tom}">
    ${midia(p, 'card__midia', { decorativa: true })}
    <div class="card__corpo">
      <p class="card__cat">${p.categoria.nome}</p>
      <h3 class="card__titulo"><a class="card__link" href="${url(caminhoProduto(p))}">${p.nome}</a></h3>
      <p class="card__beneficio">${frase(p.resumo)}</p>
      ${p.preco ? h`<p class="card__preco">${formatarBRL(p.preco.valor)} <small>em ${dataBR(p.preco.data)}</small></p>` : ''}
      <span class="btn btn--primario btn--bloco" aria-hidden="true">Ver produto</span>
    </div>
    ${preview && !p.publicado ? h`<span class="selo selo--rascunho">Rascunho</span>` : ''}
  </article>
</li>`;
  }

  const cabecalho = (ativo) => h`<header class="topo">
  <div class="wrap topo__in">
    <a class="logo" href="${url('/')}" aria-label="${config.nome}: página inicial">${LOGO_MARCA}<span class="logo__nome">${config.nome}</span></a>
    <button class="menu-btn" type="button" aria-expanded="false" aria-controls="menu-principal">${icone('menu')}<span>Menu</span></button>
    <nav class="menu" id="menu-principal" aria-label="Principal">
      <ul>${paginasMenu.map((i) => h`<li><a href="${url(i.href)}"${i.href === ativo ? bruto(' aria-current="page"') : ''}>${i.nome}</a></li>`)}</ul>
    </nav>
  </div>
</header>`;

  const redes = Object.entries(config.redes).filter(([, valor]) => valor);

  const rodape = () => h`<footer class="rodape">
  <div class="wrap">
    <div class="rodape__grade">
      <div class="rodape__marca">
        <a class="logo logo--claro" href="${url('/')}" aria-label="${config.nome}: página inicial">${LOGO_MARCA}<span class="logo__nome">${config.nome}</span></a>
        <p>${config.slogan}</p>
      </div>
      <nav aria-label="Informações do site">
        <h2 class="rodape__titulo">O site</h2>
        <ul>
          <li><a href="${url('/sobre/')}">Sobre</a></li>
          <li><a href="${url('/transparencia/')}">Transparência e afiliados</a></li>
          ${ctx.temContato ? h`<li><a href="${url('/contato/')}">Contato</a></li>` : ''}
          <li><a href="${url('/privacidade/')}">Privacidade</a></li>
          ${analytics.provedor === 'ga4' ? h`<li><button class="rodape__botao" type="button" data-cookies="abrir">Preferências de cookies</button></li>` : ''}
        </ul>
      </nav>
      <nav aria-label="Categorias">
        <h2 class="rodape__titulo">Categorias</h2>
        <ul>${config.categorias.map((c) => h`<li><a href="${url(caminhoCategoria(c))}">${c.nome}</a></li>`)}<li><a href="${url('/natal-em-casa/')}">Natal em Casa</a></li></ul>
      </nav>
      ${redes.length
        ? h`<nav aria-label="Redes sociais"><h2 class="rodape__titulo">Siga</h2><ul>${redes.map(([id, link]) => h`<li><a href="${link}" rel="noopener" target="_blank">${NOMES_REDES[id] ?? id}</a></li>`)}</ul></nav>`
        : ''}
    </div>
    <p class="rodape__aviso">A ${config.nome} é um guia de recomendações e não vende produtos: a compra acontece nas lojas parceiras. Alguns links são de afiliado e, se você comprar por eles, podemos receber uma comissão, sem custo adicional para você. Preços e disponibilidade mudam; confira sempre no anúncio.</p>
    <p class="rodape__copy">© ${ctx.ano} ${config.nome}</p>
  </div>
</footer>`;

  const bannerCookies = () =>
    analytics.provedor === 'ga4'
      ? h`<div class="cookies" id="cookies" role="dialog" aria-labelledby="cookies-titulo" hidden>
  <p id="cookies-titulo"><strong>Cookies de análise.</strong> Usamos o Google Analytics para entender quais páginas ajudam mais. Você autoriza? <a href="${url('/privacidade/')}">Saiba mais</a></p>
  <div class="cookies__acoes">
    <button class="btn btn--primario" type="button" data-cookies="aceitar">Aceitar</button>
    <button class="btn btn--contorno" type="button" data-cookies="recusar">Recusar</button>
  </div>
</div>`
      : '';

  const atributosAnalytics = () => {
    const attrs = {
      'data-api-url': config.apiUrl || '',
      'data-an': analytics.provedor,
      'data-an-id': analytics.id,
      'data-an-src': analytics.script,
      'data-an-dominio': analytics.dominio,
    };
    return bruto(
      Object.entries(attrs)
        .filter(([, v]) => v)
        .map(([k, v]) => ` ${k}="${String(v).replace(/&/g, '&amp;').replace(/"/g, '&quot;')}"`)
        .join(''),
    );
  };

  function pagina({ titulo, descricao, caminho, corpo, ativo = '', og = 'website', imagem = null, dadosEstruturados = [], noindex = false }) {
    const tituloCompleto = caminho === '/' ? `${config.nome}: ${config.slogan}` : `${titulo} | ${config.nome}`;
    const canonica = abs(caminho);
    const semIndexar = noindex || preview;
    return h`<!doctype html>
<html lang="${config.idioma}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${tituloCompleto}</title>
<meta name="description" content="${descricao}">
${semIndexar ? bruto('<meta name="robots" content="noindex, nofollow">') : ''}
${canonica ? h`<link rel="canonical" href="${canonica}">` : ''}
<meta property="og:type" content="${og}">
<meta property="og:locale" content="pt_BR">
<meta property="og:site_name" content="${config.nome}">
<meta property="og:title" content="${tituloCompleto}">
<meta property="og:description" content="${descricao}">
${canonica ? h`<meta property="og:url" content="${canonica}">` : ''}
${config.url ? h`<meta property="og:image" content="${imagem || abs('/og-casa-resolvida.png')}"><meta property="og:image:alt" content="${tituloCompleto}"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">` : ''}
<meta name="twitter:card" content="${config.url ? 'summary_large_image' : 'summary'}">
<meta name="theme-color" content="#1e3d33">
<link rel="icon" href="${url('/favicon.svg')}" type="image/svg+xml">
<link rel="stylesheet" href="${url(assets.css)}">
<noscript><style>.menu-btn{display:none!important}.menu{display:block!important}</style></noscript>
${dadosEstruturados.map(jsonLd)}
</head>
<body${atributosAnalytics()}>
<a class="pular" href="#conteudo">Ir para o conteúdo</a>
${preview ? bruto('<div class="faixa-previa" role="status"><strong>Pré-visualização.</strong> Esta versão mostra rascunhos e não deve ser publicada. Para gerar o site publicável, rode <code>npm run build</code>.</div>') : ''}
<div class="faixa-natal"><span>${icone('natal')}Natal em Casa: 100 ideias para decorar</span><a href="${url('/natal-em-casa/#catalogo-natal')}">Ver coleção ${icone('seta')}</a></div>
${cabecalho(ativo)}
<main id="conteudo" tabindex="-1">
${corpo}
</main>
${rodape()}
${bannerCookies()}
<script src="${url(assets.js)}" defer></script>
</body>
</html>
`;
  }

  const migalhas = (itens) => h`<nav class="migalhas" aria-label="Você está em"><div class="wrap"><ol>${itens.map((i, n) =>
    n === itens.length - 1 ? h`<li aria-current="page">${i.nome}</li>` : h`<li><a href="${url(i.href)}">${i.nome}</a></li>`,
  )}</ol></div></nav>`;

  const listaMigalhas = (itens) => ({
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: itens.map((i, n) => ({
      '@type': 'ListItem',
      position: n + 1,
      name: i.nome,
      ...(abs(i.href) ? { item: abs(i.href) } : {}),
    })),
  });

  // ---------- Início ----------
  function inicio() {
    const problemas = intercalarPorCategoria(ctx.produtos.filter((p) => p.pergunta), 6);
    const contagem = (cat) => ctx.produtos.filter((p) => p.categoria.slug === cat.slug).length;
    const natalDestaques = ['NT001', 'NT021', 'NT031', 'NT047', 'NT056', 'NT061']
      .map((id) => ctx.produtosNatal.find((produto) => produto.id === id))
      .filter((produto) => produto?.imagemUrl && !produto.linkEmRevisao);
    const categoriasNatal = [...new Set(ctx.produtosNatal.map((produto) => produto.categoria))];

    const corpo = h`
<section class="hero">
  <div class="wrap hero__in">
    <div class="hero__texto">
      <p class="eyebrow">Orientação prática para o dia a dia</p>
      <h1>O que está dando trabalho na sua casa?</h1>
      <p class="hero__sub">Encontre ideias para entender problemas e cuidar melhor dos espaços.</p>
      <p class="hero__explica">Escolha uma situação para conhecer soluções possíveis, o que observar e quando é melhor chamar um profissional. Quando um produto pode ajudar, mostramos opções nas lojas parceiras.</p>
      <p><a class="btn btn--primario btn--grande" href="#problemas">Ver problemas comuns</a></p>
      <p><a class="btn btn--contorno" href="#destaques">Conhecer soluções recomendadas</a></p>
    </div>
    <div class="hero__visual">${ILUSTRACAO_HERO}</div>
  </div>
</section>

<section class="secao natal-destaque" aria-labelledby="t-natal">
  <div class="wrap">
    <div class="natal-destaque__in">
      <div class="natal-destaque__texto">
        <span class="natal-destaque__tag">Especial de fim de ano</span>
        <h2 id="t-natal">O Natal da sua casa começa aqui.</h2>
        <p class="secao__sub">Árvore, luzes, mesa de ceia, portas e jardim. Explore 100 tipos de produtos para pesquisar no Mercado Livre e veja 6 destaques abaixo.</p>
        <a class="btn natal-destaque__cta" href="${url('/natal-em-casa/#catalogo-natal')}">Ver a coleção de Natal ${icone('seta')}</a>
      </div>
      ${ILUSTRACAO_NATAL_BANNER}
    </div>
    <section class="natal-home-estilos" aria-labelledby="t-estilos-home">
      <h3 id="t-estilos-home">Inspirações de estilo</h3>
      <p>Ideias visuais para começar — não são filtros de produtos.</p>
      <div class="natal-home-estilos__lista">
        <a class="natal-home-estilo natal-home-estilo--tradicional" href="${url('/natal-em-casa/#catalogo-natal')}"><strong>Tradicional</strong><span>Vermelho e verde</span></a>
        <a class="natal-home-estilo natal-home-estilo--elegante" href="${url('/natal-em-casa/#catalogo-natal')}"><strong>Elegante</strong><span>Branco e dourado</span></a>
        <a class="natal-home-estilo natal-home-estilo--rustico" href="${url('/natal-em-casa/#catalogo-natal')}"><strong>Rústico</strong><span>Madeira e pinhas</span></a>
        <a class="natal-home-estilo natal-home-estilo--divertido" href="${url('/natal-em-casa/#catalogo-natal')}"><strong>Divertido</strong><span>Cores e personagens</span></a>
      </div>
    </section>
    <div class="natal-destaque__catalogo">
      <h3 id="t-produtos-natal-home">Produtos de Natal em destaque</h3>
      <ul class="natal-destaque__produtos" aria-labelledby="t-produtos-natal-home">
        ${natalDestaques.map((produto) => h`<li class="natal-destaque__produto">
          <a href="${produto.affiliateUrl}" target="_blank" rel="sponsored nofollow noopener" data-parceiro="mercadolivre" data-produto="${produto.id}" data-nome="${produto.nome}" data-categoria="${produto.categoria}" data-posicao="home-natal">
            <div class="natal-produto__midia"><img class="natal-produto__foto" src="${produto.imagemUrl}" alt="${produto.nome}" loading="lazy" decoding="async" referrerpolicy="no-referrer" data-natal-foto></div>
            <span class="natal-destaque__produto-nome">${produto.nome}</span>
            <span class="natal-destaque__produto-acao">Ver no Mercado Livre ${icone('externo')}</span>
          </a>
        </li>`)}
      </ul>
      <div class="natal-destaque__acoes">
        <a class="btn btn--primario" href="${url('/natal-em-casa/#catalogo-natal')}">Ver todos os 100 produtos ${icone('seta')}</a>
        <a class="btn btn--contorno" href="#categorias">Produtos para casa ${icone('seta')}</a>
      </div>
      <nav class="natal-destaque__categorias" aria-label="Categorias de produtos de Natal">
        <p class="natal-destaque__categorias-titulo">Ou explore o Natal por categoria:</p>
        <ul class="natal-destaque__categorias-lista">${categoriasNatal.map((categoria) => {
          const idCategoria = `natal-cat-${slugify(categoria)}`;
          return h`<li><a class="natal-destaque__categoria" href="${url(`/natal-em-casa/#${idCategoria}`)}">${categoria}</a></li>`;
        })}</ul>
      </nav>
    </div>
  </div>
</section>

<section class="secao" id="problemas" aria-labelledby="t-problemas">
  <div class="wrap">
    <p class="eyebrow">Por problema</p>
    <h2 id="t-problemas">O que você quer resolver?</h2>
    <p class="secao__sub">Escolha uma situação para entender o problema, conhecer soluções possíveis e saber o que observar antes de comprar.</p>
    ${problemas.length
      ? h`<ul class="problemas">${problemas.map((p) => h`<li><a class="problema tom-${p.categoria.tom}" href="${url(caminhoProduto(p))}">
      <span class="problema__q">${p.pergunta}</span>
      <span class="problema__a">${icone('seta')} ${p.nome}</span>
    </a></li>`)}</ul>`
      : h`<p class="vazio">Estamos preparando mais temas. Enquanto isso, explore as categorias abaixo.</p>`}
  </div>
</section>

<section class="secao secao--alt" id="categorias" aria-labelledby="t-categorias">
  <div class="wrap">
    <p class="eyebrow">Por ambiente</p>
    <h2 id="t-categorias">Explore por ambiente</h2>
    <p class="secao__sub">Veja ideias e produtos organizados por cômodo e necessidade.</p>
    <ul class="cats">${config.categorias.map((c) => {
      const n = contagem(c);
      return h`<li><a class="cat tom-${c.tom}" href="${url(caminhoCategoria(c))}">
        <span class="cat__icone">${icone(iconeDeCategoria(c.slug), 'cat__svg')}</span>
        <span class="cat__nome">${c.nome}</span>
        <span class="cat__desc">${c.descricao}</span>
        <span class="cat__acao">${n ? `${n} ${n === 1 ? 'solução' : 'soluções'} · ` : ''}Explorar categoria ${icone('seta')}</span>
      </a></li>`;
    })}</ul>
  </div>
</section>

<section class="secao secao--alt" id="como-funciona" aria-labelledby="t-como">
  <div class="wrap">
    <p class="eyebrow">Guia da solução</p>
    <h2 id="t-como">Entenda, avalie e escolha com cuidado</h2>
    <ol class="passos">
      <li><span class="passo__icone">${icone('busca')}</span><h3>Descreva o problema</h3><p>Observe o que acontece, onde e quando. Se houver risco elétrico, gás ou estrutural, interrompa o uso e procure um profissional.</p></li>
      <li><span class="passo__icone">${icone('lista-check')}</span><h3>Faça uma checagem básica</h3><p>Confira medidas, materiais e compatibilidade antes de decidir. Nem todo problema exige um produto novo.</p></li>
      <li><span class="passo__icone">${icone('carrinho-compras')}</span><h3>Considere as alternativas</h3><p>Avalie reparar, adaptar ou comprar. Se um produto fizer sentido, compare as opções recomendadas e as condições no anúncio.</p></li>
    </ol>
    <p class="secao__nota">Alguns links são de afiliado: podemos receber uma comissão se você comprar, sem custo adicional para você. <a href="${url('/transparencia/')}">Saiba mais</a></p>
  </div>
</section>

<section class="secao" id="destaques" aria-labelledby="t-destaques">
  <div class="wrap">
    <p class="eyebrow">Produtos recomendados</p>
    <h2 id="t-destaques">Soluções para problemas do dia a dia</h2>
    <p class="secao__sub">Uma seleção ligada às situações acima. Leia os guias para avaliar medidas, compatibilidade e pontos de atenção.</p>
    ${problemas.length
      ? h`<ul class="grade">${problemas.map(card)}</ul>`
      : h`<p class="vazio">Estamos preparando novas soluções. Explore as categorias para ver o catálogo disponível.</p>`}
  </div>
</section>`;

    return pagina({
      titulo: config.nome,
      descricao: config.descricao,
      caminho: '/',
      corpo,
      dadosEstruturados: [
        { '@context': 'https://schema.org', '@type': 'WebSite', name: config.nome, description: config.descricao, inLanguage: config.idioma, ...(abs('/') ? { url: abs('/') } : {}) },
        ...(abs('/')
          ? [{ '@context': 'https://schema.org', '@type': 'Organization', name: config.nome, url: abs('/'), description: config.descricao, ...(redes.length ? { sameAs: redes.map(([, link]) => link) } : {}) }]
          : []),
      ],
    });
  }

  // ---------- Especial de Natal ----------
  function natal() {
    const grupos = new Map();
    const semImagem = ctx.produtosNatal.filter((produto) => !produto.imagemUrl).length;
    for (const produto of ctx.produtosNatal) {
      if (!grupos.has(produto.categoria)) grupos.set(produto.categoria, []);
      grupos.get(produto.categoria).push(produto);
    }

    const corpo = h`
${migalhas([{ href: '/', nome: 'Início' }, { href: '/natal-em-casa/', nome: 'Natal em Casa' }])}
<header class="pagina-topo natal-topo">
  <div class="wrap natal-topo__in">
    <div>
      <p class="eyebrow">Especial de fim de ano</p>
      <h1>Natal em Casa: o Natal começa em cada cantinho.</h1>
      <p class="lede">Não sabe por onde começar? Escolha um ambiente, encontre ideias e pesquise opções para montar uma decoração com a sua cara.</p>
      <a class="btn btn--primario btn--grande" href="#catalogo-natal">Explorar os 100 produtos ${icone('seta')}</a>
    </div>
    <div class="natal-topo__arte" aria-hidden="true">${icone('natal', 'natal-topo__icone')}</div>
  </div>
</header>
<section class="secao" aria-labelledby="t-estilos">
  <div class="wrap">
    <p class="eyebrow">Inspire-se</p>
    <h2 id="t-estilos">Inspirações de estilo (não aplicam filtros)</h2>
    <div class="natal-estilos">
      <article class="natal-estilo natal-estilo--tradicional"><h3>Tradicional</h3><p>Vermelho e verde</p></article>
      <article class="natal-estilo natal-estilo--elegante"><h3>Elegante</h3><p>Branco e dourado</p></article>
      <article class="natal-estilo natal-estilo--rustico"><h3>Rústico</h3><p>Madeira e pinhas</p></article>
      <article class="natal-estilo natal-estilo--divertido"><h3>Divertido</h3><p>Cores e personagens</p></article>
    </div>
  </div>
</section>
<section class="secao secao--alt" id="catalogo-natal" aria-labelledby="t-catalogo-natal">
  <div class="wrap">
    <p class="eyebrow">Mapa de pesquisa</p>
    <h2 id="t-catalogo-natal">100 ideias para pesquisar no Mercado Livre</h2>
    <p class="secao__sub">São tipos de produto para ajudar na pesquisa, não anúncios individuais validados. Confira vendedor, avaliações, país de envio, prazo, preço, estoque e especificações antes de comprar.</p>
    ${[...grupos.entries()].map(([nome, produtos]) => h`<section class="natal-grupo" id="natal-cat-${slugify(nome)}" aria-label="${nome}">
      <h3>${nome}</h3>
      <ul class="natal-produtos">${produtos.map((produto) => h`<li class="natal-produto">
        <div class="natal-produto__midia">
          ${produto.imagemUrl
            ? h`<img class="natal-produto__foto" src="${produto.imagemUrl}" alt="${produto.nome}" loading="lazy" decoding="async" referrerpolicy="no-referrer" data-natal-foto>`
            : h`<span class="natal-produto__sem-foto" role="img" aria-label="Foto do produto indisponível">${icone('natal')}<span>Foto indisponível</span></span>`}
        </div>
        <div class="natal-produto__texto">
          <span class="natal-produto__numero">${produto.id.replace('NT', '')}</span>
          <span class="natal-produto__nome">${produto.nome}</span>
        </div>
        ${produto.linkEmRevisao
          ? h`<a href="${produto.buscaUrl}" target="_blank" rel="noopener noreferrer" data-link-revisao="true" data-posicao="natal">Pesquisar no Mercado Livre ${icone('externo')}<span class="sr"> (abre em nova aba; link afiliado em revisão)</span></a>`
          : h`<a href="${produto.affiliateUrl}" target="_blank" rel="sponsored nofollow noopener" data-parceiro="mercadolivre" data-produto="${produto.id}" data-nome="${produto.nome}" data-categoria="${produto.categoria}" data-posicao="natal">Ver no Mercado Livre ${icone('externo')}<span class="sr"> (abre em nova aba)</span></a>`}
      </li>`)}</ul>
    </section>`)}
    <p class="secao__nota">As fotos mostram anúncios reais encontrados pelos links e servem como referência visual; resultado, preço e disponibilidade podem mudar. ${semImagem ? h`${semImagem} ${semImagem === 1 ? 'produto ainda não tem' : 'produtos ainda não têm'} foto de anúncio específica.` : ''} Alguns itens usam busca direta enquanto a foto ou o link afiliado específico é conferido; buscas diretas não geram comissão. Confira país de envio e data estimada de entrega no anúncio; não é possível confirmar o prazo apenas pela foto. Os links afiliados podem abrir primeiro o Perfil Social Casa Resolvida; nesse caso, toque em “Ir para produto” para acessar o anúncio. Para iluminação, confirme tensão e uso interno/externo; não presuma resistência à chuva.</p>
  </div>
</section>
<section class="secao" aria-labelledby="t-transparencia-natal">
  <div class="wrap natal-nota">
    ${icone('info')}
    <p id="t-transparencia-natal"><strong>Transparência:</strong> a compra acontece no marketplace. Alguns links podem gerar comissão para o site, sem custo adicional. Preços, estoque e prazos podem mudar; confira os detalhes no anúncio.</p>
  </div>
</section>`;

    return pagina({
      titulo: 'Natal em Casa: ideias e produtos para decorar',
      descricao: 'Explore ideias de decoração de Natal por ambiente e estilo e pesquise 100 tipos de produtos no Mercado Livre.',
      caminho: '/natal-em-casa/',
      ativo: '/natal-em-casa/',
      corpo,
      og: 'website',
      imagem: abs('/og-natal.png'),
    });
  }

  // ---------- Categoria ----------
  function categoria(cat) {
    const lista = ordenar(ctx.produtos.filter((p) => p.categoria.slug === cat.slug));
    const lojasPresentes = parceiros.filter(([id]) => lista.some((p) => p.links.some((l) => l.parceiro === id)));
    const filtrarPorLoja = lojasPresentes.length > 0 && lista.some((p) => lojasPresentes.some(([id]) => !p.links.some((l) => l.parceiro === id)));
    const ordenavel = lista.length >= 4;
    const outras = config.categorias.filter((c) => c.slug !== cat.slug);
    const itens = [
      { href: '/', nome: 'Início' },
      { href: caminhoCategoria(cat), nome: cat.nome },
    ];

    const corpo = h`
${migalhas(itens)}
<header class="pagina-topo tom-${cat.tom}">
  <div class="wrap">
    <p class="eyebrow">Categoria</p>
    <h1>${cat.nome}</h1>
    <p class="lede">${cat.intro}</p>
  </div>
</header>
<section class="secao" aria-labelledby="t-lista">
  <div class="wrap">
    <h2 class="sr" id="t-lista">Soluções em ${cat.nome}</h2>
    ${lista.length
      ? h`${ordenavel || filtrarPorLoja
          ? h`<div class="barra" data-barra hidden>
      ${ordenavel ? h`<label class="barra__campo">Ordenar por <select data-ordenar><option value="recomendados">Recomendados</option><option value="az">Nome (A–Z)</option></select></label>` : ''}
      ${filtrarPorLoja ? h`<label class="barra__campo">Loja <select data-loja><option value="">Todas</option>${lojasPresentes.map(([id, info]) => h`<option value="${id}">${info.nome}</option>`)}</select></label>` : ''}
      <p class="barra__contagem" data-contagem aria-live="polite"></p>
    </div>`
          : ''}
    <ul class="grade" data-lista>${lista.map(card)}</ul>
    <p class="vazio" data-vazio hidden>Não há soluções disponíveis nesta loja. Selecione “Todas” para ver todas as opções.</p>`
      : h`<p class="vazio">Ainda estamos selecionando soluções para esta categoria. Volte em breve ou explore as outras.</p>`}
    <div class="outras">
      <h2>Veja também</h2>
      <ul class="outras__lista">${outras.map((c) => h`<li><a class="btn btn--contorno" href="${url(caminhoCategoria(c))}">${c.nome}</a></li>`)}</ul>
    </div>
  </div>
</section>`;

    return pagina({
      titulo: `${cat.nome}: soluções para a casa`,
      descricao: truncar(cat.intro),
      caminho: caminhoCategoria(cat),
      ativo: caminhoCategoria(cat),
      corpo,
      dadosEstruturados: [
        listaMigalhas(itens),
        ...(abs(caminhoCategoria(cat)) && lista.length
          ? [
              {
                '@context': 'https://schema.org',
                '@type': 'CollectionPage',
                name: `${cat.nome}: soluções para a casa`,
                description: cat.intro,
                url: abs(caminhoCategoria(cat)),
                mainEntity: {
                  '@type': 'ItemList',
                  itemListElement: lista.map((p, i) => ({ '@type': 'ListItem', position: i + 1, url: abs(caminhoProduto(p)), name: p.nome })),
                },
              },
            ]
          : []),
      ],
    });
  }

  // ---------- Produto ----------
  function painelEditor(p) {
    const linhas = parceiros.map(([id, info]) => {
      const ok = p.links.find((l) => l.parceiro === id);
      const inv = p.linksInvalidos.find((l) => l.parceiro === id);
      if (ok) return { classe: 'ok', texto: `Link ${info.nome}: válido` };
      if (inv) return { classe: 'erro', texto: `Link ${info.nome} inválido: ${inv.erros.join('; ')}` };
      return { classe: 'falta', texto: `Link ${info.nome}: pendente (cole o link no painel ou preencha "${COLUNA_DO_LINK[id] ?? id}" na planilha)` };
    });
    linhas.push(
      p.camposFaltando.length
        ? { classe: 'falta', texto: `Conteúdo editorial incompleto: faltam ${p.camposFaltando.join(', ')}` }
        : { classe: 'ok', texto: 'Conteúdo editorial completo' },
    );
    linhas.push(p.preco ? { classe: 'ok', texto: 'Preço será exibido (com data de conferência)' } : { classe: 'neutro', texto: 'Preço não exibido' });
    if (p.foto && !p.foto.remota) linhas.push({ classe: 'ok', texto: 'Foto própria (conteudo/imagens) em uso' });
    else if (p.foto) {
      linhas.push({
        classe: 'ok',
        texto: p.anuncio.titulo
          ? `Foto do anúncio no ${p.anuncio.nome} (lida em ${dataBR(p.anuncio.verificadoEm)}): “${p.anuncio.titulo}”`
          : `Foto informada pelo link da foto, no painel (lida em ${dataBR(p.anuncio.verificadoEm)})`,
      });
    } else if (p.links.length) linhas.push({ classe: 'falta', texto: `Sem foto: cole o link da foto no painel, rode "npm run anuncios" ou coloque conteudo/imagens/${p.id}.webp` });
    return h`<aside class="editor" aria-label="Painel do editor (aparece só na pré-visualização)">
  <p class="editor__titulo">${p.publicado ? 'Produto publicado' : 'Rascunho'} · status “${p.status}” · linha ${p.linha} da planilha</p>
  <ul>${linhas.map((l) => h`<li class="editor__${l.classe}">${l.texto}</li>`)}</ul>
  <p class="editor__busca">Buscas de referência (<strong>não são links de afiliado</strong>):
    ${parceiros.map(([id, info]) => (p.buscas[id] ? h`<a href="${p.buscas[id]}" target="_blank" rel="noopener noreferrer">${info.nome}</a> ` : ''))}</p>
</aside>`;
  }

  // data-posicao permite comparar nos relatórios qual posição do botão gera mais cliques.
  const botoes = (p, posicao) =>
    p.links.map(
      (l) =>
        h`<a class="btn btn--parceiro" href="${l.url}" target="_blank" rel="sponsored nofollow noopener" data-parceiro="${l.parceiro}" data-produto="${p.id}" data-nome="${p.nome}" data-categoria="${p.categoria.nome}" data-posicao="${posicao}">${l.botao} ${icone('externo')}<span class="sr"> (abre em nova aba)</span></a>`,
    );

  // Botão no meio do texto, depois do "o que observar": o leitor já sabe o que conferir. Some no desktop, onde a caixa lateral fica sempre visível.
  function ctaMeio(p) {
    if (!p.links.length) return '';
    return h`<aside class="cta-meio" aria-label="Onde comprar">
      <p class="cta-meio__texto"><strong>Já sabe o que conferir?</strong> Veja as opções deste produto na loja parceira.</p>
      <div class="cta-meio__botoes">${botoes(p, 'meio')}</div>
      <p class="cta-meio__aviso">Link de afiliado: podemos receber uma comissão se você comprar, sem custo adicional para você. <a href="${url('/transparencia/')}">Saiba mais</a></p>
    </aside>`;
  }

  function blocoCompra(p) {
    const n = p.links.length;
    return h`<section class="compra" id="comprar" aria-labelledby="t-comprar">
  <h2 id="t-comprar">Onde comprar</h2>
  <p>Escolha a loja parceira para ver as opções deste tipo de produto. O link abre em uma nova aba.</p>
  <div class="compra__botoes">
    ${botoes(p, 'caixa')}
    ${preview
      ? p.linksPendentes.map((id) => h`<span class="btn btn--desativado" aria-disabled="true">${config.parceiros[id].nome}: link de afiliado pendente</span>`)
      : ''}
  </div>
  ${precoLinha(p, 'preco preco--compra')}
  ${n
    ? h`<p class="compra__aviso"><strong>Transparência:</strong> Podemos receber uma comissão se você comprar ${n > 1 ? 'por estes links' : 'por este link'}, sem custo adicional para você. <a href="${url('/transparencia/')}">Saiba mais</a></p>`
    : ''}
  <p class="compra__aviso">Preços e disponibilidade mudam e variam por vendedor. Confira medidas, material e condições no anúncio antes de comprar.</p>
</section>`;
  }

  function produto(p) {
    const cat = p.categoria;
    const itens = [
      { href: '/', nome: 'Início' },
      { href: caminhoCategoria(cat), nome: cat.nome },
      { href: caminhoProduto(p), nome: p.nome },
    ];
    const outros = relacionados(p, ctx.produtos, 3);
    const semConteudo = !p.problema && !p.solucao;

    const corpo = h`
${migalhas(itens)}
<article class="produto">
  <header class="produto__topo tom-${cat.tom}">
    <div class="wrap produto__topo-in">
      <figure class="produto__figura">
        ${midia(p, 'produto__midia', { principal: true })}
        ${p.foto?.origem ? h`<figcaption class="produto__credito">Foto do anúncio no ${p.foto.origem}</figcaption>` : ''}
      </figure>
      <div class="produto__intro">
        <p class="eyebrow"><a href="${url(caminhoCategoria(cat))}">${cat.nome}</a></p>
        <h1>${p.titulo}</h1>
        <p class="lede">${frase(p.resumo)}</p>
        ${precoLinha(p)}
        ${p.links.length ? h`<p><a class="link-ancora" href="#comprar">Ver onde comprar ${icone('seta')}</a></p>` : ''}
      </div>
    </div>
  </header>
  <div class="wrap produto__corpo">
    <div class="produto__texto">
    ${preview ? painelEditor(p) : ''}
    ${semConteudo
      ? h`<p class="vazio">O conteúdo desta página ainda está sendo escrito.</p>`
      : h`<section class="bloco" aria-labelledby="t-problema">
      <h2 id="t-problema"><span class="bloco__icone">${icone('info')}</span>O problema</h2>
      <p>${p.problema}</p>
    </section>
    <section class="bloco" aria-labelledby="t-solucao">
      <h2 id="t-solucao"><span class="bloco__icone">${icone('lampada')}</span>A solução</h2>
      <p>${p.solucao}</p>
    </section>
    <section class="bloco" aria-labelledby="t-observar">
      <h2 id="t-observar"><span class="bloco__icone">${icone('regua')}</span>O que observar antes de comprar</h2>
      <ul class="checklist">${p.observar.map((o) => h`<li>${icone('check', 'ic ic--check')}<span>${o}</span></li>`)}</ul>
    </section>
    ${ctaMeio(p)}
    <section class="bloco" aria-labelledby="t-quem">
      <h2 id="t-quem"><span class="bloco__icone">${icone('pessoas')}</span>Para quem pode valer a pena</h2>
      <p>${p.paraQuem}</p>
    </section>
    <section class="bloco bloco--atencao" aria-labelledby="t-atencao">
      <h2 id="t-atencao"><span class="bloco__icone">${icone('alerta')}</span>Pontos de atenção</h2>
      <p>${p.atencao}</p>
    </section>`}
    </div>
    ${blocoCompra(p)}
  </div>
  ${outros.length
    ? h`<section class="secao secao--alt" aria-labelledby="t-relacionados">
    <div class="wrap">
      <h2 id="t-relacionados">Mais soluções em ${cat.nome}</h2>
      <ul class="grade">${outros.map(card)}</ul>
    </div>
  </section>`
    : ''}
</article>`;

    const imagemAbs = p.foto ? (p.foto.remota ? (p.foto.grande ?? p.foto.src) : abs(p.foto.src)) : null;
    return pagina({
      titulo: p.titulo,
      descricao: truncar(`${frase(p.resumo)} ${p.solucao}`),
      caminho: caminhoProduto(p),
      ativo: caminhoCategoria(cat),
      corpo,
      og: 'article',
      imagem: imagemAbs,
      dadosEstruturados: [listaMigalhas(itens)],
    });
  }

  // ---------- Páginas de texto ----------
  function texto(doc) {
    const corpo = h`
${migalhas([{ href: '/', nome: 'Início' }, { href: `/${doc.slug}/`, nome: doc.titulo }])}
<section class="texto">
  <div class="wrap wrap--estreito">
    <h1>${doc.titulo}</h1>
    <div class="prosa">${bruto(doc.html)}</div>
    ${doc.slug === 'contato' && redes.length
      ? h`<p class="prosa">Você também nos encontra em: ${redes.map(([id, link], i) => h`${i ? ', ' : ''}<a href="${link}" rel="noopener" target="_blank">${NOMES_REDES[id] ?? id}</a>`)}.</p>`
      : ''}
  </div>
</section>`;
    return pagina({
      titulo: doc.titulo,
      descricao: doc.descricao,
      caminho: `/${doc.slug}/`,
      ativo: `/${doc.slug}/`,
      corpo,
    });
  }

  function erro404() {
    const corpo = h`
<section class="texto">
  <div class="wrap wrap--estreito">
    <p class="eyebrow">Erro 404</p>
    <h1>Página não encontrada</h1>
    <p class="lede">Esse endereço não existe ou mudou de lugar. Que tal começar por uma categoria?</p>
    <ul class="outras__lista">${config.categorias.map((c) => h`<li><a class="btn btn--primario" href="${url(caminhoCategoria(c))}">${c.nome}</a></li>`)}</ul>
    <p><a href="${url('/')}">Voltar para o início</a></p>
  </div>
</section>`;
    return pagina({ titulo: 'Página não encontrada', descricao: 'A página que você procurou não foi encontrada.', caminho: '/404.html', corpo, noindex: true });
  }

  return { inicio, categoria, produto, texto, natal, erro404, caminhoProduto, caminhoCategoria };
}
