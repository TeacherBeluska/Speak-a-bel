// Presentes de recompensa na tela do nível (niveis.html): mostra um por vez os itens conquistados e ainda não abertos.
// O presente só é dado como aberto depois que o banco confirma o item no inventário (resgatar_recompensa);
// se falhar ou se a criança fechar, continua pendente e volta na próxima visita ao nível.
// missoes.html usa a mesma janela para entregar as recompensas das missões (abrir), que podem ser moedas ou um item.
// Depende de supabase-aluno.js, avatar-itens.js e avatar-desenho.js.
var Presentes = (function () {
  // Mesmos nomes da AVATAR SHOP (loja.js); em maiúsculas, são a etiqueta da categoria.
  var NOMES = { 'HAIR': 'Hair', 'TOP HAIR': 'Top hair', 'ACCESSORIES': 'Accessory', 'SHIRTS': 'Shirt', 'PANTS': 'Pants',
    'OUTFITS': 'Outfit', 'SHOES': 'Shoes', 'HATS': 'Hat' };
  var CAIXA = '<svg viewBox="0 0 200 200" aria-hidden="true"><g class="caixa" stroke="#7a5534" stroke-width="5" stroke-linejoin="round">' +
    '<rect x="32" y="88" width="136" height="98" rx="8" fill="#ff8fb1"/><rect x="86" y="88" width="28" height="98" fill="#ffd24a"/>' +
    '<g class="tampa"><rect x="22" y="62" width="156" height="34" rx="8" fill="#e85a8a"/><rect x="84" y="62" width="32" height="34" fill="#ffd24a"/>' +
    '<path d="M100 62C70 62 44 46 56 28s42 6 44 34zM100 62c30 0 56-16 44-34s-42 6-44 34z" fill="#ffd24a"/></g></g>' +
    [[12, 44, 1], [188, 34, .7], [6, 128, .6], [194, 132, .9]].map(function (b) {
      return '<g transform="translate(' + b[0] + ' ' + b[1] + ') scale(' + b[2] + ')"><path class="brilho" d="M0-15 4-4 15 0 4 4 0 15-4 4-15 0-4-4z" fill="#ffc83d"/></g>';
    }).join('') + '</svg>';
  var CORES = ['#ff5a5a', '#ffd24a', '#47c78a', '#4fb3ff', '#ff8fb1', '#8338ec'];
  var fila = [], fundo = null, proximo = null, aoFechar = null, buscando = false, tocados = {};
  function el(id) { return document.getElementById(id); }
  function nomeDe(presente) {
    // Nome cadastrado no painel (Shop); sem ele, a regra antiga pelo número do arquivo.
    var item = AvatarDesenho.itemDe(presente.categoria, presente.item);
    if (item && item.nome) return item.nome;
    var n = (presente.item.match(/(\d+)(TOP)?(-COR\d?)?$/) || [])[1] || '';
    return ((presente.premium ? 'Premium ' : '') + (NOMES[presente.categoria] || 'Item') + ' ' + n).trim();
  }
  // Título colorido: uma cor por palavra.
  function colorir(texto) {
    var cores = ['#d6336c', '#c2500a', '#1d6fd8', '#7c3aed', '#15803d'];
    return texto.split(' ').map(function (p, i) { return '<span style="color:' + cores[i % cores.length] + '">' + p + '</span>'; }).join(' ');
  }

  // Fanfarra de trompete (mesmo som de sucesso dos jogos). Se o navegador ainda bloquear o som, toca no primeiro toque.
  var contexto = null;
  function trompete() {
    try {
      contexto = contexto || new (window.AudioContext || window.webkitAudioContext)();
      contexto.resume();
    } catch (e) { return; }
    if (contexto.state === 'running') { tocar(); return; }
    var feito = false;
    contexto.onstatechange = function () { if (!feito && contexto.state === 'running') { feito = true; tocar(); } };
    document.addEventListener('pointerdown', function () { contexto.resume(); }, { once: true });
  }
  function tocar() {
    [[523.25, 0, .16], [659.25, .16, .16], [783.99, .32, .16], [1046.5, .5, .7]].forEach(function (n) {
      var t = contexto.currentTime + n[1], o = contexto.createOscillator(), f = contexto.createBiquadFilter(), g = contexto.createGain();
      o.type = 'sawtooth'; o.frequency.value = n[0];
      f.type = 'lowpass'; f.frequency.value = 1800; f.Q.value = 2;
      g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.12, t + .04);
      g.gain.setValueAtTime(.12, t + n[2] * .75); g.gain.exponentialRampToValueAtTime(.0001, t + n[2]);
      o.connect(f).connect(g).connect(contexto.destination); o.start(t); o.stop(t + n[2] + .05);
    });
  }

  // Imagem real da peça, do catálogo do avatar (com a primeira cor da paleta nas peças "-COR").
  function desenharItem(cv, presente) {
    CATALOGO_LOJA.then(function () { desenharItemPronto(cv, presente); });
  }
  function desenharItemPronto(cv, presente) {
    var c = CATEGORIAS.filter(function (x) { return x.id === presente.categoria; })[0];
    var item = c && AvatarDesenho.itemDe(c.id, presente.item);
    if (!item) { cv.hidden = true; return; }
    var cor = AvatarDesenho.temCor(item.id) ? (c.grupoDeCor === 'cabelo' ? PALETA_CABELO : PALETA_ROUPA)[0] : null;
    Promise.all([AvatarDesenho.imagem(c.id, item.id), item.frente ? AvatarDesenho.imagem(c.id, item.frente) : null]).then(function (imgs) {
      var r = item.recorte || [0, 0, 512, 512], w = r[2] - r[0], h = r[3] - r[1];
      var e = Math.min(cv.width * .9 / w, cv.height * .9 / h), dw = w * e, dh = h * e;
      imgs.forEach(function (img) {
        if (!img) return;
        var parte = document.createElement('canvas');
        parte.width = cv.width; parte.height = cv.height;
        AvatarDesenho.desenhar(parte.getContext('2d'), img, cor, [r[0], r[1], w, h], [(cv.width - dw) / 2, (cv.height - dh) / 2, dw, dh], item.clarear);
        cv.getContext('2d').drawImage(parte, 0, 0);
      });
    });
  }

  // Moeda da recompensa de missão (mesmas cores da moeda da loja).
  // Moeda: imagem "moeda" do design ELEMENTOS VISUAIS do Canva.
  function desenharMoeda(cv) {
    var img = new Image();
    img.onload = function () {
      var e = Math.min(cv.width * .8 / img.width, cv.height * .8 / img.height), w = img.width * e, h = img.height * e;
      cv.getContext('2d').drawImage(img, (cv.width - w) / 2, (cv.height - h) / 2, w, h);
    };
    img.src = 'imagens/elementos/moeda.webp';
  }

  function fechar() {
    clearTimeout(proximo);
    fila = [];
    if (fundo) fundo.remove();
    fundo = null;
    document.querySelector('.mesa').inert = false;
    if (aoFechar) { var avisar = aoFechar; aoFechar = null; avisar(); }
  }

  // Clicar fora ou apertar Esc não fecha, para não perder o presente sem querer; LATER fecha e guarda.
  function abrirJanela() {
    clearTimeout(proximo);
    if (fundo) fundo.remove();
    var presente = fila[0], janela = document.createElement('div');
    fundo = janela;
    janela.className = 'fundo-janela';
    janela.innerHTML = '<div class="janela janela-presente" role="dialog" aria-modal="true" aria-labelledby="presente-titulo">' +
      '<h2 id="presente-titulo">' + colorir('WELL DONE!') + '<small>' + colorir(presente.caixa ? 'YOU GOT A SURPRISE BOX!' : 'YOU RECEIVED A GIFT!') + '</small></h2>' +
      '<button id="presente-caixa" class="presente" type="button" aria-label="Open the gift">' + CAIXA + '</button>' +
      '<p id="presente-texto" aria-live="polite">CLICK THE GIFT TO OPEN IT!</p>' +
      '<div class="janela-botoes" id="presente-botoes"><button id="presente-depois" class="opcao opcao-cancelar" type="button">LATER</button></div></div>';
    document.body.appendChild(janela);
    document.querySelector('.mesa').inert = true;
    el('presente-depois').onclick = fechar;
    el('presente-caixa').onclick = function () { resgatar(presente, janela); };
    el('presente-caixa').focus();
    // A fanfarra toca só na primeira vez que cada presente aparece.
    if (!tocados[presente.id]) { tocados[presente.id] = true; trompete(); }
  }

  function resgatar(presente, janela) {
    var caixa = el('presente-caixa');
    if (caixa.disabled) return;
    if (contexto) contexto.resume(); // som ainda bloqueado pelo navegador: libera neste clique (inclusive pelo teclado)
    caixa.disabled = true;
    caixa.classList.add('abrindo');
    el('presente-texto').textContent = '\u00a0';
    sbAluno.rpc(presente.rpc || 'resgatar_recompensa', presente.args || { p_recompensa: presente.id }).then(function (r) {
      if (r.error || !r.data || !r.data.ok) throw r.error || new Error(r.data && r.data.erro);
      Object.assign(presente, r.data.premio);
      if (fundo === janela) revelar(presente, janela);
    }).catch(function (e) {
      console.warn('Presente:', e);
      if (fundo !== janela) return;
      caixa.classList.remove('abrindo');
      caixa.disabled = false;
      el('presente-texto').textContent = 'Oops! It did not open. Click the gift to try again!';
    });
  }

  function revelar(presente, janela) {
    fila.shift();
    var caixa = el('presente-caixa'), quadro = janela.firstChild;
    caixa.classList.remove('abrindo');
    caixa.classList.add('aberto');
    el('presente-botoes').hidden = true;
    for (var i = 0; i < 32; i++) {
      var p = document.createElement('i');
      p.className = 'confete' + (i % 2 ? ' estrela' : '');
      p.style.cssText = 'background:' + CORES[i % CORES.length] + ';--x:' + (Math.random() * 560 - 280) + 'px;--y:' + (Math.random() * 460 - 270) + 'px;--g:' + Math.random() * 720 + 'deg';
      janela.appendChild(p);
    }
    setTimeout(function () {
      if (fundo !== janela) return;
      var cv = document.createElement('canvas');
      cv.width = cv.height = 400;
      cv.className = 'presente-item';
      if (presente.moedas) desenharMoeda(cv); else desenharItem(cv, presente);
      caixa.replaceWith(cv);
      el('presente-titulo').innerHTML = colorir('CONGRATULATIONS!') + '<small>' + colorir(presente.moedas ? 'YOU WON COINS!' : 'YOU UNLOCKED A NEW ITEM!') + '</small>';
      if (presente.moedas) el('presente-texto').innerHTML = '<b>+' + presente.moedas + ' COINS</b>';
      else el('presente-texto').innerHTML = '<b>' + nomeDe(presente) + '</b> <span class="presente-categoria">' + (NOMES[presente.categoria] || presente.categoria).toUpperCase() + '</span>';
      var botoes = el('presente-botoes');
      botoes.hidden = false;
      if (fila.length) {
        botoes.innerHTML = '<button class="opcao opcao-sair" type="button">NEXT GIFT</button>';
        botoes.firstChild.onclick = abrirJanela;
        proximo = setTimeout(abrirJanela, 4000);
      } else if (presente.moedas) {
        botoes.innerHTML = '<button class="opcao opcao-sair" type="button">OK</button>';
        botoes.firstChild.onclick = fechar;
      } else {
        botoes.innerHTML = '<button class="opcao opcao-sair" type="button">GO TO MY AVATAR</button><button class="opcao opcao-cancelar" type="button">OK</button>';
        botoes.firstChild.onclick = function () { aoFechar = null; fechar(); window.location.href = 'avatar.html'; };
        botoes.lastChild.onclick = fechar;
      }
      botoes.firstChild.focus();
    }, 600);
  }

  // Busca os presentes pendentes deste nível e abre o primeiro, se houver. Presente de um nível que a criança não
  // consegue mais abrir (arquivado, desativado ou de outra série) vem com nivel = null e aparece em qualquer nível.
  // naTela(): confere, quando a resposta chega, se a criança ainda está na tela do nível (e não num jogo).
  function mostrar(nivel, naTela) {
    if (fundo || buscando) return;
    buscando = true;
    sbAluno.rpc('meus_presentes').then(function (r) {
      buscando = false;
      if (r.error) throw r.error;
      if (!naTela()) return;
      fila = (r.data || []).filter(function (p) { return p.nivel == null || p.nivel === nivel; });
      if (fila.length) abrirJanela();
    }).catch(function (e) { buscando = false; console.warn('Presentes:', e); });
  }
  // Abre um único presente já conhecido (missões). depois(): chamada quando a janela fecha.
  function abrir(presente, depois) {
    if (fundo) return;
    aoFechar = depois;
    fila = [presente];
    abrirJanela();
  }
  return { mostrar: mostrar, abrir: abrir, nomeDe: nomeDe, desenharItem: desenharItem, CAIXA: CAIXA };
})();
