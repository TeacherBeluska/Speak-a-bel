// Funções comuns às páginas do painel: cliente do Supabase, guarda de acesso e menu lateral.
var sb = supabase.createClient(SUPABASE_URL, SUPABASE_CHAVE_PUBLICA);

var SECOES = [
  { id: 'dashboard', rotulo: 'Dashboard', pagina: 'dashboard.html' },
  { id: 'classes', rotulo: 'Classes', pagina: 'turmas.html' },
  { id: 'students', rotulo: 'Students', pagina: 'alunos.html' },
  { id: 'shop', rotulo: 'Shop', pagina: 'loja.html' },
  { id: 'performance', rotulo: 'Performance', pagina: 'performance.html' },
  { id: 'leaderboard', rotulo: 'Leaderboard', pagina: null },
  { id: 'content', rotulo: 'Content Management', pagina: 'conteudo.html' },
  { id: 'settings', rotulo: 'Settings', pagina: null }
];

// Confere no banco se o usuário logado é administradora ativa; se não for, volta ao login.
// Mesmo que alguém contorne esta verificação, o banco (RLS) não entrega os dados.
async function exigirAdmin() {
  var sessao = (await sb.auth.getSession()).data.session;
  if (!sessao) { location.replace('index.html'); return null; }
  var r = await sb.from('perfis').select('nome, papel, ativo').eq('id', sessao.user.id).maybeSingle();
  if (r.error || !r.data || r.data.papel !== 'admin' || !r.data.ativo) {
    await sb.auth.signOut();
    location.replace('index.html');
    return null;
  }
  return r.data;
}

function montarMenu(secaoAtual, perfil) {
  var nav = document.getElementById('menu-lateral');
  nav.innerHTML = '<div class="marca">SPEAK-A-BEL! <small>Admin</small></div>' +
    SECOES.map(function (s) {
      var classe = 'item' + (s.id === secaoAtual ? ' atual' : '') + (s.pagina ? '' : ' em-breve');
      return s.pagina
        ? '<a class="' + classe + '" href="' + s.pagina + '">' + s.rotulo + '</a>'
        : '<span class="' + classe + '" title="Em construção">' + s.rotulo + '</span>';
    }).join('') +
    '<div class="rodape-menu"><span>' + esc(perfil.nome) + '</span><button id="sair" type="button">Sair</button></div>';
  document.getElementById('sair').addEventListener('click', async function () {
    await sb.auth.signOut();
    location.replace('index.html');
  });
}

// Escapa texto antes de inserir em HTML (nomes digitados não viram código).
function esc(texto) {
  return String(texto == null ? '' : texto).replace(/[&<>"']/g, function (c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
  });
}

function formatarData(iso) {
  return iso ? new Date(iso).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : '—';
}

// Chama a função do servidor que cria e altera contas de alunos.
async function chamarAdminAlunos(dados) {
  var sessao = (await sb.auth.getSession()).data.session;
  if (!sessao) { location.replace('index.html'); throw new Error('Sessão expirada.'); }
  var r = await fetch(SUPABASE_URL + '/functions/v1/admin-alunos', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', apikey: SUPABASE_CHAVE_PUBLICA, Authorization: 'Bearer ' + sessao.access_token },
    body: JSON.stringify(dados)
  });
  var j = await r.json().catch(function () { return { erro: 'Falha de comunicação com o servidor.' }; });
  if (!r.ok) throw new Error(j.erro || 'Não foi possível concluir a operação.');
  return j;
}
