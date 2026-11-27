// Painel de links. Conversa com o servidor local (/api/*) e monta a tela só com textContent (nunca innerHTML).
const token = document.querySelector('meta[name="painel-token"]')?.content ?? '';
const $ = (id) => document.getElementById(id);

// Os mesmos valores da coluna "Status" da planilha.
const STATUS_PUBLICADO = 'Publicado';
const STATUS_RASCUNHO = 'A pesquisar';

const precisaAtencao = (p) => p.problemas.length > 0 || p.avisos.length > 0 || p.mercadolivre.estado === 'erro' || p.shopee.estado === 'erro';
const FILTROS = [
  { id: 'todos', rotulo: 'Todos', serve: () => true },
  { id: 'publicados', rotulo: 'Publicados', serve: (p) => p.publicado },
  { id: 'rascunhos', rotulo: 'Rascunhos', serve: (p) => !p.publicado },
  { id: 'atencao', rotulo: 'Pedem atenção', serve: precisaAtencao },
  { id: 'semfoto', rotulo: 'Sem foto', serve: (p) => p.foto.estado !== 'ok' },
];
const CAMPOS_DE_LINK = [
  { nome: 'mercadolivre', rotulo: 'Link de afiliado do Mercado Livre', dica: 'Cole aqui o link (https://meli.la/…)' },
  { nome: 'shopee', rotulo: 'Link de afiliado da Shopee', dica: 'Cole aqui o link da Shopee' },
];
const CAMPO_DA_FOTO = { nome: 'foto', rotulo: 'Link da foto', dica: 'Link do anúncio ou da imagem no Mercado Livre' };

const estado = { filtro: 'todos', busca: '', produtos: [], cartoes: new Map() };

const el = (tag, props = {}, ...filhos) => {
  const no = document.createElement(tag);
  for (const [chave, valor] of Object.entries(props)) {
    if (valor === false || valor == null) continue;
    if (chave === 'class') no.className = valor;
    else if (chave === 'texto') no.textContent = valor;
    else no.setAttribute(chave, valor === true ? '' : valor);
  }
  no.append(...filhos.filter((f) => f != null && f !== false));
  return no;
};
const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;
const dataBR = (iso) => (/^(\d{4})-(\d{2})-(\d{2})/.exec(iso) ?? []).slice(1).reverse().join('/') || iso;
const semAcentos = (texto) => texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

async function chamar(caminho, corpo) {
  const opcoes = { headers: { 'X-Painel-Token': token } };
  if (corpo !== undefined) {
    opcoes.method = 'POST';
    opcoes.headers['Content-Type'] = 'application/json';
    opcoes.body = JSON.stringify(corpo);
  }
  let resposta;
  try {
    resposta = await fetch(caminho, opcoes);
  } catch {
    throw new Error('Não consegui falar com o painel. Ele ainda está aberto no computador? Se não estiver, abra de novo e recarregue esta página.');
  }
  const dados = await resposta.json().catch(() => ({}));
  if (!resposta.ok) throw new Error(dados.erro ?? `Erro ${resposta.status}.`);
  return dados;
}

// ---------- Avisos e resumo ----------
function avisar(tipo, texto) {
  const caixa = $('aviso-geral');
  caixa.textContent = texto;
  caixa.dataset.tipo = tipo;
  caixa.hidden = !texto;
}

function mostrarResumo(r) {
  let texto = `${r.publicados} de ${r.total} produtos publicados.`;
  if (r.semFoto) texto += ` ${plural(r.semFoto, 'publicado está sem foto', 'publicados estão sem foto')}.`;
  if (r.comAtencao) texto += ` ${plural(r.comAtencao, 'produto pede atenção', 'produtos pedem atenção')}.`;
  $('resumo').textContent = texto;
}

// ---------- Filtros e busca ----------
function montarFiltros() {
  for (const f of FILTROS) {
    f.botao = el('button', { type: 'button', class: 'filtro', 'aria-pressed': String(f.id === estado.filtro) }, f.rotulo, el('span', { class: 'filtro__n' }));
    f.botao.addEventListener('click', () => {
      estado.filtro = f.id;
      for (const outro of FILTROS) outro.botao.setAttribute('aria-pressed', String(outro.id === f.id));
      aplicarFiltro();
    });
    $('filtros').append(f.botao);
  }
}

function atualizarContagens() {
  for (const f of FILTROS) f.botao.querySelector('.filtro__n').textContent = `(${estado.produtos.filter(f.serve).length})`;
}

function aplicarFiltro() {
  const filtro = FILTROS.find((f) => f.id === estado.filtro);
  let visiveis = 0;
  for (const p of estado.produtos) {
    const cartao = estado.cartoes.get(p.id);
    const mostrar = filtro.serve(p) && (!estado.busca || cartao.texto.includes(estado.busca));
    cartao.elemento.hidden = !mostrar;
    if (mostrar) visiveis++;
  }
  $('vazio').hidden = visiveis > 0;
}

// ---------- Campo de link (afiliado ou foto) ----------
function resultadoDoSalvar(r, texto) {
  if (!texto.trim()) return ['ok', 'Removido.'];
  if (r.avisos?.length) return ['aviso', `Salvo, mas confira: ${r.avisos.join('; ')}.`];
  const l = r.leitura;
  if (l?.situacao === 'erro') return ['aviso', `Link salvo, mas não consegui ler a foto: ${l.detalhe}`];
  if (l?.situacao === 'confira') return ['aviso', `Salvo, mas o anúncio (“${l.titulo}”) não parece ser deste produto. Confira o link.`];
  if (l?.situacao === 'ok') return ['ok', l.titulo ? 'Salvo. Foto lida do anúncio.' : 'Salvo. Foto atualizada.'];
  return ['ok', 'Salvo.'];
}

function criarCampo(cartao, { nome, rotulo, dica }) {
  const idBase = `${nome}-${cartao.id}`;
  const entrada = el('input', { type: 'text', id: idBase, inputmode: 'url', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', placeholder: dica, 'aria-describedby': `${idBase}-msg` });
  const mensagem = el('p', { class: 'campo__msg', id: `${idBase}-msg`, role: 'status' });
  const bloco = el('div', { class: 'campo' }, el('label', { for: idBase, texto: rotulo }), entrada, mensagem);
  // salvo: valor que o servidor guardou; enviado: texto em gravação (null se nada em andamento); rejeitado: o servidor recusou o texto digitado.
  const campo = { bloco, salvo: '', atual: null, enviado: null, rejeitado: false, seq: 0 };

  const dizer = (tipo, texto) => {
    mensagem.dataset.tipo = tipo;
    mensagem.textContent = texto;
    if (tipo === 'erro') entrada.setAttribute('aria-invalid', 'true');
    else entrada.removeAttribute('aria-invalid');
  };

  campo.mostrar = (est) => {
    campo.atual = est;
    campo.salvo = est.valor;
    if (campo.enviado !== null || campo.rejeitado) return;
    if (document.activeElement === entrada && entrada.value.trim() !== est.valor) return;
    entrada.value = est.valor;
    if (est.estado === 'erro') dizer('erro', est.mensagem);
    else if (est.estado === 'ok') dizer('ok', 'Link salvo.');
    else dizer('', '');
  };

  async function salvar() {
    const texto = entrada.value;
    if (campo.enviado === texto) return;
    if (campo.enviado === null && texto.trim() === campo.salvo) {
      if (campo.rejeitado) {
        campo.rejeitado = false;
        campo.mostrar(campo.atual);
      }
      return;
    }
    const minha = ++campo.seq;
    campo.enviado = texto;
    campo.rejeitado = false;
    entrada.setAttribute('aria-busy', 'true');
    dizer('info', texto.trim() ? 'Salvando…' : 'Removendo…');
    try {
      const r = await chamar('/api/salvar', { id: cartao.id, campo: nome, valor: texto });
      if (minha !== campo.seq) return;
      campo.enviado = null;
      entrada.removeAttribute('aria-busy');
      aplicarResposta(cartao, r);
      if (entrada.value === texto) entrada.value = campo.salvo;
      dizer(...resultadoDoSalvar(r, texto));
    } catch (e) {
      if (minha !== campo.seq) return;
      campo.enviado = null;
      campo.rejeitado = true;
      entrada.removeAttribute('aria-busy');
      dizer('erro', `Não salvei. ${e.message}`);
    }
  }

  entrada.addEventListener('change', salvar);
  entrada.addEventListener('input', (e) => {
    if (e.inputType === 'insertFromPaste' || e.inputType === 'insertFromDrop') salvar();
  });
  entrada.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      salvar();
    }
  });
  // Ao entrar no campo o texto fica selecionado: colar um link novo substitui o antigo.
  entrada.addEventListener('focus', () => setTimeout(() => entrada.select(), 0));
  return campo;
}

// ---------- Cartão do produto ----------
function textoDaFoto(p) {
  const f = p.foto;
  if (f.estado === 'ok') {
    const quando = f.lidaEm ? ` (lida em ${dataBR(f.lidaEm)})` : '';
    return f.titulo ? `Foto do anúncio: “${f.titulo}”${quando}` : `Foto informada pelo link da foto${quando}`;
  }
  if (f.estado === 'falta') {
    return !p.mercadolivre.valor && !f.fonte
      ? 'Sem foto: com link só da Shopee, abra “Foto: usar outro link” e cole o link da foto no Mercado Livre.'
      : 'A foto ainda não foi lida. Use “Reler foto”.';
  }
  return 'A foto aparece aqui assim que você colar o link de afiliado.';
}

function criarCartao(produto) {
  const cartao = { id: produto.id, produto, texto: semAcentos(`${produto.id} ${produto.nome} ${produto.categoria}`) };

  const imagem = el('img', { alt: '', loading: 'lazy', referrerpolicy: 'no-referrer', hidden: true });
  const semFoto = el('span', { texto: 'Sem foto' });
  imagem.addEventListener('error', () => {
    imagem.dataset.erro = '1';
    imagem.hidden = true;
    semFoto.hidden = false;
    semFoto.textContent = 'Foto não carregou';
  });

  const chave = el('input', { type: 'checkbox', role: 'switch', id: `status-${cartao.id}` });
  const rotuloDaChave = el('span');
  const selo = el('span', { class: 'selo', texto: 'Pede atenção', hidden: true });
  const mensagemDoStatus = el('p', { class: 'campo__msg', role: 'status' });
  const dizerDoStatus = (tipo, texto) => {
    mensagemDoStatus.dataset.tipo = tipo;
    mensagemDoStatus.textContent = texto;
  };

  const campos = {
    mercadolivre: criarCampo(cartao, CAMPOS_DE_LINK[0]),
    shopee: criarCampo(cartao, CAMPOS_DE_LINK[1]),
    foto: criarCampo(cartao, CAMPO_DA_FOTO),
  };
  const detalhes = el(
    'details',
    { class: 'foto-opcional' },
    el('summary', { texto: 'Foto: usar outro link (opcional)' }),
    el('p', { class: 'ajuda', texto: 'Só use se a foto do link de afiliado não servir. Cole o link de outro anúncio do Mercado Livre ou o endereço direto da imagem (mlstatic.com).' }),
    campos.foto.bloco,
  );

  const textoDaFotoEl = el('span');
  const reler = el('button', { type: 'button', class: 'link-botao', texto: 'Reler foto' });
  const infoFoto = el('p', { class: 'cartao__foto-info' }, textoDaFotoEl, reler);
  const avisos = el('ul', { class: 'avisos' });

  cartao.elemento = el(
    'li',
    { class: 'cartao', 'data-id': cartao.id },
    el('div', { class: 'cartao__foto' }, imagem, semFoto),
    el(
      'div',
      { class: 'cartao__cab' },
      el('div', { class: 'cartao__ident' }, el('h2', { class: 'cartao__nome', texto: produto.nome }, selo), el('p', { class: 'cartao__meta', texto: `${produto.id} · ${produto.categoria}` })),
      el('label', { class: 'chave', for: chave.id }, chave, rotuloDaChave),
      mensagemDoStatus,
    ),
    el('div', { class: 'cartao__campos' }, campos.mercadolivre.bloco, campos.shopee.bloco, detalhes, infoFoto, avisos),
  );

  cartao.atualizar = (p) => {
    cartao.produto = p;
    const i = estado.produtos.findIndex((x) => x.id === p.id);
    if (i >= 0) estado.produtos[i] = p;

    cartao.elemento.dataset.estado = p.publicado ? 'publicado' : 'rascunho';
    if (!chave.disabled) chave.checked = p.publicado;
    rotuloDaChave.textContent = p.publicado ? 'Publicado' : 'Rascunho';
    selo.hidden = !precisaAtencao(p);

    if (p.foto.url && imagem.dataset.url !== p.foto.url) {
      imagem.dataset.url = p.foto.url;
      delete imagem.dataset.erro;
      imagem.src = p.foto.url;
    } else if (!p.foto.url) {
      delete imagem.dataset.url;
      imagem.removeAttribute('src');
    }
    const mostrarImagem = !!p.foto.url && !imagem.dataset.erro;
    imagem.hidden = !mostrarImagem;
    semFoto.hidden = mostrarImagem;
    semFoto.textContent = p.foto.url ? 'Foto não carregou' : 'Sem foto';

    campos.mercadolivre.mostrar(p.mercadolivre);
    campos.shopee.mostrar(p.shopee);
    campos.foto.mostrar({ valor: p.foto.fonte, estado: p.foto.fonte ? 'ok' : 'vazio', mensagem: '' });
    if (p.foto.fonte || (!p.mercadolivre.valor && p.shopee.valor && p.foto.estado !== 'ok')) detalhes.open = true;

    delete infoFoto.dataset.tipo;
    textoDaFotoEl.textContent = textoDaFoto(p);
    reler.hidden = p.foto.estado === 'vazio';
    avisos.replaceChildren(...p.problemas.map((t) => el('li', { class: 'problema', texto: t })), ...p.avisos.map((t) => el('li', { class: 'aviso', texto: t })));
    avisos.hidden = !avisos.children.length;
  };

  chave.addEventListener('change', async () => {
    const publicar = chave.checked;
    chave.disabled = true;
    dizerDoStatus('info', publicar ? 'Publicando…' : 'Voltando para rascunho…');
    try {
      const r = await chamar('/api/salvar', { id: cartao.id, campo: 'status', valor: publicar ? STATUS_PUBLICADO : STATUS_RASCUNHO });
      chave.disabled = false;
      aplicarResposta(cartao, r);
      dizerDoStatus('ok', publicar ? 'Publicado: entra no site quando você gerar o site para publicar.' : 'Rascunho: só aparece na pré-visualização.');
    } catch (e) {
      chave.disabled = false;
      chave.checked = !publicar;
      dizerDoStatus('erro', e.message);
    }
  });

  reler.addEventListener('click', async () => {
    reler.disabled = true;
    infoFoto.dataset.tipo = 'info';
    textoDaFotoEl.textContent = 'Lendo a foto…';
    try {
      const r = await chamar('/api/fotos', { id: cartao.id, forcar: true });
      aplicarTodos(r);
      const erro = r.leituras.erros.find((x) => x.id === cartao.id);
      if (erro) {
        infoFoto.dataset.tipo = 'erro';
        textoDaFotoEl.textContent = `Não consegui ler a foto: ${erro.detalhe}`;
      }
    } catch (e) {
      infoFoto.dataset.tipo = 'erro';
      textoDaFotoEl.textContent = e.message;
    } finally {
      reler.disabled = false;
    }
  });

  cartao.atualizar(produto);
  return cartao;
}

function aplicarResposta(cartao, r) {
  cartao.atualizar(r.produto);
  mostrarResumo(r.resumo);
  atualizarContagens();
}

function aplicarTodos(r) {
  for (const p of r.produtos) estado.cartoes.get(p.id)?.atualizar(p);
  mostrarResumo(r.resumo);
  atualizarContagens();
  aplicarFiltro();
}

// ---------- Botões do topo ----------
async function comBotao(botao, textoOcupado, tarefa) {
  const original = botao.textContent;
  botao.disabled = true;
  botao.textContent = textoOcupado;
  try {
    await tarefa();
  } finally {
    botao.disabled = false;
    botao.textContent = original;
  }
}

function textoDasLeituras(l) {
  const partes = [l.lidos ? plural(l.lidos, 'foto lida', 'fotos lidas') : 'Nenhuma foto nova para ler'];
  if (l.emCache) partes.push(`${l.emCache} já estavam salvas`);
  if (l.conferir) partes.push(`${plural(l.conferir, 'anúncio', 'anúncios')} para conferir (o título parece ser de outro produto)`);
  if (l.erros.length) partes.push(`${plural(l.erros.length, 'erro', 'erros')}: ${l.erros.map((e) => `${e.id} — ${e.detalhe}`).join(' | ')}`);
  return `${partes.join('. ')}.`;
}

function atualizarFotos() {
  return comBotao($('atualizar-fotos'), 'Lendo fotos…', async () => {
    avisar('info', 'Lendo as fotos dos anúncios. Pode levar alguns segundos.');
    try {
      const r = await chamar('/api/fotos', { forcar: false });
      aplicarTodos(r);
      avisar(r.leituras.erros.length || r.leituras.conferir ? 'aviso' : 'ok', textoDasLeituras(r.leituras));
    } catch (e) {
      avisar('erro', e.message);
    }
  });
}

function abrirDialogo(titulo, texto, saida) {
  $('dialogo-titulo').textContent = titulo;
  $('dialogo-texto').textContent = texto;
  $('dialogo-saida').textContent = saida;
  $('dialogo-saida').scrollTop = 0;
  $('dialogo').showModal();
}

function gerarProducao() {
  return comBotao($('gerar-producao'), 'Gerando…', async () => {
    try {
      const r = await chamar('/api/producao', {});
      if (r.ok) abrirDialogo('Site gerado', 'A pasta dist/ está pronta para ser publicada na hospedagem.', r.texto);
      else abrirDialogo('Não foi possível gerar o site', 'Corrija o que aparece abaixo e gere de novo.', r.texto);
    } catch (e) {
      avisar('erro', e.message);
    }
  });
}

// ---------- Início ----------
async function iniciar() {
  montarFiltros();
  $('busca').addEventListener('input', (e) => {
    estado.busca = semAcentos(e.target.value.trim());
    aplicarFiltro();
  });
  $('atualizar-fotos').addEventListener('click', atualizarFotos);
  $('gerar-producao').addEventListener('click', gerarProducao);
  $('dialogo-fechar').addEventListener('click', () => $('dialogo').close());

  try {
    const r = await chamar('/api/produtos');
    estado.produtos = r.produtos.slice();
    for (const p of r.produtos) {
      const cartao = criarCartao(p);
      estado.cartoes.set(p.id, cartao);
      $('lista').append(cartao.elemento);
    }
    mostrarResumo(r.resumo);
    atualizarContagens();
    aplicarFiltro();
  } catch (e) {
    avisar('erro', e.message);
  } finally {
    $('lista').removeAttribute('aria-busy');
  }
}

iniciar();
