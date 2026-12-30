// Conexão com o Supabase. A chave publicável pode ficar no navegador:
// o acesso aos dados é controlado pelas regras (RLS) do banco.
// Nunca colocar aqui a chave secreta (service_role).
var SUPABASE_URL = 'https://jmbxdltenxveumwvknyk.supabase.co';
var SUPABASE_CHAVE_PUBLICA = 'sb_publishable_tskgXK0BGD3MwhM9zO_ocA_Ce6LZgGl';

// O Supabase Auth exige e-mail. Quem digita um e-mail entra com ele (conta da administradora);
// um login sem "@" vira um e-mail interno, nunca exibido (contas dos alunos).
var DOMINIO_LOGIN = 'speakabel.local';
function emailDoLogin(login) {
  login = login.trim().toLowerCase();
  return login.indexOf('@') >= 0 ? login : login + '@' + DOMINIO_LOGIN;
}
