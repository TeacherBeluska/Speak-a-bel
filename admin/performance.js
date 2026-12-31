// Aba PERFORMANCE: desempenho da turma e individual, jogos, erros frequentes, rótulos e mensagens.
// Todos os números vêm do banco (painel_desempenho e funções irmãs); sem registro, aparece NO DATA AVAILABLE YET.
var SEM_DADOS = 'NO DATA AVAILABLE YET';
var AZUL = '#257de0', LARANJA = '#f47230';
var NIVEIS = { muito_bom: 'MUITO BOM', bom: 'BOM', regular: 'REGULAR', ruim: 'RUIM', insuficiente: 'INSUFFICIENT DATA' };
var ORDEM_NIVEL = { ruim: 0, regular: 1, insuficiente: 2, bom: 3, muito_bom: 4 }; // quem precisa de acompanhamento primeiro
var TOLERANCIA = 5; // diferença, em pontos, até a qual a evolução é considerada estável
var area = document.getElementById('relatorio');
var filtro = { aba: 'turma', turma: null, aluno: null, modo: 'week', quantos: 8, nivel: 'todos', mensagens: 'todas' };
var dados = null, pedido = 0;
function el(id) { return document.getElementById(id); }

// ---------- Formatos ----------
function num(v, casas) { return Number(v).toLocaleString('pt-BR', { maximumFractionDigits: casas == null ? 1 : casas }); }
function pct(v) { return v == null ? '—' : num(v) + '%'; }
function traco(v, casas) { return v == null ? '—' : num(v, casas); }
function parte(a, b) { return a + b ? a * 100 / (a + b) : null; }
function tempo(seg) {
  if (seg == null) return '—';
  seg = Math.round(seg);
  if (seg < 60) return seg + ' s';
  if (seg < 3600) return Math.floor(seg / 60) + ' min' + (seg % 60 && seg < 600 ? ' ' + seg % 60 + ' s' : '');
  return Math.floor(seg / 3600) + ' h ' + Math.floor(seg % 3600 / 60) + ' min';
}
function iso(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
function dia(texto) { var p = texto.split('-'); return new Date(+p[0], p[1] - 1, +p[2]); }
function curta(texto) { return texto.slice(8, 10) + '/' + texto.slice(5, 7); }
function comAno(texto) { return curta(texto) + '/' + texto.slice(0, 4); }

// ---------- Período ----------
// Semanas começam na segunda-feira. CUSTOM: até 14 dias, por dia; até 120, por semana; acima, por mês.
function periodo() {
  var hoje = new Date(), de;
  if (filtro.modo === 'custom') {
    var a = el('de').value, b = el('ate').value;
    if (!a || !b || a > b) return null;
    var dias = Math.round((dia(b) - dia(a)) / 864e5) + 1;
    return { de: a, ate: b, grao: dias <= 14 ? 'day' : dias <= 120 ? 'week' : 'month' };
  }
  if (filtro.modo === 'week') de = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() - (hoje.getDay() + 6) % 7 - 7 * (filtro.quantos - 1));
  else de = new Date(hoje.getFullYear(), hoje.getMonth() - filtro.quantos + 1, 1);
  return { de: iso(de), ate: iso(hoje), grao: filtro.modo };
}
function fimDe(inicio, grao) {
  var d = dia(inicio);
  if (grao === 'week') d.setDate(d.getDate() + 6);
  if (grao === 'month') d = new Date(d.getFullYear(), d.getMonth() + 1, 0);
  return iso(d);
}
function rotuloPeriodo(inicio, grao) {
  return grao === 'month' ? dia(inicio).toLocaleDateString('pt-BR', { month: 'short' }).replace('.', '') + '/' + inicio.slice(2, 4) : curta(inicio);
}
function dicaPeriodo(inicio, grao) {
  if (grao === 'day') return comAno(inicio);
  if (grao === 'month') return dia(inicio).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
  return curta(inicio) + ' a ' + curta(fimDe(inicio, grao));
}

// Compara os dois últimos períodos com dados. Contagens (jogos, tempo) ignoram o período ainda em andamento, que está incompleto.
function tendencia(valores, p, o) {
  o = o || {};
  var l = [], hoje = iso(new Date());
  valores.forEach(function (v, i) { if (v != null && !(o.contagem && fimDe(dados.r.periodos[i].inicio, p.grao) >= hoje)) l.push(i); });
  if (l.length < 2) return '<span class="tendencia">Sem comparação ainda</span>';
  var a = valores[l[l.length - 2]], b = valores[l[l.length - 1]], d = b - a;
  var estavel = o.contagem ? Math.abs(d) <= a * .1 : Math.abs(d) < TOLERANCIA;
  var nome = estavel ? 'STABLE' : d > 0 ? (o.contagem ? 'INCREASING' : 'IMPROVING') : (o.contagem ? 'DECREASING' : 'DECLINING');
  var titulo = rotuloPeriodo(dados.r.periodos[l[l.length - 1]].inicio, p.grao) + ' comparado a ' + rotuloPeriodo(dados.r.periodos[l[l.length - 2]].inicio, p.grao);
  return '<span class="tendencia ' + (estavel ? '' : d > 0 ? 'sobe' : 'desce') + '" title="' + titulo + '">' + (estavel ? '→ ' : d > 0 ? '↑ ' : '↓ ') + nome + '</span>';
}
function variacao(agora, antes) {
  if (agora == null || antes == null) return '<span class="tendencia">Sem comparação ainda</span>';
  var d = agora - antes, estavel = Math.abs(d) < TOLERANCIA;
  return '<span class="tendencia ' + (estavel ? '' : d > 0 ? 'sobe' : 'desce') + '" title="Período anterior de mesma duração: ' + pct(antes) + '">' +
    (estavel ? '→ ' : d > 0 ? '↑ ' : '↓ ') + (d > 0 ? '+' : '') + num(d) + ' p.p.</span>';
}

// ---------- Pedaços da página ----------
function card(classe, rotulo, valor, detalhe) {
  return '<div class="card ' + classe + '"><span class="valor' + (valor == null ? ' sem' : '') + '">' + (valor == null ? SEM_DADOS : valor) + '</span><span class="rotulo">' + rotulo + '</span>' +
    (detalhe ? '<small>' + detalhe + '</small>' : '') + '</div>';
}
function semDados(texto) { return '<div class="sem-dados"><div>' + SEM_DADOS + (texto ? '<small>' + texto + '</small>' : '') + '</div></div>'; }
function nivel(n) { return '<span class="nivel ' + n + '">' + NIVEIS[n] + '</span>'; }
function tabela(colunas, linhas) { // coluna que começa com # é numérica
  return '<div class="tabela-rolagem"><table class="tabela"><thead><tr>' + colunas.map(function (c) { return c[0] === '#' ? '<th class="num">' + c.slice(1) + '</th>' : '<th>' + c + '</th>'; }).join('') +
    '</tr></thead><tbody>' + linhas.join('') + '</tbody></table></div>';
}
function notaUso(r) {
  return r.resumo.uso_desde ? 'Tempo medido desde ' + comAno(r.resumo.uso_desde) + '.' : 'O tempo começa a ser medido quando os alunos usarem a nova versão do site.';
}

// Gráficos de evolução: os mesmos para a turma e para o aluno. Preenchidos depois que o HTML entra na página.
var pendentes = [];
function blocoGrafico(titulo, nota, valores, g, etiqueta, vazio) {
  var tem = valores.some(function (v) { return v != null && v > 0; }), id = 'g' + pendentes.length;
  g.titulo = titulo;
  if (tem) pendentes.push([id, g]);
  return '<section class="bloco"><div class="topo-bloco"><h3>' + titulo + '</h3>' + (tem ? etiqueta : '') + '</div>' + (nota ? '<p class="nota">' + nota + '</p>' : '') +
    (tem ? '<div id="' + id + '"></div>' : semDados(vazio)) + '</section>';
}
function evolucao(r, p, individual) {
  var l = r.periodos, campo = function (f) { return l.map(f); };
  var base = { rotulos: campo(function (x) { return rotuloPeriodo(x.inicio, p.grao); }), dicas: campo(function (x) { return dicaPeriodo(x.inicio, p.grao); }) };
  function g(o) { return Object.assign({}, base, o); }
  var apr = campo(function (x) { return x.aproveitamento; }), certas = campo(function (x) { return parte(x.acertos, x.erros); }), erradas = certas.map(function (v) { return v == null ? null : 100 - v; });
  var jogos = campo(function (x) { return x.partidas; }), pontos = campo(function (x) { return x.pontos; });
  var uso = campo(function (x) { return x.alunos_uso ? x.segundos / x.alunos_uso / 60 : null; }), dias = campo(function (x) { return x.alunos_dias ? x.dias / x.alunos_dias : null; });
  var minutos = function (v) { return num(v, v < 10 ? 1 : 0) + ' min'; }, inteiro = function (v) { return num(v, 0); };
  return '<div class="graficos">' +
    blocoGrafico('Average performance', 'Média do aproveitamento das partidas.', apr, g({ tipo: 'linha', max: 100, formato: pct, series: [{ nome: 'Desempenho', cor: AZUL, valores: apr }] }), tendencia(apr, p)) +
    blocoGrafico('Correct and incorrect answers', 'Porcentagem das respostas. Não inclui o Memory.', certas.map(function (v) { return v == null ? null : 1; }), g({ tipo: 'colunas', empilhado: true, max: 100, formato: pct,
      series: [{ nome: 'Corretas', cor: AZUL, valores: certas }, { nome: 'Incorretas', cor: LARANJA, valores: erradas }] }), tendencia(certas, p)) +
    blocoGrafico('Average score', 'Pontos por partida, de 0 a 100. Partidas de antes de 29/12/2026 valiam 1 ponto por acerto e ficam fora desta média.', pontos, g({ tipo: 'linha', max: 100, formato: function (v) { return num(v); }, series: [{ nome: 'Pontos', cor: AZUL, valores: pontos }] }), tendencia(pontos, p)) +
    blocoGrafico('Games played', 'Partidas concluídas.', jogos, g({ tipo: 'colunas', formato: inteiro, series: [{ nome: 'Jogos', cor: AZUL, valores: jogos }] }), tendencia(jogos, p, { contagem: true })) +
    blocoGrafico('App usage', (individual ? 'Minutos com o site aberto. ' : 'Minutos por aluno que acessou. ') + notaUso(r), uso, g({ tipo: 'colunas', formato: minutos, curto: function (v) { return num(v, v < 10 ? 1 : 0); }, series: [{ nome: 'Tempo de uso', cor: AZUL, valores: uso }] }), tendencia(uso, p, { contagem: true })) +
    blocoGrafico('Access frequency', individual ? 'Dias com acesso.' : 'Média de dias com acesso, por aluno que acessou.', dias, g({ tipo: 'colunas', formato: function (v) { return num(v); }, series: [{ nome: 'Dias', cor: AZUL, valores: dias }] }), tendencia(dias, p, { contagem: true })) +
    '</div><details class="dados"><summary>Ver os dados em tabela</summary>' +
    tabela(['Período', '#Jogos', '#Desempenho', '#Corretas', '#Incorretas', '#Pontos', '#Tempo de uso', '#Dias com acesso'], l.map(function (x, i) {
      return '<tr><td>' + base.dicas[i] + '</td><td class="num">' + x.partidas + '</td><td class="num">' + pct(apr[i]) + '</td><td class="num">' + pct(certas[i]) + '</td><td class="num">' + pct(erradas[i]) +
        '</td><td class="num">' + traco(pontos[i]) + '</td><td class="num">' + (uso[i] == null ? '—' : tempo(uso[i] * 60)) + '</td><td class="num">' + traco(dias[i]) + '</td></tr>';
    })) + '</details>';
}

function secaoJogos(r) {
  var l = r.jogos, jogados = l.filter(function (j) { return j.partidas; });
  if (!jogados.length) return semDados('Nenhuma partida concluída no período.');
  var maior = jogados[0].partidas, menor = l[l.length - 1].partidas;
  var menos = l.filter(function (j) { return j.partidas === menor; }), mais = l.filter(function (j) { return j.partidas === maior; });
  var dificil = jogados.slice().sort(function (a, b) { return a.aproveitamento - b.aproveitamento; })[0];
  function nomes(x) { return x.slice(0, 3).map(function (j) { return esc(j.nome); }).join(', ') + (x.length > 3 ? ' e mais ' + (x.length - 3) : ''); }
  return '<div class="cards destaques">' +
    card('c2', 'Most played', nomes(mais), maior + ' partida(s)' + (mais.length > 1 ? ' cada' : '')) +
    card('c4', 'Least used', nomes(menos), menor + ' partida(s)' + (menos.length > 1 ? ' cada' : '')) +
    card('c3', 'Most difficult', esc(dificil.nome), 'Desempenho médio de ' + pct(dificil.aproveitamento) + ' em ' + dificil.partidas + ' partida(s)') + '</div>' +
    '<div class="graficos"><section class="bloco"><h3>Times played</h3><div class="barras">' + l.map(function (j) {
      return '<div class="barra' + (j.partidas ? '' : ' zero') + '"><span>' + esc(j.nome) + '</span><span class="trilho"><i style="width:' + j.partidas * 100 / maior + '%;background:' + AZUL + '"></i></span><b>' + j.partidas + '</b></div>';
    }).join('') + '</div></section>' +
    '<section class="bloco"><h3>Correct answers by game</h3><div class="legenda"><span><i style="background:' + AZUL + '"></i>Corretas</span><span><i style="background:' + LARANJA + '"></i>Incorretas</span></div><div class="barras">' +
    jogados.slice().sort(function (a, b) { return (parte(b.acertos, b.erros) || 0) - (parte(a.acertos, a.erros) || 0); }).map(function (j) {
      var c = parte(j.acertos, j.erros) || 0;
      return '<div class="barra" title="' + j.acertos + ' corretas, ' + j.erros + ' incorretas"><span>' + esc(j.nome) + '</span><span class="trilho">' + (c ? '<i style="width:' + c + '%;background:' + AZUL + '"></i>' : '') +
        (c < 100 ? '<i style="width:' + (100 - c) + '%;background:' + LARANJA + '"></i>' : '') + '</span><b>' + num(c, 0) + '%</b></div>';
    }).join('') + '</div><p class="nota">No Memory, cada par virado que não combina conta como incorreto; isso faz parte do jogo.</p></section></div>' +
    '<details class="dados"><summary>Ver todos os jogos em tabela</summary>' + tabela(['Jogo', '#Partidas', '#Corretas', '#Incorretas', '#Desempenho', '#Pontos (média)', '#Tempo médio'], l.map(function (j) {
      var c = parte(j.acertos, j.erros);
      return '<tr><td>' + esc(j.nome) + '</td><td class="num">' + j.partidas + '</td><td class="num">' + pct(c) + '</td><td class="num">' + pct(c == null ? null : 100 - c) + '</td><td class="num">' + pct(j.aproveitamento) +
        '</td><td class="num">' + traco(j.pontos) + '</td><td class="num">' + tempo(j.segundos) + '</td></tr>';
    })) + '</details>';
}

function secaoErros(r, individual) {
  if (!r.erros.length) return semDados('Nenhum erro registrado no período.');
  return tabela(['Palavra ou frase', '#Erros', '#Erros / respostas'].concat(individual ? [] : ['Alunos com dificuldade'], ['Jogos em que aparece']), r.erros.map(function (e) {
    return '<tr><td class="quebra"><b>' + esc(e.conteudo) + '</b></td><td class="num">' + e.erros + '</td><td class="num">' + pct(e.erros * 100 / e.respostas) + ' de ' + e.respostas + '</td>' +
      (individual ? '' : '<td>' + pct(e.alunos_erraram * 100 / e.alunos) + ' (' + e.alunos_erraram + ' de ' + e.alunos + ' que responderam)</td>') +
      '<td class="quebra">' + e.jogos.map(function (j) { return esc(j.nome) + ' (' + j.erros + ')'; }).join(', ') + '</td></tr>';
  })) + '<p class="nota">Os 15 conteúdos com mais erros. Não inclui Memory e Memory Sequence, em que o erro é de memória e não de conteúdo.</p>';
}

// ---------- Lista de alunos ----------
function listaAlunos() {
  var todos = dados.alunos, c = dados.config;
  if (!todos.length) return '<p class="vazio">Nenhum aluno cadastrado nesta turma.</p>';
  var contagem = function (f) { return todos.filter(f).length; }, atencao = function (a) { return a.nivel === 'regular' || a.nivel === 'ruim'; };
  var opcoes = [['todos', 'Todos', todos.length], ['atencao', 'Precisam de acompanhamento', contagem(atencao)]].concat(Object.keys(NIVEIS).map(function (n) {
    return [n, NIVEIS[n], contagem(function (a) { return a.nivel === n; })];
  }));
  var lista = todos.filter(function (a) { return filtro.nivel === 'todos' || (filtro.nivel === 'atencao' ? atencao(a) : a.nivel === filtro.nivel); })
    .sort(function (a, b) { return ORDEM_NIVEL[a.nivel] - ORDEM_NIVEL[b.nivel] || a.nome.localeCompare(b.nome); });
  return '<div class="linha-ferramentas"><div class="niveis-filtro" role="group" aria-label="Filtro por classificação">' + opcoes.map(function (o) {
      return '<button type="button" data-nivel="' + o[0] + '" aria-pressed="' + (filtro.nivel === o[0]) + '">' + o[1] + ' (' + o[2] + ')</button>';
    }).join('') + '</div><button type="button" data-criterios>Critérios dos rótulos</button></div>' +
    (lista.length ? tabela(['Nome', 'Classificação', '#Média atual', '#Jogos no período', '#Média no período', 'Comparação'].concat(filtro.turma ? [] : ['Turma'], ['Último acesso']), lista.map(function (a) {
      return '<tr class="' + a.nivel + (a.ativo ? '' : ' inativo') + '"><td><button type="button" class="link-aluno" data-aluno="' + a.id + '">' + esc(a.nome) + '</button>' + (a.ativo ? '' : ' (desativado)') + '</td><td>' + nivel(a.nivel) +
        '</td><td class="num">' + pct(a.media_recente) + '</td><td class="num">' + a.partidas + '</td><td class="num">' + pct(a.media) + '</td><td>' + variacao(a.media, a.media_anterior) + '</td>' +
        (filtro.turma ? '' : '<td>' + esc(a.turma) + '</td>') + '<td>' + formatarData(a.ultimo_acesso) + '</td></tr>';
    })) : '<p class="vazio">Nenhum aluno com esta classificação.</p>') +
    '<p class="nota">Rótulo e média atual: últimas ' + c.ultimas_partidas + ' partidas de cada aluno, seja qual for o período escolhido. MUITO BOM a partir de ' + num(c.muito_bom) + '%, BOM a partir de ' + num(c.bom) +
    '%, REGULAR a partir de ' + num(c.regular) + '%, RUIM abaixo disso. Com menos de ' + c.min_partidas + ' partidas, INSUFFICIENT DATA. Comparação: período anterior de mesma duração.</p>';
}

// ---------- Mensagens ----------
function situacao(m) { return m.lida_em ? '<span class="etiqueta ok">READ</span> ' + formatarData(m.lida_em) : '<span class="etiqueta pendente">PENDING</span>'; }
function tabelaMensagens(lista, comNome) {
  return tabela((comNome ? ['Aluno'] : []).concat(['Mensagem', 'Enviada em', 'Situação']), lista.map(function (m) {
    return '<tr>' + (comNome ? '<td><button type="button" class="link-aluno" data-aluno="' + m.aluno_id + '">' + esc(m.perfis.nome) + '</button></td>' : '') +
      '<td class="quebra texto-mensagem">' + esc(m.texto) + '</td><td>' + formatarData(m.enviada_em) + '</td><td>' + situacao(m) + '</td></tr>';
  }));
}
function secaoMensagens() {
  var l = dados.mensagens, pend = l.filter(function (m) { return !m.lida_em; }), lidas = l.filter(function (m) { return m.lida_em; });
  if (!l.length) return '<p class="vazio">Nenhuma mensagem enviada. Para escrever, abra o relatório de um aluno e use SEND MESSAGE.</p>';
  var mostra = { todas: l, pendentes: pend, lidas: lidas };
  return '<div class="linha-ferramentas"><div class="niveis-filtro" role="group" aria-label="Situação da mensagem">' + [['todas', 'Histórico'], ['pendentes', 'Pendentes'], ['lidas', 'Visualizadas']].map(function (o) {
    return '<button type="button" data-mensagens="' + o[0] + '" aria-pressed="' + (filtro.mensagens === o[0]) + '">' + o[1] + ' (' + mostra[o[0]].length + ')</button>';
  }).join('') + '</div></div>' + (mostra[filtro.mensagens].length ? tabelaMensagens(mostra[filtro.mensagens], true) : '<p class="vazio">Nenhuma mensagem nesta situação.</p>');
}

function escrever(aluno) {
  var dlg = el('dlg');
  dlg.innerHTML = '<div class="escrever"><form class="formulario"><h2>Message to ' + esc(aluno.nome) + '</h2>' +
    '<label>Mensagem <small>(até 500 caracteres)</small><textarea name="texto" maxlength="500" required></textarea></label>' +
    '<small>Aparece como pop-up assim que o aluno estiver fora de uma partida, ou na próxima vez que entrar.</small><p class="erro" data-erro></p>' +
    '<div class="botoes"><button type="button" class="secundario" data-cancelar>Cancelar</button><button type="submit">Enviar</button></div></form>' +
    '<div><b>Prévia</b><div class="previa-recado">' + Recado.html() + '</div></div></div>';
  var form = dlg.querySelector('form'), previa = dlg.querySelector('.recado p');
  dlg.querySelector('.recado button').tabIndex = -1;
  function atualizar() { previa.textContent = form.texto.value.trim() || '…'; }
  form.texto.oninput = atualizar;
  atualizar();
  dlg.querySelector('[data-cancelar]').onclick = function () { dlg.close(); };
  form.onsubmit = async function (e) {
    e.preventDefault();
    var texto = form.texto.value.trim(), botao = form.querySelector('[type=submit]');
    if (!texto) { form.querySelector('[data-erro]').textContent = 'Escreva a mensagem.'; return; }
    botao.disabled = true;
    var r = await sb.from('mensagens').insert({ aluno_id: aluno.id, texto: texto });
    botao.disabled = false;
    if (r.error) { form.querySelector('[data-erro]').textContent = 'Não foi possível enviar a mensagem.'; return; }
    dlg.close();
    carregar();
  };
  dlg.showModal();
}

function editarCriterios() {
  var dlg = el('dlg'), c = dados.config;
  function campo(nome, rotulo, min, max) { return '<label>' + rotulo + '<input type="number" name="' + nome + '" min="' + min + '" max="' + max + '" required value="' + Number(c[nome]) + '"></label>'; }
  dlg.innerHTML = '<form class="formulario"><h2>Critérios dos rótulos</h2><small>Média mínima de desempenho (%) para cada classificação. Abaixo de REGULAR, o rótulo é RUIM. Vale para todas as turmas, na hora.</small>' +
    campo('muito_bom', nivel('muito_bom') + ' a partir de (%)', 1, 100) + campo('bom', nivel('bom') + ' a partir de (%)', 1, 100) + campo('regular', nivel('regular') + ' a partir de (%)', 1, 100) +
    campo('min_partidas', 'Mínimo de partidas para receber um rótulo', 1, 50) + campo('ultimas_partidas', 'Quantas das últimas partidas entram na média', 1, 200) +
    '<p class="erro" data-erro></p><div class="botoes"><button type="button" class="secundario" data-cancelar>Cancelar</button><button type="submit">Salvar</button></div></form>';
  var form = dlg.querySelector('form'), erro = form.querySelector('[data-erro]');
  dlg.querySelector('[data-cancelar]').onclick = function () { dlg.close(); };
  form.onsubmit = async function (e) {
    e.preventDefault();
    var n = { atualizado_em: new Date().toISOString() };
    ['muito_bom', 'bom', 'regular', 'min_partidas', 'ultimas_partidas'].forEach(function (k) { n[k] = Number(form[k].value); });
    if (!(n.muito_bom > n.bom && n.bom > n.regular)) { erro.textContent = 'MUITO BOM precisa ser maior que BOM, e BOM maior que REGULAR.'; return; }
    if (n.ultimas_partidas < n.min_partidas) { erro.textContent = 'A média precisa usar pelo menos o mínimo de partidas.'; return; }
    var r = await sb.from('desempenho_config').update(n).eq('id', true);
    if (r.error) { erro.textContent = 'Não foi possível salvar os critérios.'; return; }
    dlg.close();
    carregar();
  };
  dlg.showModal();
}

// ---------- Páginas ----------
function paginaTurma(p) {
  var r = dados.r, s = r.resumo, ativos = dados.alunos.filter(function (a) { return a.ativo; }).length, c = parte(s.acertos, s.erros);
  return '<div class="cards">' +
    card('c1', 'Total students', num(dados.alunos.length), ativos + ' com conta ativa · ' + s.jogaram + ' jogaram no período') +
    card('c2', 'Average performance', s.partidas ? pct(s.aproveitamento) : null, 'Média das partidas do período') +
    card('c3', 'Average app usage', s.alunos_uso ? tempo(s.segundos / s.alunos_uso) : null, s.alunos_uso ? 'Por aluno que acessou no período. ' + notaUso(r) : notaUso(r)) +
    card('c4', 'Total games played', num(s.partidas), 'Partidas concluídas no período') +
    card('c1', 'Access frequency', s.alunos_dias ? num(s.dias / s.alunos_dias) + ' dias' : null, 'Média de dias com acesso, por aluno que acessou no período') +
    card('c2', 'Correct answers', c == null ? null : pct(c), num(s.acertos) + ' respostas') +
    card('c4', 'Incorrect answers', c == null ? null : pct(100 - c), num(s.erros) + ' respostas') + '</div>' +
    '<h2>Class performance</h2>' + evolucao(r, p, false) +
    '<h2>Performance comparison</h2>' + (dados.turmas.some(function (t) { return t.partidas; }) ?
      tabela(['Turma', '#Alunos', '#Jogos', '#Desempenho', 'Comparação', '#Corretas', '#Incorretas', '#Pontos (média)'], dados.turmas.map(function (t) {
        var k = parte(t.acertos, t.erros);
        return '<tr><td>' + (t.id === filtro.turma ? '<b>' + esc(t.nome) + '</b>' : esc(t.nome)) + '</td><td class="num">' + t.alunos + '</td><td class="num">' + t.partidas + '</td><td class="num">' + pct(t.media) + '</td><td>' + variacao(t.media, t.media_anterior) +
          '</td><td class="num">' + pct(k) + '</td><td class="num">' + pct(k == null ? null : 100 - k) + '</td><td class="num">' + traco(t.pontos) + '</td></tr>';
      })) + '<p class="nota">Todas as turmas no período escolhido, de ' + comAno(p.de) + ' a ' + comAno(p.ate) + '. Comparação: período anterior de mesma duração. A comparação entre alunos está na lista de alunos.</p>' : semDados()) +
    '<h2>Game analytics</h2>' + secaoJogos(r) +
    '<h2>Most common mistakes</h2>' + secaoErros(r, false) +
    '<h2>Student performance</h2>' + listaAlunos() +
    '<h2>Teacher\'s messages</h2>' + secaoMensagens();
}

function paginaAluno(p) {
  var a = dados.alunos.filter(function (x) { return x.id === filtro.aluno; })[0];
  if (!a) return '<h2>Student performance</h2><p class="nota-topo">Clique no nome de um aluno para abrir o relatório individual.</p>' + listaAlunos();
  var r = dados.r, s = r.resumo, c = parte(s.acertos, s.erros), jogados = r.jogos.filter(function (j) { return j.partidas; });
  var porNota = jogados.slice().sort(function (x, y) { return y.aproveitamento - x.aproveitamento || y.partidas - x.partidas; });
  var melhores = porNota.slice(0, Math.min(3, Math.ceil(porNota.length / 2))), piores = porNota.slice(melhores.length).slice(-3).reverse(); // um jogo nunca aparece nas duas listas
  function lista(titulo, l, texto) {
    return '<section class="bloco"><h3>' + titulo + '</h3>' + (l.length ? '<ol class="lista-simples">' + l.map(function (j) { return '<li>' + esc(j.nome) + ' — ' + texto(j) + '</li>'; }).join('') + '</ol>' : semDados()) + '</section>';
  }
  var nota = function (j) { return pct(j.aproveitamento) + ' em ' + j.partidas + ' partida(s)'; };
  var minhas = dados.mensagens.filter(function (m) { return m.aluno_id === a.id; });
  return '<div class="titulo-aluno"><h2>' + esc(a.nome) + '</h2><span>' + esc(a.turma) + (a.ativo ? '' : ' · conta desativada') + '</span>' + nivel(a.nivel) + '<button type="button" class="principal" data-escrever>Send message</button></div>' +
    '<div class="cards">' +
    card('c1', 'Total score', num(a.pontos_total), 'Pontos acumulados desde o início') +
    card('c2', 'Average performance', a.partidas_total ? pct(a.media_melhores) : null, a.partidas_total ? 'Melhor resultado de cada jogo em cada nível. Todas as partidas: ' + pct(a.media_total) : '') +
    card('c4', 'Games played', num(a.partidas_total), s.partidas + ' no período') +
    card('c3', 'Average app usage', s.dias_uso ? tempo(s.segundos / s.dias_uso) : null, s.dias_uso ? 'Por dia com acesso. Total no período: ' + tempo(s.segundos) + '. ' + notaUso(r) : notaUso(r)) +
    card('c1', 'Access frequency', s.dias ? num(s.dias) + (s.dias === 1 ? ' dia' : ' dias') : null, 'Dias com acesso no período. Último acesso: ' + formatarData(a.ultimo_acesso)) +
    card('c2', 'Correct answers', c == null ? null : pct(c), num(s.acertos) + ' respostas no período') +
    card('c4', 'Incorrect answers', c == null ? null : pct(100 - c), num(s.erros) + ' respostas no período') + '</div>' +
    '<h2>Progress over time</h2>' + evolucao(r, p, true) +
    '<h2>Games</h2><div class="graficos">' + lista('Favorite games', jogados.slice(0, 3), function (j) { return j.partidas + ' partida(s)'; }) + lista('Best performance', melhores, nota) + lista('Most difficult', piores, nota) + '</div>' +
    '<h2>Most common mistakes</h2>' + secaoErros(r, true) +
    '<h2>Teacher\'s messages</h2>' + (minhas.length ? tabelaMensagens(minhas, false) : '<p class="vazio">Nenhuma mensagem enviada para este aluno.</p>');
}

function desenharGraficos() { pendentes.forEach(function (g) { var e = el(g[0]); if (e) Grafico.desenhar(e, g[1]); }); }
function desenhar() {
  var abertos = Array.from(area.querySelectorAll('details')).map(function (d) { return d.open; }); // a atualização automática não fecha as tabelas abertas
  pendentes = [];
  area.innerHTML = filtro.aba === 'turma' ? paginaTurma(dados.p) : paginaAluno(dados.p);
  area.querySelectorAll('details').forEach(function (d, i) { d.open = !!abertos[i]; });
  desenharGraficos();
}

async function carregar() {
  var p = periodo(), meu = ++pedido;
  el('erro').textContent = p ? '' : 'Escolha a data inicial e a data final, com a inicial antes da final.';
  if (!p) return;
  area.classList.add('carregando');
  var individual = filtro.aba === 'aluno' && filtro.aluno;
  var m = sb.from('mensagens').select('id, aluno_id, texto, enviada_em, lida_em, perfis!inner(nome, turma_id)').order('enviada_em', { ascending: false });
  if (filtro.turma) m = m.eq('perfis.turma_id', filtro.turma);
  var l;
  try {
    l = await Promise.all([
      sb.rpc('painel_desempenho', { p_turma_id: individual ? null : filtro.turma, p_aluno_id: individual ? filtro.aluno : null, p_de: p.de, p_ate: p.ate, p_grao: p.grao }),
      sb.rpc('painel_desempenho_alunos', { p_turma_id: filtro.turma, p_de: p.de, p_ate: p.ate }),
      sb.rpc('painel_desempenho_turmas', { p_de: p.de, p_ate: p.ate }),
      sb.from('desempenho_config').select('*').single(),
      m
    ]);
  } catch (e) { l = [{ error: e }]; }
  if (meu !== pedido) return; // os filtros mudaram enquanto a resposta vinha
  area.classList.remove('carregando');
  if (l.some(function (x) { return x.error; })) { el('erro').textContent = 'Não foi possível carregar o desempenho. Verifique a internet e tente de novo.'; return; }
  dados = { p: p, r: l[0].data, alunos: l[1].data, turmas: l[2].data, config: l[3].data, mensagens: l[4].data };
  el('aluno').innerHTML = '<option value="">Lista de alunos</option>' + dados.alunos.map(function (a) {
    return '<option value="' + a.id + '"' + (a.id === filtro.aluno ? ' selected' : '') + '>' + esc(a.nome) + '</option>';
  }).join('');
  el('atualizado').textContent = 'Atualizado às ' + new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  desenhar();
}

// ---------- Filtros e cliques ----------
function trocarAba(aba) {
  filtro.aba = aba;
  document.querySelectorAll('[data-aba]').forEach(function (b) { b.classList.toggle('atual', b.dataset.aba === aba); b.setAttribute('aria-selected', b.dataset.aba === aba); });
  el('campo-aluno').hidden = aba !== 'aluno';
}
function montarQuantos() {
  var semana = filtro.modo === 'week';
  filtro.quantos = semana ? 8 : 6;
  el('quantos').innerHTML = (semana ? [4, 8, 12, 26] : [3, 6, 12]).map(function (n) {
    return '<option value="' + n + '"' + (n === filtro.quantos ? ' selected' : '') + '>' + (semana ? 'Últimas ' : 'Últimos ') + n + (semana ? ' semanas' : ' meses') + '</option>';
  }).join('');
}
document.querySelectorAll('[data-aba]').forEach(function (b) { b.onclick = function () { trocarAba(b.dataset.aba); carregar(); }; });
document.querySelectorAll('[data-modo]').forEach(function (b) {
  b.onclick = function () {
    var antes = periodo();
    filtro.modo = b.dataset.modo;
    document.querySelectorAll('[data-modo]').forEach(function (x) { x.setAttribute('aria-pressed', x === b); });
    el('campo-datas').hidden = filtro.modo !== 'custom';
    el('campo-quantos').hidden = filtro.modo === 'custom';
    if (filtro.modo !== 'custom') montarQuantos();
    else if (antes && !el('de').value) { el('de').value = antes.de; el('ate').value = antes.ate; }
    carregar();
  };
});
el('quantos').onchange = function () { filtro.quantos = +this.value; carregar(); };
el('de').onchange = el('ate').onchange = carregar;
el('turma').onchange = function () { filtro.turma = +this.value || null; filtro.aluno = null; carregar(); };
el('aluno').onchange = function () { filtro.aluno = this.value || null; carregar(); };
area.addEventListener('click', function (e) {
  var b = e.target.closest('button');
  if (!b) return;
  if (b.dataset.nivel) { filtro.nivel = b.dataset.nivel; desenhar(); }
  else if (b.dataset.mensagens) { filtro.mensagens = b.dataset.mensagens; desenhar(); }
  else if (b.dataset.aluno) { filtro.aluno = b.dataset.aluno; trocarAba('aluno'); scrollTo(0, 0); carregar(); }
  else if (b.hasAttribute('data-criterios')) editarCriterios();
  else if (b.hasAttribute('data-escrever')) escrever(dados.alunos.filter(function (a) { return a.id === filtro.aluno; })[0]);
});
var redesenho = null;
window.addEventListener('resize', function () { clearTimeout(redesenho); redesenho = setTimeout(desenharGraficos, 150); });

(async function () {
  var perfil = await exigirAdmin();
  if (!perfil) return;
  montarMenu('performance', perfil);
  document.body.hidden = false;
  var r = await sb.from('turmas').select('id, nome, arquivada').order('arquivada').order('serie').order('nome');
  if (r.error) { el('erro').textContent = 'Não foi possível carregar as turmas.'; return; }
  var turmas = r.data;
  filtro.turma = turmas.length ? turmas[0].id : null;
  el('turma').innerHTML = turmas.map(function (t) { return '<option value="' + t.id + '">' + esc(t.nome) + (t.arquivada ? ' (arquivada)' : '') + '</option>'; }).join('') + '<option value="">Todas as turmas</option>';
  montarQuantos();
  await carregar();
  // Atualização automática: a cada minuto, com a página visível e sem janela aberta.
  setInterval(function () { if (!document.hidden && !el('dlg').open) carregar(); }, 60000);
})();
