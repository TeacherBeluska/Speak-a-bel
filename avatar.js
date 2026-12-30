// Página "Meu avatar": jogo de vestir.
// Dados das peças, camadas, paletas e avatar padrão: avatar-itens.js
// Salvamento: avatar-armazenamento.js
(function () {
  var login = sessionStorage.getItem('login');
  var TAMANHO = 512;           // tamanho dos PNGs das peças
  var MINIATURA = 160;         // tamanho interno das miniaturas

  // ---------- Estado central ----------
  // estado.selecao[categoria] = id da peça (null = peça retirada); estado.acessorios = até 2 ids (o mais antigo primeiro);
  // estado.cores[grupoDeCor] = cor em hexadecimal. "base" = última configuração salva ou carregada.
  var estado = { selecao: {}, acessorios: [], cores: {} };
  var base = '';
  var categoriaAtiva = CATEGORIAS[0].id;

  var porId = {};              // categoria -> objeto da categoria
  CATEGORIAS.forEach(function (c) { porId[c.id] = c; });

  function temCor(idPeca) { return AvatarDesenho.temCor(idPeca); }
  function existe(categoria, idPeca) {
    return !!porId[categoria] && !!itemDe(categoria, idPeca);
  }
  function paletaDe(categoria) { return porId[categoria].grupoDeCor === 'cabelo' ? PALETA_CABELO : PALETA_ROUPA; }
  function corDe(categoria) { return estado.cores[porId[categoria].grupoDeCor] || paletaDe(categoria)[0]; }

  function copiar(obj) { return JSON.parse(JSON.stringify(obj)); }
  function assinatura(s) {
    // Texto que identifica a configuração; serve para saber se houve alteração não salva.
    var sel = {};
    Object.keys(s.selecao).sort().forEach(function (k) { sel[k] = s.selecao[k]; });
    var cores = {};
    Object.keys(s.cores).sort().forEach(function (k) { cores[k] = s.cores[k]; });
    return JSON.stringify({ selecao: sel, acessorios: s.acessorios, cores: cores });
  }
  function temAlteracao() { return assinatura(estado) !== base; }

  // Aplica uma configuração salva, descartando peças que não existem mais no catálogo.
  function aplicar(config) {
    var valida = AvatarDesenho.normalizar(config);
    estado.selecao = valida.selecao;
    estado.acessorios = valida.acessorios;
    estado.cores = valida.cores;
  }

  // ---------- Imagens ----------
  // Funções em avatar-desenho.js, compartilhadas com o retrato da página EXPLORE.
  var imagem = AvatarDesenho.imagem;
  var itemDe = AvatarDesenho.itemDe;
  var desenhar = AvatarDesenho.desenhar;

  // ---------- Avatar em camadas ----------
  // Cada camada é um canvas fixo, empilhado na ordem de CAMADAS. Uma seleção redesenha só
  // as camadas da categoria alterada; o avatar não é recriado.
  var palco = document.getElementById('avatar');
  var canvasDasCamadas = CAMADAS.map(function (camada) {
    var cv = document.createElement('canvas');
    cv.width = TAMANHO; cv.height = TAMANHO;
    cv.className = 'camada';
    palco.appendChild(cv);
    return { camada: camada, canvas: cv, versao: 0 };
  });

  function pecaDaCamada(camada) {
    return AvatarDesenho.pecaDaCamada(camada, estado.selecao, estado.acessorios);
  }

  function redesenharCategoria(categoria) {
    canvasDasCamadas.forEach(function (c) {
      if (c.camada.categoria !== categoria) return;
      var idPeca = pecaDaCamada(c.camada);
      var versao = ++c.versao;  // descarta desenhos antigos se a criança clicar rápido
      var ctx = c.canvas.getContext('2d');
      if (!idPeca) { ctx.clearRect(0, 0, TAMANHO, TAMANHO); return; }
      imagem(categoria, idPeca).then(function (img) {
        if (versao !== c.versao) return;
        ctx.clearRect(0, 0, TAMANHO, TAMANHO);
        var item = AvatarDesenho.itemDaPeca(categoria, idPeca);
        if (img) desenhar(ctx, img, temCor(idPeca) ? corDe(categoria) : null, null, null, item && item.clarear);
      });
    });
  }
  function redesenharTudo() { CATEGORIAS.forEach(function (c) { redesenharCategoria(c.id); }); }

  // ---------- Miniaturas ----------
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

  // ---------- Barra de categorias ----------
  var barra = document.getElementById('categorias');
  var botoesCategoria = {};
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
    botoesCategoria[c.id] = { botao: bt, icone: icone };
  });
  function atualizarIcone(categoria) {
    var c = porId[categoria];
    var id = c.maximo ? (estado.acessorios[estado.acessorios.length - 1] || c.itens[0].id) : estado.selecao[categoria];
    var item = itemDe(categoria, id) || c.itens[0];
    desenharMiniatura(botoesCategoria[categoria].icone, categoria, item);
  }

  // ---------- Área de seleção ----------
  var grade = document.getElementById('itens');
  var paleta = document.getElementById('paleta');
  var cartoes = {};            // id da peça -> botão
  var cartaoRetirar = null;    // quadrado com X da categoria aberta (se houver)

  function estaSelecionado(categoria, idPeca) {
    if (porId[categoria].maximo) {
      return idPeca === null ? estado.acessorios.length === 0 : estado.acessorios.indexOf(idPeca) !== -1;
    }
    return estado.selecao[categoria] === idPeca;
  }

  function abrirCategoria(categoria) {
    categoriaAtiva = categoria;
    Object.keys(botoesCategoria).forEach(function (k) {
      var ativo = k === categoria;
      botoesCategoria[k].botao.classList.toggle('ativa', ativo);
      botoesCategoria[k].botao.setAttribute('aria-selected', ativo ? 'true' : 'false');
    });
    var c = porId[categoria];
    grade.innerHTML = '';
    cartoes = {};
    cartaoRetirar = null;
    if (!c.obrigatoria) {
      // Quadrado com X: retira a peça (em ACCESSORIES, retira os dois acessórios).
      cartaoRetirar = document.createElement('button');
      cartaoRetirar.type = 'button';
      cartaoRetirar.className = 'cartao cartao-retirar';
      cartaoRetirar.setAttribute('aria-label', 'None');
      cartaoRetirar.innerHTML = '<span aria-hidden="true">&#10005;</span>';
      cartaoRetirar.addEventListener('click', function () { escolher(categoria, null); });
      grade.appendChild(cartaoRetirar);
    }
    c.itens.filter(function (item) { return AvatarDesenho.disponivel(categoria, item.id); }).forEach(function (item) {
      var bt = document.createElement('button');
      bt.type = 'button';
      bt.className = 'cartao';
      bt.setAttribute('aria-label', item.id);
      var cv = document.createElement('canvas');
      cv.width = cv.height = MINIATURA;
      bt.appendChild(cv);
      bt.addEventListener('click', function () { escolher(categoria, item.id); });
      grade.appendChild(bt);
      cartoes[item.id] = { botao: bt, canvas: cv, item: item };
      desenharMiniatura(cv, categoria, item);
    });
    grade.scrollTop = 0;
    marcarSelecionados();
    montarPaleta();
  }

  function marcarSelecionados() {
    Object.keys(cartoes).forEach(function (id) {
      var sel = estaSelecionado(categoriaAtiva, id);
      cartoes[id].botao.classList.toggle('selecionado', sel);
      cartoes[id].botao.setAttribute('aria-pressed', sel ? 'true' : 'false');
    });
    if (cartaoRetirar) {
      var vazio = estaSelecionado(categoriaAtiva, null);
      cartaoRetirar.classList.toggle('selecionado', vazio);
      cartaoRetirar.setAttribute('aria-pressed', vazio ? 'true' : 'false');
    }
  }

  function montarPaleta() {
    var c = porId[categoriaAtiva];
    var usaCor = c.itens.some(function (i) { return temCor(i.id); });
    paleta.innerHTML = '';
    paleta.hidden = !usaCor;
    if (!usaCor) return;
    paletaDe(categoriaAtiva).forEach(function (cor) {
      var bt = document.createElement('button');
      bt.type = 'button';
      bt.className = 'cor';
      bt.style.background = cor;
      bt.setAttribute('aria-label', cor);
      bt.classList.toggle('selecionada', corDe(categoriaAtiva) === cor);
      bt.addEventListener('click', function () { escolherCor(cor); });
      paleta.appendChild(bt);
    });
  }

  // ---------- Regras de seleção ----------
  function escolher(categoria, idPeca) {
    var c = porId[categoria];
    if (idPeca === null && c.obrigatoria) return;
    if (c.maximo && idPeca === null) {
      if (estado.acessorios.length === 0) return;
      estado.acessorios = [];
    } else if (c.maximo) {
      var pos = estado.acessorios.indexOf(idPeca);
      if (pos !== -1) {
        estado.acessorios.splice(pos, 1);            // clicar de novo remove
      } else {
        estado.acessorios.push(idPeca);
        if (estado.acessorios.length > c.maximo) estado.acessorios.shift();  // sai o mais antigo
      }
    } else {
      if (estado.selecao[categoria] === idPeca) return;  // uma peça por categoria, sempre ativa
      estado.selecao[categoria] = idPeca;
      if (idPeca) {
        // Traje retira camisa e calça; camisa ou calça retira o traje.
        AvatarDesenho.categoriasRetiradas(categoria, idPeca, estado.selecao).forEach(function (k) {
          if (!estado.selecao[k]) return;
          estado.selecao[k] = null;
          redesenharCategoria(k);
          atualizarIcone(k);
        });
      }
    }
    redesenharCategoria(categoria);
    marcarSelecionados();
    atualizarIcone(categoria);
    atualizarBotaoSalvar();
  }

  function escolherCor(cor) {
    var grupo = porId[categoriaAtiva].grupoDeCor;
    if (estado.cores[grupo] === cor) return;
    estado.cores[grupo] = cor;
    CATEGORIAS.forEach(function (c) {
      if (c.grupoDeCor !== grupo) return;
      redesenharCategoria(c.id);
      atualizarIcone(c.id);
    });
    Object.keys(cartoes).forEach(function (id) {
      if (temCor(id)) desenharMiniatura(cartoes[id].canvas, categoriaAtiva, cartoes[id].item);
    });
    montarPaleta();
    atualizarBotaoSalvar();
  }

  // ---------- Salvar ----------
  var botaoSalvar = document.getElementById('salvar');
  var aviso = document.getElementById('aviso');

  function atualizarBotaoSalvar() {
    botaoSalvar.classList.toggle('pendente', temAlteracao());
  }

  function mostrarAviso(texto, erro) {
    aviso.textContent = texto;
    aviso.classList.toggle('erro', !!erro);
    aviso.classList.add('visivel');
    clearTimeout(mostrarAviso.t);
    mostrarAviso.t = setTimeout(function () { aviso.classList.remove('visivel'); }, 2200);
  }

  function salvar() {
    botaoSalvar.disabled = true;
    var configuracao = copiar(estado);
    return ArmazenamentoAvatar.salvar(login, configuracao).then(function () {
      base = assinatura(configuracao);
      atualizarBotaoSalvar();
      mostrarAviso('Saved!');
    }, function () {
      mostrarAviso('Could not save. Try again.', true);
      throw new Error('falha ao salvar');
    }).finally(function () { botaoSalvar.disabled = false; });
  }
  botaoSalvar.addEventListener('click', function () { salvar().catch(function () {}); });

  // ---------- Aviso ao sair sem salvar ----------
  var janela = document.getElementById('janela-sair');
  var destinoPendente = null;
  var saindo = false;

  // Sair pelas setas do livro: a folha vira, como na AVATAR SHOP (sem animação com
  // "reduzir movimento" ou em tela estreita).
  var livro = document.querySelector('.livro');
  var semMovimento = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var telaEstreita = window.matchMedia('(orientation: portrait) and (max-width: 600px)');
  function sair(link) {
    saindo = true;
    if (semMovimento || telaEstreita.matches || !link.classList.contains('aba')) { window.location.href = link.href; return; }
    livro.classList.toggle('esq', link.dataset.virar === 'esq');
    livro.classList.add('virando');
    setTimeout(function () { window.location.href = link.href; }, 750);
  }
  window.addEventListener('pageshow', function () { saindo = false; livro.classList.remove('virando', 'esq'); });

  // Navegação interna: qualquer link da página passa pela confirmação quando há alteração não salva.
  document.addEventListener('click', function (evento) {
    var link = evento.target.closest && evento.target.closest('a[href]');
    if (!link) return;
    evento.preventDefault();
    if (saindo) return;
    if (!temAlteracao()) { sair(link); return; }
    destinoPendente = link;
    janela.hidden = false;
    document.getElementById('sair-salvar').focus();
  });
  document.getElementById('sair-salvar').addEventListener('click', function () {
    salvar().then(function () { janela.hidden = true; sair(destinoPendente); }, function () {});
  });
  document.getElementById('sair-sem-salvar').addEventListener('click', function () { janela.hidden = true; sair(destinoPendente); });
  document.getElementById('sair-cancelar').addEventListener('click', function () {
    janela.hidden = true;
    destinoPendente = null;
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && !janela.hidden) document.getElementById('sair-cancelar').click();
  });

  // Recarregar ou fechar a aba: o navegador só permite a confirmação dele, com texto próprio.
  window.addEventListener('beforeunload', function (evento) {
    if (saindo || !temAlteracao()) return;
    evento.preventDefault();
    evento.returnValue = '';
  });

  // ---------- Início ----------
  // Primeiro os itens comprados na AVATAR SHOP, para mostrar só os que a criança possui.
  // Antes de tudo, o catálogo da loja (banco), para as peças compradas existirem.
  CATALOGO_LOJA.then(function () { return ArmazenamentoAvatar.loja(); }).then(function (loja) {
    AvatarDesenho.definirPossuidos(loja ? loja.meus : []);
    return ArmazenamentoAvatar.carregar(login);
  }).then(function (salvo) {
    aplicar(salvo || AVATAR_PADRAO);
    base = assinatura(estado);
    redesenharTudo();
    CATEGORIAS.forEach(function (c) { atualizarIcone(c.id); });
    abrirCategoria(categoriaAtiva);
    atualizarBotaoSalvar();
  });
})();
