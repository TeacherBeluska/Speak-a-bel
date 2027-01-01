// AVATAR SHOP: provador e compra de itens do avatar com as moedas ganhas nos jogos.
// Catálogo e desenho: avatar-itens.js e avatar-desenho.js (os mesmos de "Meu avatar").
// Saldo, itens à venda, itens comprados e a compra: banco (funções minha_loja e comprar_item),
// por avatar-armazenamento.js. A loja nunca grava o avatar: o provador é só uma pré-visualização.
(function () {
  var TAMANHO = 512;           // tamanho dos PNGs das peças
  var MINIATURA = 160;         // tamanho interno das miniaturas
  var NOMES = { 'HAIR': 'Hair', 'TOP HAIR': 'Top hair', 'ACCESSORIES': 'Accessory', 'SHIRTS': 'Shirt',
                'PANTS': 'Pants', 'OUTFITS': 'Outfit', 'HATS': 'Hat', 'SHOES': 'Shoes', 'SKIN': 'Skin',
                'EYES': 'Eyes', 'EYEBROWS': 'Eyebrows', 'MOUTH': 'Mouth' };

  var porId = {};
  CATEGORIAS.forEach(function (c) { porId[c.id] = c; });
  var imagem = AvatarDesenho.imagem, itemDe = AvatarDesenho.itemDe, desenhar = AvatarDesenho.desenhar;

  // prova = avatar no provador (começa igual ao avatar salvo). loja = dados do banco.
  var prova = { selecao: {}, acessorios: [], cores: {} };
  var salvo = null;            // avatar salvo da criança (o X de SKIN, EYES e MOUTH volta para ele)
  var loja = { saldo: 0, itens: {}, meus: {} };
  var categoriaAtiva = null;

  function temCor(id) { return AvatarDesenho.temCor(id); }
  function paletaDe(categoria) { return porId[categoria].grupoDeCor === 'cabelo' ? PALETA_CABELO : PALETA_ROUPA; }
  function corDe(categoria) { return prova.cores[porId[categoria].grupoDeCor] || paletaDe(categoria)[0]; }
  function possui(id) { return !!loja.meus[id]; }
  // Na vitrine: itens da loja à venda, mais os já comprados (mesmo que tenham saído da venda).
  function naVitrine(item) { var d = loja.itens[item.id]; return !!item.loja && !!d && (d.a_venda || possui(item.id)); }
  function nomeDe(categoria, item) {
    if (item.nome) return item.nome;   // nome cadastrado no painel (Shop)
    var n = (item.id.match(/(\d+)(-COR)?$/) || [])[1] || '';
    return (loja.itens[item.id].premium ? 'Premium ' : '') + NOMES[categoria] + ' ' + n;
  }
  var MOEDA = '<img class="moeda" src="imagens/elementos/moeda.webp" alt="">';

  // ---------- Avatar em camadas (como em "Meu avatar") ----------
  var palco = document.getElementById('avatar');
  var camadas = CAMADAS.map(function (camada) {
    var cv = document.createElement('canvas');
    cv.width = cv.height = TAMANHO;
    cv.className = 'camada';
    palco.appendChild(cv);
    return { camada: camada, canvas: cv, versao: 0 };
  });
  function pecaDaCamada(camada) {
    return AvatarDesenho.pecaDaCamada(camada, prova.selecao, prova.acessorios);
  }
  function redesenharCategoria(categoria) {
    camadas.forEach(function (c) {
      if (c.camada.categoria !== categoria) return;
      var id = pecaDaCamada(c.camada);
      var versao = ++c.versao;
      var ctx = c.canvas.getContext('2d');
      if (!id) { ctx.clearRect(0, 0, TAMANHO, TAMANHO); return; }
      imagem(categoria, id).then(function (img) {
        if (versao !== c.versao) return;
        ctx.clearRect(0, 0, TAMANHO, TAMANHO);
        var item = AvatarDesenho.itemDaPeca(categoria, id);
        if (img) desenhar(ctx, img, temCor(id) ? corDe(categoria) : null, null, null, item && item.clarear);
      });
    });
  }

  function desenharMiniatura(cv, categoria, item) {
    var ctx = cv.getContext('2d');
    // Cabelo com franja junto (campo "frente"): a miniatura mostra as duas partes.
    Promise.all([imagem(categoria, item.id), item.frente ? imagem(categoria, item.frente) : null]).then(function (imgs) {
      ctx.clearRect(0, 0, cv.width, cv.height);
      var r = item.recorte || [0, 0, TAMANHO, TAMANHO];
      var w = r[2] - r[0], h = r[3] - r[1];
      var escala = Math.min((cv.width * 0.84) / w, (cv.height * 0.84) / h, 3);
      var dw = w * escala, dh = h * escala;
      // Cada parte num canvas próprio: a cor de uma parte não pode apagar a outra.
      imgs.forEach(function (img) {
        if (!img) return;
        var parte = document.createElement('canvas');
        parte.width = cv.width; parte.height = cv.height;
        desenhar(parte.getContext('2d'), img, temCor(item.id) ? corDe(categoria) : null,
          [r[0], r[1], w, h], [(cv.width - dw) / 2, (cv.height - dh) / 2, dw, dh], item.clarear);
        ctx.drawImage(parte, 0, 0);
      });
    });
  }

  // ---------- Barra de categorias (todas as de "Meu avatar") ----------
  var barra = document.getElementById('categorias');
  var botoes = {};
  CATEGORIAS.forEach(function (c) {
    var bt = document.createElement('button');
    bt.type = 'button';
    bt.className = 'categoria';
    bt.setAttribute('role', 'tab');
    var icone = document.createElement('canvas');
    icone.width = icone.height = 96;
    icone.className = 'categoria-icone';
    var rotulo = document.createElement('span');
    rotulo.textContent = c.id;
    bt.appendChild(icone);
    bt.appendChild(rotulo);
    bt.addEventListener('click', function () { abrirCategoria(c.id); });
    barra.appendChild(bt);
    botoes[c.id] = { botao: bt, icone: icone };
  });
  function atualizarIcone(categoria) {
    var c = porId[categoria];
    var id = c.maximo ? prova.acessorios[prova.acessorios.length - 1] : prova.selecao[categoria];
    var item = itemDe(categoria, id) || c.itens.filter(naVitrine)[0] || c.itens[0];
    if (item) desenharMiniatura(botoes[categoria].icone, categoria, item);
  }

  // ---------- Vitrine da categoria ----------
  var grade = document.getElementById('itens');
  var paleta = document.getElementById('paleta');
  var emBreve = document.getElementById('em-breve');
  var produtos = {};           // id -> { cartao, canvas, item, rodape }

  function estaNaProva(categoria, id) {
    return porId[categoria].maximo ? prova.acessorios.indexOf(id) !== -1 : prova.selecao[categoria] === id;
  }

  function montarRodape(p) {
    // Já comprado: OWNED. Disponível: botão com o preço (só ele inicia a compra).
    p.rodape.innerHTML = '';
    if (possui(p.item.id)) {
      var tag = document.createElement('span');
      tag.className = 'possui';
      tag.textContent = 'OWNED';
      p.rodape.appendChild(tag);
      return;
    }
    var bt = document.createElement('button');
    bt.type = 'button';
    bt.className = 'preco';
    bt.innerHTML = MOEDA + '<span>' + loja.itens[p.item.id].preco + '</span>';
    bt.setAttribute('aria-label', 'Buy ' + nomeDe(categoriaAtiva, p.item) + ' for ' + loja.itens[p.item.id].preco + ' coins');
    bt.addEventListener('click', function () { iniciarCompra(categoriaAtiva, p.item); });
    p.rodape.appendChild(bt);
  }

  function abrirCategoria(categoria) {
    categoriaAtiva = categoria;
    Object.keys(botoes).forEach(function (k) {
      botoes[k].botao.classList.toggle('ativa', k === categoria);
      botoes[k].botao.setAttribute('aria-selected', k === categoria ? 'true' : 'false');
    });
    grade.innerHTML = '';
    produtos = {};
    cartaoRetirar = null;
    var itens = porId[categoria].itens.filter(naVitrine);
    grade.hidden = itens.length === 0;
    emBreve.hidden = itens.length > 0;
    if (itens.length) montarRetirar(categoria);
    itens.forEach(function (item) {
      var caixa = document.createElement('div');
      caixa.className = 'produto';
      var cartao = document.createElement('button');
      cartao.type = 'button';
      cartao.className = 'cartao';
      cartao.setAttribute('aria-label', 'Try on ' + nomeDe(categoria, item));
      var cv = document.createElement('canvas');
      cv.width = cv.height = MINIATURA;
      cartao.appendChild(cv);
      if (loja.itens[item.id].premium) {
        var selo = document.createElement('span');
        selo.className = 'selo-premium';
        selo.textContent = 'PREMIUM';
        cartao.appendChild(selo);
      }
      // Etiqueta do painel (NEW, LIMITED...), independente do PREMIUM.
      if (loja.itens[item.id].etiqueta) {
        var fita = document.createElement('span');
        fita.className = 'etiqueta-item';
        fita.textContent = loja.itens[item.id].etiqueta;
        cartao.appendChild(fita);
      }
      cartao.addEventListener('click', function () { experimentar(categoria, item.id); });
      var rodape = document.createElement('div');
      caixa.appendChild(cartao);
      caixa.appendChild(rodape);
      grade.appendChild(caixa);
      produtos[item.id] = { cartao: cartao, canvas: cv, item: item, rodape: rodape };
      montarRodape(produtos[item.id]);
      desenharMiniatura(cv, categoria, item);
    });
    grade.scrollTop = 0;
    marcarProva();
    montarPaleta(itens);
  }

  function marcarProva() {
    Object.keys(produtos).forEach(function (id) {
      var sel = estaNaProva(categoriaAtiva, id);
      produtos[id].cartao.classList.toggle('selecionado', sel);
      produtos[id].cartao.setAttribute('aria-pressed', sel ? 'true' : 'false');
    });
    if (cartaoRetirar) {
      var c = porId[categoriaAtiva];
      var vazio = c.maximo ? prova.acessorios.length === 0
        : c.obrigatoria ? prova.selecao[categoriaAtiva] === salvo.selecao[categoriaAtiva]
        : !prova.selecao[categoriaAtiva];
      cartaoRetirar.classList.toggle('selecionado', vazio);
      cartaoRetirar.setAttribute('aria-pressed', vazio ? 'true' : 'false');
    }
  }

  // Quadrado com X (pedido de Bel): tira do provador a peça experimentada, como em "Meu avatar".
  // SKIN, EYES e MOUTH não ficam vazias: o X volta para a peça do avatar salvo. Em ACCESSORIES, tira os dois.
  var cartaoRetirar = null;
  function montarRetirar(categoria) {
    var caixa = document.createElement('div');
    caixa.className = 'produto';
    cartaoRetirar = document.createElement('button');
    cartaoRetirar.type = 'button';
    cartaoRetirar.className = 'cartao cartao-retirar';
    cartaoRetirar.setAttribute('aria-label', porId[categoria].obrigatoria ? 'Back to my avatar' : 'Remove');
    cartaoRetirar.innerHTML = '<span aria-hidden="true">&#10005;</span>';
    cartaoRetirar.addEventListener('click', function () { retirar(categoria); });
    caixa.appendChild(cartaoRetirar);
    grade.appendChild(caixa);
  }
  function retirar(categoria) {
    var c = porId[categoria];
    if (c.maximo) prova.acessorios = [];
    else prova.selecao[categoria] = c.obrigatoria ? salvo.selecao[categoria] : null;
    redesenharCategoria(categoria);
    atualizarIcone(categoria);
    marcarProva();
  }

  // Paleta: muda a cor só no provador (a cor salva do avatar não muda).
  function montarPaleta(itens) {
    var usaCor = itens.some(function (i) { return temCor(i.id); });
    paleta.innerHTML = '';
    paleta.hidden = !usaCor;
    if (!usaCor) return;
    paletaDe(categoriaAtiva).forEach(function (cor) {
      var bt = document.createElement('button');
      bt.type = 'button';
      bt.className = 'cor' + (corDe(categoriaAtiva) === cor ? ' selecionada' : '');
      bt.style.background = cor;
      bt.setAttribute('aria-label', cor);
      bt.addEventListener('click', function () { escolherCor(cor, itens); });
      paleta.appendChild(bt);
    });
  }
  function escolherCor(cor, itens) {
    var grupo = porId[categoriaAtiva].grupoDeCor;
    prova.cores[grupo] = cor;
    CATEGORIAS.forEach(function (c) {
      if (c.grupoDeCor !== grupo) return;
      redesenharCategoria(c.id);
      atualizarIcone(c.id);
    });
    Object.keys(produtos).forEach(function (id) {
      if (temCor(id)) desenharMiniatura(produtos[id].canvas, categoriaAtiva, produtos[id].item);
    });
    montarPaleta(itens);
  }

  // ---------- Provador: clicar no quadradinho só experimenta (nunca compra nem grava) ----------
  // Mesmas regras de "Meu avatar": uma peça por categoria; até 2 acessórios (o 3º substitui o mais antigo;
  // clicar de novo retira); traje retira camisa e calça, e vice-versa.
  function experimentar(categoria, id) {
    var c = porId[categoria];
    if (c.maximo) {
      var pos = prova.acessorios.indexOf(id);
      if (pos !== -1) prova.acessorios.splice(pos, 1);
      else {
        prova.acessorios.push(id);
        if (prova.acessorios.length > c.maximo) prova.acessorios.shift();
      }
    } else {
      if (prova.selecao[categoria] === id) return;
      prova.selecao[categoria] = id;
      AvatarDesenho.categoriasRetiradas(categoria, id, prova.selecao).forEach(function (k) {
        if (!prova.selecao[k]) return;
        prova.selecao[k] = null;
        redesenharCategoria(k);
        atualizarIcone(k);
      });
    }
    redesenharCategoria(categoria);
    atualizarIcone(categoria);
    marcarProva();
  }

  // ---------- Compra ----------
  var janelaCompra = document.getElementById('janela-compra');
  var janelaSemSaldo = document.getElementById('janela-sem-saldo');
  var botaoSim = document.getElementById('compra-sim');
  var emCompra = null;         // { categoria, item }

  function mostrarSaldo() { document.getElementById('saldo').textContent = loja.saldo; }

  function semSaldo() {
    janelaSemSaldo.hidden = false;
    document.getElementById('sem-saldo-ok').focus();
  }

  function iniciarCompra(categoria, item) {
    var preco = loja.itens[item.id].preco;
    if (loja.saldo < preco) { semSaldo(); return; }   // o banco confere de novo na compra
    emCompra = { categoria: categoria, item: item };
    desenharMiniatura(document.getElementById('compra-imagem'), categoria, item);
    document.getElementById('compra-nome').textContent = nomeDe(categoria, item);
    document.getElementById('compra-preco').textContent = preco;
    document.getElementById('compra-saldo').textContent = loja.saldo;
    document.getElementById('compra-depois').textContent = loja.saldo - preco;
    janelaCompra.hidden = false;
    document.getElementById('compra-nao').focus();
  }

  function fecharCompra() { janelaCompra.hidden = true; emCompra = null; }

  botaoSim.addEventListener('click', function () {
    if (!emCompra) return;
    var atual = emCompra;
    botaoSim.disabled = true;
    ArmazenamentoAvatar.comprar(atual.item.id).then(function (r) {
      if (typeof r.saldo === 'number') { loja.saldo = r.saldo; mostrarSaldo(); }
      fecharCompra();
      if (r.ok || r.erro === 'ja_possui') {
        loja.meus[atual.item.id] = true;
        if (produtos[atual.item.id]) montarRodape(produtos[atual.item.id]);
        if (r.ok) mostrarAviso("It's yours! You can wear it in My avatar.");
      } else if (r.erro === 'saldo_insuficiente') {
        semSaldo();
      } else {
        mostrarAviso('This item is not available.', true);
        abrirCategoria(categoriaAtiva);
      }
    }).catch(function (e) {
      console.warn('Compra:', e);
      fecharCompra();
      mostrarAviso('Could not buy the item. Try again.', true);
    }).finally(function () { botaoSim.disabled = false; });
  });
  document.getElementById('compra-nao').addEventListener('click', fecharCompra);
  document.getElementById('sem-saldo-ok').addEventListener('click', function () { janelaSemSaldo.hidden = true; });
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape') return;
    if (!janelaCompra.hidden && !botaoSim.disabled) fecharCompra();
    janelaSemSaldo.hidden = true;
  });

  var aviso = document.getElementById('aviso');
  function mostrarAviso(texto, erro) {
    aviso.textContent = texto;
    aviso.classList.toggle('erro', !!erro);
    aviso.classList.add('visivel');
    clearTimeout(mostrarAviso.t);
    mostrarAviso.t = setTimeout(function () { aviso.classList.remove('visivel'); }, 2600);
  }

  // ---------- Sair da loja: a folha vira, como na EXPLORE ----------
  var livro = document.querySelector('.livro');
  var semMovimento = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var telaEstreita = window.matchMedia('(orientation: portrait) and (max-width: 600px)');
  livro.querySelectorAll('a.aba').forEach(function (link) {
    link.addEventListener('click', function (e) {
      if (semMovimento || telaEstreita.matches) return;
      e.preventDefault();
      if (livro.classList.contains('virando')) return;
      livro.classList.toggle('esq', link.dataset.virar === 'esq');
      livro.classList.add('virando');
      setTimeout(function () { window.location.href = link.href; }, 750);
    });
  });
  window.addEventListener('pageshow', function () { livro.classList.remove('virando', 'esq'); });

  // ---------- Início ----------
  Promise.all([ArmazenamentoAvatar.loja(), ArmazenamentoAvatar.carregar(), CATALOGO_LOJA]).then(function (r) {
    var dados = r[0];
    if (!dados || !r[2]) {
      document.getElementById('erro').hidden = false;
      grade.hidden = true;
      return;
    }
    loja.saldo = dados.saldo;
    (dados.itens || []).forEach(function (i) { loja.itens[i.id] = i; });
    (dados.meus || []).forEach(function (id) { loja.meus[id] = true; });
    var valida = AvatarDesenho.normalizar(r[1] || AVATAR_PADRAO);
    prova = { selecao: valida.selecao, acessorios: valida.acessorios, cores: valida.cores };
    salvo = JSON.parse(JSON.stringify(prova));
    mostrarSaldo();
    CATEGORIAS.forEach(function (c) { redesenharCategoria(c.id); atualizarIcone(c.id); });
    // Abre a primeira categoria que tem itens na vitrine.
    var primeira = CATEGORIAS.filter(function (c) { return c.itens.some(naVitrine); })[0] || CATEGORIAS[0];
    abrirCategoria(primeira.id);
  });
})();
