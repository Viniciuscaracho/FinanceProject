// Kit de Pins: para cada produto publicado, o texto, o link e o prompt da imagem para criar o Pin no Pinterest.
// Cada Pin aponta para a página do produto no site (onde estão o texto completo e o aviso de afiliado).
//   npm run pins                                   -> grava dados/pins.md
//   npm run pins -- --url https://meusite.com.br   -> usa este endereço no lugar do "url" do site.config.json
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ErroDeBuild, carregarCatalogo } from './build.mjs';
import { intercalarPorCategoria } from './catalogo.mjs';
import { dataBR, executadoDiretamente, truncar } from './util.mjs';

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), '..');
export const ARQUIVO_PINS = 'dados/pins.md';
const LIMITE_TITULO = 100;
const LIMITE_DESCRICAO = 500;
const AVISO_AFILIADO = 'Alguns links do nosso site são de afiliado.';
const URL_DE_EXEMPLO = 'https://SEU-DOMINIO.com.br';
const PRIORIDADES = { 1: 'Alta', 2: 'Média', 3: 'Baixa' };
const CENAS = {
  organizacao: 'um cômodo de casa real, arrumado e bem iluminado',
  cozinha: 'uma cozinha pequena, limpa e bem iluminada',
  lavanderia: 'uma lavanderia pequena e organizada',
  manutencao: 'uma bancada ou parede de casa durante um pequeno reparo caseiro',
};
const CENA_PADRAO = 'um ambiente de casa real, arrumado e bem iluminado';
const CERCA = '```';

const comPonto = (t) => (/[.!?…]$/.test(t) ? t : `${t}.`);
const primeiraMinuscula = (t) => t.charAt(0).toLowerCase() + t.slice(1);

export const tituloDoPin = (p) => truncar(p.titulo, LIMITE_TITULO);

export function descricaoDoPin(p) {
  const abertura = p.pergunta || comPonto(p.resumo);
  const corpo = [abertura, comPonto(p.solucao), 'Veja o que conferir antes de comprar e para quem vale a pena.'].join(' ');
  return `${truncar(corpo, LIMITE_DESCRICAO - AVISO_AFILIADO.length - 1)} ${AVISO_AFILIADO}`;
}

// A UTM faz o Pinterest aparecer como origem de tráfego nos relatórios de visitas.
export function linkDoPin(p, base) {
  const utm = new URLSearchParams({ utm_source: 'pinterest', utm_medium: 'social', utm_campaign: p.categoria.slug, utm_content: p.id });
  return `${base}/produto/${p.slug}/?${utm}`;
}

export function palavrasChave(p) {
  const candidatas = [p.termoBusca, p.nome, p.pergunta.replace(/[?!.]+$/, ''), p.categoria.quadro || p.categoria.nome];
  return [...new Set(candidatas.map((t) => String(t ?? '').trim().toLowerCase()).filter(Boolean))].slice(0, 6);
}

export const textoAlternativo = (p) => truncar(`${p.nome}: ${primeiraMinuscula(comPonto(p.resumo))}`, LIMITE_DESCRICAO);

export function promptDaImagem(p) {
  const cena = CENAS[p.categoria.slug] ?? CENA_PADRAO;
  return [
    `Crie uma foto realista na vertical (proporção 2:3, 1000 x 1500 px) de ${cena}, mostrando em uso o produto da imagem de referência (${p.nome}): ${primeiraMinuscula(comPonto(p.resumo))}`,
    'Mantenha o produto idêntico ao da referência: mesmo formato, cor, tamanho, material e número de peças, sem inventar funções nem acessórios.',
    'Luz natural suave, ambiente real e arrumado, cores calmas (verde sálvia, off-white e madeira clara) e foco no produto.',
    'Sem texto, sem logotipos, sem marcas visíveis e sem rostos. Deixe um espaço livre na parte de cima para colocar um título depois.',
  ].join(' ');
}

/** Um Pin por produto; a ordem alterna categorias e começa pelos de prioridade alta. */
export function montarPins(produtos, { base }) {
  return intercalarPorCategoria(produtos, produtos.length).map((p, i) => ({
    ordem: i + 1,
    id: p.id,
    nome: p.nome,
    categoria: p.categoria.nome,
    quadro: p.categoria.quadro || p.categoria.nome,
    prioridade: PRIORIDADES[p.prioridade] ?? 'Média',
    anuncio: p.anuncio?.titulo ?? null,
    fotoReferencia: p.foto?.remota ? (p.foto.grande ?? p.foto.src) : null,
    titulo: tituloDoPin(p),
    descricao: descricaoDoPin(p),
    link: linkDoPin(p, base),
    palavrasChave: palavrasChave(p),
    alt: textoAlternativo(p),
    prompt: promptDaImagem(p),
  }));
}

const campo = (rotulo, texto) => `**${rotulo}**\n\n${CERCA}text\n${texto}\n${CERCA}\n`;

function blocoDoPin(pin) {
  const referencia = pin.fotoReferencia
    ? `Foto de referência${pin.anuncio ? ` (anúncio: ${pin.anuncio})` : ''}: ${pin.fotoReferencia}`
    : 'Foto de referência: ainda não lida (rode `npm run anuncios`).';
  return [
    `### ${pin.ordem}. ${pin.nome} (${pin.id})`,
    '',
    `Quadro: **${pin.quadro}** · Categoria: ${pin.categoria} · Prioridade: ${pin.prioridade}`,
    '',
    referencia,
    '',
    campo(`Título (${pin.titulo.length}/${LIMITE_TITULO})`, pin.titulo),
    campo(`Descrição (${pin.descricao.length}/${LIMITE_DESCRICAO})`, pin.descricao),
    campo('Link do Pin', pin.link),
    campo('Palavras-chave', pin.palavrasChave.join(', ')),
    campo('Texto alternativo da imagem', pin.alt),
    campo('Prompt da imagem (Gemini)', pin.prompt),
  ].join('\n');
}

export function renderizarKit(pins, { nome, geradoEm, urlDeExemplo = false }) {
  const quadros = [...new Set(pins.map((p) => p.quadro))];
  const partes = [
    `# Kit de Pins — ${nome}`,
    '',
    `Gerado em ${dataBR(geradoEm)} para ${pins.length} produtos publicados. Cada Pin leva para a **página do produto no site**, onde estão o texto completo e o aviso de afiliado. O link já traz UTM (\`utm_source=pinterest\`), então o Pinterest aparece como origem nos relatórios de visitas.`,
    '',
  ];
  if (urlDeExemplo) {
    partes.push(
      `> **Atenção:** o endereço do site ainda não está configurado, então os links abaixo usam \`${URL_DE_EXEMPLO}\`. Defina \`url\` no site.config.json (ou rode \`npm run pins -- --url https://seu-dominio\`) e gere o kit de novo antes de publicar.`,
      '',
    );
  }
  partes.push(
    '## Roteiro de cada Pin',
    '',
    '1. **Escolha o produto.** A ordem abaixo alterna as categorias e começa pelos de prioridade alta.',
    '2. **Valide o interesse.** Pesquise as palavras-chave no Pinterest e no [Pinterest Trends](https://trends.pinterest.com/). Se quiser, confira também as buscas em alta do Mercado Livre.',
    '3. **Gere a imagem.** Baixe a foto de referência, anexe no Gemini e cole o prompt. A imagem deve ser vertical (2:3).',
    '4. **Confira a imagem.** Ela precisa continuar fiel ao produto: formato, cor, tamanho e funções. Refaça se a IA inventou alguma coisa.',
    '5. **Crie o Pin.** Suba a imagem e preencha título, descrição, link, texto alternativo e quadro com o texto do bloco.',
    '6. **Acompanhe.** No relatório de visitas, filtre a origem `pinterest` e compare os produtos pelo `utm_content`.',
    '',
    `Quadros sugeridos: ${quadros.map((q) => `**${q}**`).join(', ')}.`,
    '',
    '## Cuidados',
    '',
    '- As fotos dos anúncios pertencem aos vendedores. Use-as só como referência para gerar a cena; não republique a foto original nem copie logotipos, textos e embalagens.',
    '- Imagem gerada por IA não pode mostrar função, cor ou quantidade que o produto não tem. O Pinterest pode identificar conteúdo feito com IA: assinale quando a plataforma pedir.',
    '- O Pinterest permite links de afiliado, mas pede conteúdo original, divulgação clara e uso moderado. Publique poucos Pins por dia e evite imagens parecidas.',
    '- Se um dia o Pin apontar direto para o link `meli.la`, cadastre o Pinterest como mídia no painel de afiliados do Mercado Livre e use só o link oficial, sem encurtadores de terceiros.',
    '',
    '## Pins',
    '',
    ...pins.map(blocoDoPin),
  );
  return `${partes.join('\n')}\n`;
}

function normalizarUrl(url) {
  const limpa = String(url ?? '').trim().replace(/\/+$/, '');
  if (limpa && !/^https:\/\/[^/\s]+$/.test(limpa)) {
    throw new Error('O endereço do site deve começar com https:// e não ter barra no final (ex.: https://casaresolvida.com.br).');
  }
  return limpa;
}

/** Gera o arquivo do kit. As opções de `carregarCatalogo` (config, linhas, editorial, anuncios) também valem aqui. */
export function gerarKit(opcoes = {}) {
  const catalogo = carregarCatalogo(opcoes);
  if (catalogo.erros.length) {
    throw new ErroDeBuild(`Corrija o catálogo antes de gerar os Pins: ${catalogo.erros.length} problema(s) impedem a publicação dos produtos.`, catalogo.erros);
  }
  const publicados = catalogo.produtos.filter((p) => p.publicado);
  if (!publicados.length) throw new ErroDeBuild('Nenhum produto está como "Publicado" na planilha; não há Pins para gerar.');

  const url = normalizarUrl(opcoes.url ?? catalogo.config.url);
  const urlDeExemplo = !url;
  const base = `${url || URL_DE_EXEMPLO}${catalogo.config.basePath}`;
  const pins = montarPins(publicados, { base });
  const texto = renderizarKit(pins, { nome: catalogo.config.nome, geradoEm: catalogo.hoje, urlDeExemplo });

  const arquivo = resolve(opcoes.saida ?? join(catalogo.raiz, ARQUIVO_PINS));
  mkdirSync(dirname(arquivo), { recursive: true });
  writeFileSync(arquivo, texto);
  return { arquivo, total: pins.length, urlDeExemplo, pins };
}

// ---------- Linha de comando ----------
if (executadoDiretamente(import.meta.url)) {
  const args = process.argv.slice(2);
  const valor = (flag) => (args.includes(flag) ? args[args.indexOf(flag) + 1] : undefined);
  try {
    const r = gerarKit({ raiz: RAIZ, url: valor('--url'), saida: valor('--saida') });
    console.log(`\nKit de Pins gerado: ${r.arquivo}`);
    console.log(`  ${r.total} Pins, um por produto publicado.`);
    if (r.urlDeExemplo) console.log('  ATENÇÃO: o endereço do site ainda não está definido; os links usam um endereço de exemplo. Defina "url" no site.config.json e rode de novo.');
    console.log('');
  } catch (e) {
    console.error(`\n${e.message}`);
    (e.detalhes ?? []).forEach((d) => console.error(`  ✗ ${d}`));
    console.error('');
    process.exitCode = 1;
  }
}
