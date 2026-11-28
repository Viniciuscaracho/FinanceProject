(() => {
  'use strict';
  const d = document;
  const corpo = d.body;
  const cfg = {
    provedor: corpo.dataset.an || '',
    id: corpo.dataset.anId || '',
    script: corpo.dataset.anSrc || '',
    dominio: corpo.dataset.anDominio || '',
    apiUrl: corpo.dataset.apiUrl || '',
  };

  // ---- Menu no celular ----
  const botaoMenu = d.querySelector('.menu-btn');
  const menu = d.getElementById('menu-principal');
  if (botaoMenu && menu) {
    const alternar = (abrir) => {
      menu.classList.toggle('aberto', abrir);
      botaoMenu.setAttribute('aria-expanded', String(abrir));
    };
    botaoMenu.addEventListener('click', () => alternar(!menu.classList.contains('aberto')));
    d.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && menu.classList.contains('aberto')) {
        alternar(false);
        botaoMenu.focus();
      }
    });
  }

  // ---- Medição (visitas e cliques nos botões de afiliado) ----
  const inserirScript = (src, atributos = {}) => {
    const s = d.createElement('script');
    s.async = true;
    s.src = src;
    Object.entries(atributos).forEach(([k, v]) => s.setAttribute(k, v));
    d.head.appendChild(s);
  };

  const iniciarGA4 = () => {
    if (!cfg.id || window.gtag) return;
    window.dataLayer = window.dataLayer || [];
    window.gtag = function () {
      window.dataLayer.push(arguments);
    };
    window.gtag('js', new Date());
    window.gtag('config', cfg.id, { anonymize_ip: true });
    inserirScript('https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(cfg.id));
  };

  if (cfg.provedor === 'plausible') {
    window.plausible =
      window.plausible ||
      function () {
        (window.plausible.q = window.plausible.q || []).push(arguments);
      };
    inserirScript(cfg.script || 'https://plausible.io/js/script.js', { defer: '', 'data-domain': cfg.dominio });
  } else if (cfg.provedor === 'umami' && cfg.script && cfg.id) {
    inserirScript(cfg.script, { defer: '', 'data-website-id': cfg.id });
  } else if (cfg.provedor === 'ga4') {
    // O Google Analytics usa cookies: só é carregado depois que a pessoa aceita.
    const CHAVE = 'casaresolvida-cookies';
    const aviso = d.getElementById('cookies');
    const ler = () => {
      try {
        return localStorage.getItem(CHAVE);
      } catch (e) {
        return null;
      }
    };
    const gravar = (valor) => {
      try {
        localStorage.setItem(CHAVE, valor);
      } catch (e) {
        /* sem armazenamento: a escolha vale só nesta visita */
      }
    };
    const escolha = ler();
    if (escolha === 'sim') iniciarGA4();
    else if (!escolha && aviso) aviso.hidden = false;

    d.addEventListener('click', (e) => {
      const alvo = e.target.closest('[data-cookies]');
      if (!alvo || !aviso) return;
      const acao = alvo.dataset.cookies;
      if (acao === 'abrir') {
        aviso.hidden = false;
        return;
      }
      gravar(acao === 'aceitar' ? 'sim' : 'nao');
      window['ga-disable-' + cfg.id] = acao !== 'aceitar';
      aviso.hidden = true;
      if (acao === 'aceitar') iniciarGA4();
    });
  }

  const registrar = (nome, dados) => {
    try {
      if (typeof window.gtag === 'function' && !window['ga-disable-' + cfg.id]) window.gtag('event', nome, dados);
      if (typeof window.plausible === 'function') window.plausible(nome, { props: dados });
      if (window.umami && typeof window.umami.track === 'function') window.umami.track(nome, dados);
    } catch (e) {
      /* medir nunca deve atrapalhar o clique */
    }
  };

  const aoClicar = (e) => {
    const link = e.target.closest && e.target.closest('a[data-parceiro]');
    if (!link) return;
    registrar('clique_afiliado', {
      parceiro: link.dataset.parceiro,
      produto_id: link.dataset.produto,
      produto: link.dataset.nome,
      categoria: link.dataset.categoria,
      posicao: link.dataset.posicao,
    });
  };
  d.addEventListener('click', aoClicar);
  d.addEventListener('auxclick', (e) => {
    if (e.button === 1) aoClicar(e);
  });

  // ---- Fotos dos anúncios: se uma não carregar, volta para a ilustração ----
  const usarIlustracao = (img) => {
    const caixa = img.closest('[data-midia]');
    if (!caixa) return;
    const base = caixa.dataset.midia;
    caixa.classList.remove(base + '--foto');
    caixa.classList.add(base + '--arte');
    img.remove();
  };
  const usarReservaNatal = (img) => {
    const reserva = d.createElement('span');
    reserva.className = 'natal-produto__sem-foto';
    reserva.setAttribute('role', 'img');
    reserva.setAttribute('aria-label', 'Foto do produto indisponível');
    reserva.textContent = 'Foto indisponível';
    img.replaceWith(reserva);
  };
  d.addEventListener(
    'error',
    (e) => {
      if (!e.target || !e.target.matches) return;
      if (e.target.matches('img[data-foto]')) usarIlustracao(e.target);
      else if (e.target.matches('img[data-natal-foto]')) usarReservaNatal(e.target);
    },
    true,
  );
  d.querySelectorAll('img[data-foto]').forEach((img) => {
    if (img.complete && img.naturalWidth === 0) usarIlustracao(img);
  });
  d.querySelectorAll('img[data-natal-foto]').forEach((img) => {
    if (img.complete && img.naturalWidth === 0) usarReservaNatal(img);
  });

  // ---- Links cadastrados no painel administrativo ---------------------------
  if (cfg.apiUrl) {
    fetch(cfg.apiUrl, { headers: { Accept: 'application/json' } })
      .then((resposta) => {
        if (!resposta.ok) throw new Error('Falha ao carregar links');
        return resposta.json();
      })
      .then((dados) => {
        const produtos = new Map((dados.products || []).map((produto) => [produto.id, produto]));
        produtos.forEach((produto, id) => {
          d.querySelectorAll(`a[data-produto="${CSS.escape(id)}"]`).forEach((link) => {
            const mercadoLivre = produto.mercadolivre_url;
            const shopee = produto.shopee_url;
            if (link.dataset.parceiro === 'mercadolivre' && mercadoLivre) link.href = mercadoLivre;
            if (link.dataset.parceiro === 'shopee' && shopee) link.href = shopee;
          });

          if (produto.photo_url) {
            d.querySelectorAll(`img[data-foto][alt*="${id}"]`).forEach((img) => {
              img.src = produto.photo_url;
            });
          }
        });
      })
      .catch(() => {
        // O conteúdo e os links locais continuam funcionando se a API estiver indisponível.
      });
  }

  // ---- Categoria: ordenação e filtro por loja ----
  const lista = d.querySelector('[data-lista]');
  const barra = d.querySelector('[data-barra]');
  if (lista && barra) {
    const itens = Array.from(lista.children);
    const ordenar = barra.querySelector('[data-ordenar]');
    const loja = barra.querySelector('[data-loja]');
    const contagem = barra.querySelector('[data-contagem]');
    const vazio = d.querySelector('[data-vazio]');
    const colador = new Intl.Collator('pt-BR');

    const atualizar = () => {
      const modo = ordenar ? ordenar.value : 'recomendados';
      const filtro = loja ? loja.value : '';
      const ordenados = itens.slice().sort((a, b) =>
        modo === 'az' ? colador.compare(a.dataset.nome, b.dataset.nome) : Number(a.dataset.ordem) - Number(b.dataset.ordem),
      );
      let visiveis = 0;
      ordenados.forEach((li) => {
        const mostrar = !filtro || (li.dataset.lojas || '').split(' ').includes(filtro);
        li.hidden = !mostrar;
        if (mostrar) visiveis += 1;
        lista.appendChild(li);
      });
      if (contagem) contagem.textContent = visiveis + (visiveis === 1 ? ' solução' : ' soluções');
      if (vazio) vazio.hidden = visiveis !== 0;
    };

    barra.hidden = false;
    barra.addEventListener('change', atualizar);
    atualizar();
  }
})();
