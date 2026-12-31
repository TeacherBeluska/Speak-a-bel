// Lista de alunos com ações (usada em turma.html e alunos.html).
// opcoes: { container, turmaId (ou null para todas), mostrarTurma, aoMudar }
var ListaAlunos = (function () {
  var turmasAtivas = [];
  var opcoes = null;

  async function carregarTurmas() {
    var r = await sb.from('turmas').select('id, nome, serie').eq('arquivada', false).order('serie').order('nome');
    turmasAtivas = r.data || [];
  }

  function opcoesTurma(selecionada) {
    return turmasAtivas.map(function (t) {
      return '<option value="' + t.id + '"' + (t.id === selecionada ? ' selected' : '') + '>' + esc(t.nome) + '</option>';
    }).join('');
  }

  async function montar(o) {
    opcoes = o;
    await carregarTurmas();
    await atualizar();
  }

  async function atualizar() {
    var r = await sb.rpc('painel_lista_alunos', { p_turma_id: opcoes.turmaId });
    if (r.error) { opcoes.container.innerHTML = '<p class="erro">Não foi possível carregar os alunos.</p>'; return; }
    var alunos = r.data;
    if (!alunos.length) { opcoes.container.innerHTML = '<p class="vazio">Nenhum aluno cadastrado.</p>'; return; }
    opcoes.container.innerHTML = '<div class="tabela-rolagem"><table class="tabela"><thead><tr>' +
      '<th>Nome</th><th>Username</th>' + (opcoes.mostrarTurma ? '<th>Turma</th>' : '') +
      '<th>Jogos</th><th>Pontos</th><th>Último acesso</th><th>Situação</th><th>Ações</th></tr></thead><tbody>' +
      alunos.map(function (a) {
        return '<tr class="' + (a.ativo ? '' : 'inativo') + '">' +
          '<td>' + esc(a.nome) + '</td><td>' + esc(a.username) + '</td>' +
          (opcoes.mostrarTurma ? '<td>' + esc(a.turma) + '</td>' : '') +
          '<td>' + a.jogos + '</td><td>' + a.pontos + '</td><td>' + formatarData(a.ultimo_acesso) + '</td>' +
          '<td><span class="etiqueta ' + (a.ativo ? 'ok' : 'desligado') + '">' + (a.ativo ? 'Ativo' : 'Desativado') + '</span></td>' +
          '<td class="acoes">' +
            '<button type="button" data-acao="editar" data-id="' + a.id + '">Editar</button>' +
            '<button type="button" data-acao="pin" data-id="' + a.id + '">Senha</button>' +
            '<button type="button" data-acao="ativo" data-id="' + a.id + '">' + (a.ativo ? 'Desativar' : 'Reativar') + '</button>' +
            (a.ativo ? '' : '<button type="button" class="perigo" data-acao="excluir" data-id="' + a.id + '">Excluir definitivamente</button>') +
          '</td></tr>';
      }).join('') + '</tbody></table></div>';

    opcoes.container.querySelectorAll('button[data-acao]').forEach(function (b) {
      var aluno = alunos.find(function (a) { return a.id === b.dataset.id; });
      b.addEventListener('click', function () {
        if (b.dataset.acao === 'editar') abrirFormulario(aluno);
        if (b.dataset.acao === 'pin') abrirPin(aluno);
        if (b.dataset.acao === 'ativo') alternarAtivo(aluno);
        if (b.dataset.acao === 'excluir') abrirExclusao(aluno);
      });
    });
  }

  // Formulário de cadastro (aluno = null) ou edição
  function abrirFormulario(aluno) {
    var novo = !aluno;
    var dlg = document.getElementById('dlg-aluno');
    dlg.innerHTML = '<form method="dialog" class="formulario">' +
      '<h2>' + (novo ? 'Add new student' : 'Editar aluno') + '</h2>' +
      '<label>Nome <small>(primeiro nome + inicial do sobrenome)</small><input name="nome" maxlength="60" required value="' + esc(novo ? '' : aluno.nome) + '"></label>' +
      '<label>Username<input name="username" maxlength="30" required autocapitalize="none" spellcheck="false" value="' + esc(novo ? '' : aluno.username) + '"></label>' +
      (novo ? '<label>Senha (PIN de 6 números)<input name="pin" inputmode="numeric" maxlength="6" required></label>' : '') +
      '<label>Turma<select name="turma_id">' + opcoesTurma(novo ? opcoes.turmaId : aluno.turma_id) + '</select></label>' +
      '<p class="erro" data-erro></p>' +
      '<div class="botoes"><button type="button" class="secundario" data-cancelar>Cancelar</button><button type="submit">Salvar</button></div></form>';
    var form = dlg.querySelector('form');
    dlg.querySelector('[data-cancelar]').onclick = function () { dlg.close(); };
    form.onsubmit = async function (e) {
      e.preventDefault();
      var dados = {
        acao: novo ? 'criar' : 'editar',
        nome: form.nome.value.trim(),
        username: form.username.value.trim().toLowerCase(),
        turma_id: Number(form.turma_id.value)
      };
      if (novo) dados.pin = form.pin.value;
      else dados.id = aluno.id;
      await enviar(form, dados, dlg);
    };
    dlg.showModal();
  }

  function abrirPin(aluno) {
    var dlg = document.getElementById('dlg-aluno');
    dlg.innerHTML = '<form method="dialog" class="formulario">' +
      '<h2>Nova senha de ' + esc(aluno.nome) + '</h2>' +
      '<label>Novo PIN (6 números)<input name="pin" inputmode="numeric" maxlength="6" required></label>' +
      '<p class="erro" data-erro></p>' +
      '<div class="botoes"><button type="button" class="secundario" data-cancelar>Cancelar</button><button type="submit">Salvar</button></div></form>';
    var form = dlg.querySelector('form');
    dlg.querySelector('[data-cancelar]').onclick = function () { dlg.close(); };
    form.onsubmit = async function (e) {
      e.preventDefault();
      await enviar(form, { acao: 'redefinir_pin', id: aluno.id, pin: form.pin.value }, dlg);
    };
    dlg.showModal();
  }

  async function alternarAtivo(aluno) {
    var texto = aluno.ativo
      ? 'Desativar a conta de ' + aluno.nome + '? O aluno não conseguirá entrar, mas o histórico de jogos será mantido.'
      : 'Reativar a conta de ' + aluno.nome + '?';
    if (!confirm(texto)) return;
    try {
      await chamarAdminAlunos({ acao: 'definir_ativo', id: aluno.id, ativo: !aluno.ativo });
      await atualizar();
      if (opcoes.aoMudar) opcoes.aoMudar();
    } catch (e) { alert(e.message); }
  }

  // Só aparece em conta desativada. O banco confere de novo a conta e o username e apaga tudo de uma vez.
  function abrirExclusao(aluno) {
    var dlg = document.getElementById('dlg-aluno');
    dlg.innerHTML = '<form method="dialog" class="formulario">' +
      '<h2>Excluir ' + esc(aluno.nome) + ' definitivamente?</h2>' +
      '<p>A conta e todo o histórico serão apagados: partidas, pontos, moedas, itens, avatar, missões e mensagens. As partidas 1VS1 somem também para os colegas, com os pontos delas. <b>Não é possível desfazer.</b></p>' +
      '<label>Para confirmar, digite o username: ' + esc(aluno.username) + '<input name="username" required autocomplete="off" autocapitalize="none" spellcheck="false"></label>' +
      '<p class="erro" data-erro></p>' +
      '<div class="botoes"><button type="button" class="secundario" data-cancelar>Cancelar</button><button type="submit" class="perigo" disabled>Excluir definitivamente</button></div></form>';
    var form = dlg.querySelector('form'), botao = form.querySelector('button[type=submit]');
    dlg.querySelector('[data-cancelar]').onclick = function () { dlg.close(); };
    form.username.oninput = function () { botao.disabled = form.username.value.trim() !== aluno.username; };
    form.onsubmit = async function (e) {
      e.preventDefault();
      botao.disabled = true;
      var r = await sb.rpc('admin_excluir_aluno', { p_id: aluno.id, p_username: form.username.value.trim() });
      if (r.error) { form.querySelector('[data-erro]').textContent = 'Não foi possível excluir: ' + r.error.message; botao.disabled = false; return; }
      dlg.close();
      await atualizar();
      if (opcoes.aoMudar) opcoes.aoMudar();
    };
    dlg.showModal();
  }

  async function enviar(form, dados, dlg) {
    var botao = form.querySelector('button[type=submit]');
    var areaErro = form.querySelector('[data-erro]');
    areaErro.textContent = '';
    if (dados.pin !== undefined && !/^[0-9]{6}$/.test(dados.pin)) { areaErro.textContent = 'A senha deve ter exatamente 6 números.'; return; }
    botao.disabled = true;
    try {
      await chamarAdminAlunos(dados);
      dlg.close();
      await atualizar();
      if (opcoes.aoMudar) opcoes.aoMudar();
    } catch (e) {
      areaErro.textContent = e.message;
    } finally {
      botao.disabled = false;
    }
  }

  return { montar: montar, atualizar: atualizar, novo: function () { abrirFormulario(null); } };
})();
