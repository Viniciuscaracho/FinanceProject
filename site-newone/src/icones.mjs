// Ícones em grade 24x24, desenhados com traço (o estilo vem do CSS).
// Os marcados com [t] vêm do Tabler Icons (MIT, © Paweł Kuna); os demais foram desenhados para este projeto.
import { bruto } from './html.mjs';

const ICONES = {
  // ---- Produtos (usados como ilustração até existirem fotos) ----
  'armario-pia':
    '<path d="M4 6a2 2 0 0 1 2 -2h12a2 2 0 0 1 2 2v12a2 2 0 0 1 -2 2h-12a2 2 0 0 1 -2 -2l0 -12" /><path d="M4 12h16" /><path d="M8 12v-3.5a1 1 0 0 1 1 -1h1a1 1 0 0 1 1 1v3.5" /><path d="M14.5 12v-2h2.5v2" /><path d="M8 20v-4h3.5v4" /><path d="M14 20v-2.5a1 1 0 0 1 1 -1h1a1 1 0 0 1 1 1v2.5" />',
  'prateleira-parede':
    '<path d="M3 16h18" /><path d="M6 16v2h3v-2" /><path d="M15 16v2h3v-2" /><path d="M7 16v-6h3.5v6" /><path d="M8.25 10v-2h1v2" /><path d="M14 16v-4h4v4" />',
  carrinho:
    '<path d="M7 3v16" /><path d="M17 3v16" /><path d="M7 7h10" /><path d="M7 12h10" /><path d="M7 17h10" /><circle cx="8" cy="20.5" r="1.5" /><circle cx="16" cy="20.5" r="1.5" />',
  modulos: // [t] puzzle-2
    '<path d="M4 6a2 2 0 0 1 2 -2h12a2 2 0 0 1 2 2v12a2 2 0 0 1 -2 2h-12a2 2 0 0 1 -2 -2l0 -12" /><path d="M12 4v2.5a.5 .5 0 0 1 -.5 .5a1.5 1.5 0 0 0 0 3a.5 .5 0 0 1 .5 .5v1.5" /><path d="M12 12v1.5a.5 .5 0 0 0 .5 .5a1.5 1.5 0 0 1 0 3a.5 .5 0 0 0 -.5 .5v2.5" /><path d="M20 12h-2.5a.5 .5 0 0 1 -.5 -.5a1.5 1.5 0 0 0 -3 0a.5 .5 0 0 1 -.5 .5h-1.5" /><path d="M12 12h-1.5a.5 .5 0 0 0 -.5 .5a1.5 1.5 0 0 1 -3 0a.5 .5 0 0 0 -.5 -.5h-2.5" />',
  vassoura:
    '<path d="M12 2.5v9" /><path d="M8 11.5h8l1.8 9.5h-11.6z" /><path d="M10.5 15v6" /><path d="M13.5 15v6" />',
  cesto: // [t] basket
    '<path d="M10 14a2 2 0 1 0 4 0a2 2 0 0 0 -4 0" /><path d="M5.001 8h13.999a2 2 0 0 1 1.977 2.304l-1.255 7.152a3 3 0 0 1 -2.966 2.544h-9.512a3 3 0 0 1 -2.965 -2.544l-1.255 -7.152a2 2 0 0 1 1.977 -2.304" /><path d="M17 10l-2 -6" /><path d="M7 10l2 -6" />',
  giratorio: // [t] rotate-360
    '<path d="M12 16h4v4" /><path d="M19.458 11.042c.86 -2.366 .722 -4.58 -.6 -5.9c-2.272 -2.274 -7.185 -1.045 -10.973 2.743c-3.788 3.788 -5.017 8.701 -2.744 10.974c2.227 2.226 6.987 1.093 10.74 -2.515" />',
  geladeira: // [t] fridge
    '<path d="M5 5a2 2 0 0 1 2 -2h10a2 2 0 0 1 2 2v14a2 2 0 0 1 -2 2h-10a2 2 0 0 1 -2 -2l0 -14" /><path d="M5 10h14" /><path d="M9 13v3" /><path d="M9 6v1" />',
  ovos: // [t] eggs
    '<path d="M13 22c-3 0 -4.868 -2.118 -5 -5c0 -3 2 -5 5 -5c4 0 8.01 2.5 8 5c0 2.5 -4 5 -8 5" /><path d="M8 18c-3.03 -.196 -5 -2.309 -5 -5.38c0 -4.307 2.75 -8.625 5.5 -8.62c2.614 0 5.248 3.915 5.5 8" />',
  'dispenser-pia': // [t] bottle
    '<path d="M10 5h4v-2a1 1 0 0 0 -1 -1h-2a1 1 0 0 0 -1 1v2" /><path d="M14 3.5c0 1.626 .507 3.212 1.45 4.537l.05 .07a8.093 8.093 0 0 1 1.5 4.694v6.199a2 2 0 0 1 -2 2h-6a2 2 0 0 1 -2 -2v-6.2c0 -1.682 .524 -3.322 1.5 -4.693l.05 -.07a7.823 7.823 0 0 0 1.45 -4.537" /><path d="M7 14.803a2.4 2.4 0 0 0 1 -.803a2.4 2.4 0 0 1 2 -1a2.4 2.4 0 0 1 2 1a2.4 2.4 0 0 0 2 1a2.4 2.4 0 0 0 2 -1a2.4 2.4 0 0 1 1 -.805" />',
  escorredor:
    '<path d="M3 16h18l-1.6 4.5h-14.8z" /><path d="M6.5 16v-9" /><path d="M10.5 16v-9" /><path d="M14.5 16v-9" /><path d="M18 16v-9" />',
  talheres: // [t] tools-kitchen-2
    '<path d="M19 3v12h-5c-.023 -3.681 .184 -7.406 5 -12m0 12v6h-1v-3m-10 -14v17m-3 -17v3a3 3 0 1 0 6 0v-3" />',
  frigideira:
    '<circle cx="9.5" cy="12" r="6.5" /><path d="M16 12h6" /><path d="M6.5 9.5a4 4 0 0 1 2.5 -1.5" />',
  temperos: // [t] salt
    '<path d="M12 13v.01" /><path d="M10 16v.01" /><path d="M14 16v.01" /><path d="M7.5 8h9l-.281 -2.248a2 2 0 0 0 -1.985 -1.752h-4.468a2 2 0 0 0 -1.986 1.752l-.28 2.248" /><path d="M7.5 8l-1.612 9.671a2 2 0 0 0 1.973 2.329h8.278a2 2 0 0 0 1.973 -2.329l-1.612 -9.671" />',
  gotas: // [t] droplets
    '<path d="M4.072 20.3a2.999 2.999 0 0 0 3.856 0a3.002 3.002 0 0 0 .67 -3.798l-2.095 -3.227a.6 .6 0 0 0 -1.005 0l-2.098 3.227a3.003 3.003 0 0 0 .671 3.798" /><path d="M16.072 20.3a2.999 2.999 0 0 0 3.856 0a3.002 3.002 0 0 0 .67 -3.798l-2.095 -3.227a.6 .6 0 0 0 -1.005 0l-2.098 3.227a3.003 3.003 0 0 0 .671 3.798" /><path d="M10.072 10.3a2.999 2.999 0 0 0 3.856 0a3.002 3.002 0 0 0 .67 -3.798l-2.095 -3.227a.6 .6 0 0 0 -1.005 0l-2.098 3.227a3.003 3.003 0 0 0 .671 3.798l.001 0" />',
  caneca: // [t] mug
    '<path d="M4.083 5h10.834a1.08 1.08 0 0 1 1.083 1.077v8.615c0 2.38 -1.94 4.308 -4.333 4.308h-4.334c-2.393 0 -4.333 -1.929 -4.333 -4.308v-8.615a1.08 1.08 0 0 1 1.083 -1.077" /><path d="M16 8h2.5c1.38 0 2.5 1.045 2.5 2.333v2.334c0 1.288 -1.12 2.333 -2.5 2.333h-2.5" />',
  roupa: // [t] shirt
    '<path d="M15 4l6 2v5h-3v8a1 1 0 0 1 -1 1h-10a1 1 0 0 1 -1 -1v-8h-3v-5l6 -2a3 3 0 0 0 6 0" />',
  varal: // [t] wash-dry-hang
    '<path d="M3 6a3 3 0 0 1 3 -3h12a3 3 0 0 1 3 3v12a3 3 0 0 1 -3 3h-12a3 3 0 0 1 -3 -3v-12" /><path d="M4 4.01c5.333 5.323 10.667 5.32 16 -.01" />',
  estante:
    '<path d="M5 3v18" /><path d="M19 3v18" /><path d="M5 8h14" /><path d="M5 14h14" /><path d="M5 20h14" /><path d="M8 8v-3h3.5v3" /><path d="M14 14v-4h3.5v4" /><path d="M8 20v-3h5v3" />',
  maquina:
    '<path d="M5 5a2 2 0 0 1 2 -2h10a2 2 0 0 1 2 2v13a2 2 0 0 1 -2 2h-10a2 2 0 0 1 -2 -2l0 -13" /><path d="M8 13a4 4 0 1 0 8 0a4 4 0 1 0 -8 0" /><path d="M8 6h.01" /><path d="M11 6h.01" /><path d="M14 6h2" /><path d="M7 20v1.5" /><path d="M17 20v1.5" />',
  galao:
    '<path d="M6 7a2 2 0 0 1 2 -2h6a2 2 0 0 1 2 2v12a2 2 0 0 1 -2 2h-6a2 2 0 0 1 -2 -2l0 -12" /><path d="M9 5v-1.5a.5 .5 0 0 1 .5 -.5h3a.5 .5 0 0 1 .5 .5v1.5" /><path d="M6 11h10" /><path d="M16 17h3.5a.5 .5 0 0 1 .5 .5v2" />',
  'saco-delicado': // [t] wash-gentle
    '<path d="M3.486 5.965c.168 .02 .34 .033 .514 .035c.79 .009 1.539 -.178 2 -.5c.461 -.32 1.21 -.507 2 -.5c.79 -.007 1.539 .18 2 .5c.461 .322 1.21 .509 2 .5c.79 .009 1.539 -.178 2 -.5c.461 -.32 1.21 -.507 2 -.5c.79 -.007 1.539 .18 2 .5c.461 .322 1.21 .509 2 .5c.17 0 .339 -.014 .503 -.034" /><path d="M3 3l1.721 10.329a2 2 0 0 0 1.973 1.671h10.612a2 2 0 0 0 1.973 -1.671l1.721 -10.329" /><path d="M5 18h14" /><path d="M5 21h14" />',
  ferramentas: // [t] tools
    '<path d="M3 21h4l13 -13a1.5 1.5 0 0 0 -4 -4l-13 13v4" /><path d="M14.5 5.5l4 4" /><path d="M12 8l-5 -5l-4 4l5 5" /><path d="M7 8l-1.5 1.5" /><path d="M16 12l5 5l-4 4l-5 -5" /><path d="M16 17l-1.5 1.5" />',
  parafuso: // [t] nut
    '<path d="M19 6.84a2.007 2.007 0 0 1 1 1.754v6.555c0 .728 -.394 1.4 -1.03 1.753l-6 3.844a1.995 1.995 0 0 1 -1.94 0l-6 -3.844a2.006 2.006 0 0 1 -1.03 -1.752v-6.557c0 -.728 .394 -1.399 1.03 -1.753l6 -3.582a2.049 2.049 0 0 1 2 0l6 3.582h-.03" /><path d="M9 12a3 3 0 1 0 6 0a3 3 0 1 0 -6 0" />',
  fita:
    '<circle cx="11" cy="12" r="8" /><circle cx="11" cy="12" r="3" /><path d="M19 12.5h2.5" />',
  porta: // [t] door
    '<path d="M14 12v.01" /><path d="M3 21h18" /><path d="M6 21v-16a2 2 0 0 1 2 -2h8a2 2 0 0 1 2 2v16" />',
  chave: // [t] tool
    '<path d="M7 10h3v-3l-3.5 -3.5a6 6 0 0 1 8 8l6 6a2 2 0 0 1 -3 3l-6 -6a6 6 0 0 1 -8 -8l3.5 3.5" />',
  'calco-porta':
    '<path d="M3 18h18v-8z" /><path d="M9 18v-2" /><path d="M13 18v-3.2" /><path d="M17 18v-4.6" />',
  gancho:
    '<circle cx="12" cy="6" r="3" /><path d="M12 9v8a3 3 0 0 0 6 0v-1" />',
  cabos: // [t] plug-connected
    '<path d="M7 12l5 5l-1.5 1.5a3.536 3.536 0 1 1 -5 -5l1.5 -1.5" /><path d="M17 12l-5 -5l1.5 -1.5a3.536 3.536 0 1 1 5 5l-1.5 1.5" /><path d="M3 21l2.5 -2.5" /><path d="M18.5 5.5l2.5 -2.5" /><path d="M10 11l-2 2" /><path d="M13 14l-2 2" />',

  // ---- Categorias ----
  'cat-organizacao': // [t] layout-grid
    '<path d="M4 5a1 1 0 0 1 1 -1h4a1 1 0 0 1 1 1v4a1 1 0 0 1 -1 1h-4a1 1 0 0 1 -1 -1l0 -4" /><path d="M14 5a1 1 0 0 1 1 -1h4a1 1 0 0 1 1 1v4a1 1 0 0 1 -1 1h-4a1 1 0 0 1 -1 -1l0 -4" /><path d="M4 15a1 1 0 0 1 1 -1h4a1 1 0 0 1 1 1v4a1 1 0 0 1 -1 1h-4a1 1 0 0 1 -1 -1l0 -4" /><path d="M14 15a1 1 0 0 1 1 -1h4a1 1 0 0 1 1 1v4a1 1 0 0 1 -1 1h-4a1 1 0 0 1 -1 -1l0 -4" />',
  'cat-cozinha': // [t] chef-hat
    '<path d="M12 3c1.918 0 3.52 1.35 3.91 3.151a4 4 0 0 1 2.09 7.723l0 7.126h-12v-7.126a4 4 0 1 1 2.092 -7.723a4 4 0 0 1 3.908 -3.151" /><path d="M6.161 17.009l11.839 -.009" />',
  'cat-lavanderia': // [t] wash-machine
    '<path d="M5 5a2 2 0 0 1 2 -2h10a2 2 0 0 1 2 2v14a2 2 0 0 1 -2 2h-10a2 2 0 0 1 -2 -2l0 -14" /><path d="M8 14a4 4 0 1 0 8 0a4 4 0 1 0 -8 0" /><path d="M8 6h.01" /><path d="M11 6h.01" /><path d="M14 6h2" /><path d="M8 14c1.333 -.667 2.667 -.667 4 0c1.333 .667 2.667 .667 4 0" />',
  'cat-manutencao': // [t] tools
    '<path d="M3 21h4l13 -13a1.5 1.5 0 0 0 -4 -4l-13 13v4" /><path d="M14.5 5.5l4 4" /><path d="M12 8l-5 -5l-4 4l5 5" /><path d="M7 8l-1.5 1.5" /><path d="M16 12l5 5l-4 4l-5 -5" /><path d="M16 17l-1.5 1.5" />',
  pacote: // [t] package
    '<path d="M12 3l8 4.5l0 9l-8 4.5l-8 -4.5l0 -9l8 -4.5" /><path d="M12 12l8 -4.5" /><path d="M12 12l0 9" /><path d="M12 12l-8 -4.5" /><path d="M16 5.25l-8 4.5" />',

  // ---- Interface ----
  seta: '<path d="M5 12l14 0" /><path d="M13 18l6 -6" /><path d="M13 6l6 6" />', // [t] arrow-right
  externo:
    '<path d="M12 6h-6a2 2 0 0 0 -2 2v10a2 2 0 0 0 2 2h10a2 2 0 0 0 2 -2v-6" /><path d="M11 13l9 -9" /><path d="M15 4h5v5" />', // [t] external-link
  check: '<path d="M5 12l5 5l10 -10" />', // [t] check
  alerta:
    '<path d="M12 9v4" /><path d="M10.363 3.591l-8.106 13.534a1.914 1.914 0 0 0 1.636 2.871h16.214a1.914 1.914 0 0 0 1.636 -2.87l-8.106 -13.536a1.914 1.914 0 0 0 -3.274 0" /><path d="M12 16h.01" />', // [t] alert-triangle
  menu: '<path d="M4 6l16 0" /><path d="M4 12l16 0" /><path d="M4 18l16 0" />', // [t] menu-2
  fechar: '<path d="M18 6l-12 12" /><path d="M6 6l12 12" />', // [t] x
  info: '<path d="M3 12a9 9 0 1 0 18 0a9 9 0 0 0 -18 0" /><path d="M12 9h.01" /><path d="M11 12h1v4h1" />', // [t] info-circle
  lampada:
    '<path d="M3 12h1m8 -9v1m8 8h1m-15.4 -6.4l.7 .7m12.1 -.7l-.7 .7" /><path d="M9 16a5 5 0 1 1 6 0a3.5 3.5 0 0 0 -1 3a2 2 0 0 1 -4 0a3.5 3.5 0 0 0 -1 -3" /><path d="M9.7 17l4.6 0" />', // [t] bulb
  regua:
    '<path d="M17 3l4 4l-14 14l-4 -4l14 -14" /><path d="M16 7l-1.5 -1.5" /><path d="M13 10l-1.5 -1.5" /><path d="M10 13l-1.5 -1.5" /><path d="M7 16l-1.5 -1.5" />', // [t] ruler-2
  pessoas:
    '<path d="M5 7a4 4 0 1 0 8 0a4 4 0 1 0 -8 0" /><path d="M3 21v-2a4 4 0 0 1 4 -4h4a4 4 0 0 1 4 4v2" /><path d="M16 3.13a4 4 0 0 1 0 7.75" /><path d="M21 21v-2a4 4 0 0 0 -3 -3.85" />', // [t] users
  busca: '<path d="M3 10a7 7 0 1 0 14 0a7 7 0 1 0 -14 0" /><path d="M21 21l-6 -6" />', // [t] search
  'lista-check':
    '<path d="M3.5 5.5l1.5 1.5l2.5 -2.5" /><path d="M3.5 11.5l1.5 1.5l2.5 -2.5" /><path d="M3.5 17.5l1.5 1.5l2.5 -2.5" /><path d="M11 6l9 0" /><path d="M11 12l9 0" /><path d="M11 18l9 0" />', // [t] list-check
  'carrinho-compras':
    '<path d="M4 19a2 2 0 1 0 4 0a2 2 0 1 0 -4 0" /><path d="M15 19a2 2 0 1 0 4 0a2 2 0 1 0 -4 0" /><path d="M17 17h-11v-14h-2" /><path d="M6 5l14 1l-1 7h-13" />', // [t] shopping-cart
  casa: '<path d="M5 12l-2 0l9 -9l9 9l-2 0" /><path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2 -2v-7" /><path d="M9 21v-6a2 2 0 0 1 2 -2h2a2 2 0 0 1 2 2v6" />', // [t] home
  natal:
    '<path d="M12 2l1.2 3.2L16 4l-.5 3.4L19 8l-2.6 2.2L19 13l-3.5-.3L16 16l-3.4-1.6L12 18l-.6-3.6L8 16l.5-3.3L5 13l2.6-2.8L5 8l3.5-.6L8 4l2.8 1.2L12 2z" /><path d="M12 8l-7 9h14z" /><path d="M12 17v4" /><circle cx="10" cy="14" r=".7" /><circle cx="14" cy="14" r=".7" />',
};

export const nomesDeIcones = () => Object.keys(ICONES);

/** Retorna o SVG inline (HTML seguro); nomes desconhecidos usam o ícone genérico de pacote. */
export function icone(nome, classe = 'ic') {
  const corpo = ICONES[nome] ?? ICONES.pacote;
  return bruto(`<svg class="${classe}" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${corpo}</svg>`);
}

export const iconeDeCategoria = (slug) => (`cat-${slug}` in ICONES ? `cat-${slug}` : 'pacote');
