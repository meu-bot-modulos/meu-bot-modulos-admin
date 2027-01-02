// Lê no GitHub os repositórios de módulos (os meu-bot-* com modulos.json na raiz) das contas pedidas. Só GET.
import fs from 'node:fs'; import crypto from 'node:crypto';
const API = process.env.GITHUB_API_TESTE || 'https://api.github.com', CRU = process.env.GITHUB_API_TESTE || 'https://raw.githubusercontent.com';
const VALE = 10 * 60_000;
let guardado = null, parcial = null, espera = { chave: null, ate: 0 };

async function pedir(url, chave, tipo = 'application/vnd.github+json') {
  const r = await fetch(url, { headers: { accept: tipo, 'user-agent': 'meu-bot-modulos-admin', ...(chave ? { authorization: `Bearer ${chave}` } : {}) }, signal: AbortSignal.timeout(20_000) });
  if (r.status === 404) return null;
  if (r.status === 401) throw new Error('O GitHub recusou a chave. Confira se ela ainda vale.');
  const adiar = Number(r.headers.get('retry-after'));
  if (r.status === 429 || (r.status === 403 && (adiar > 0 || r.headers.get('x-ratelimit-remaining') === '0'))) {
    // O erro leva a hora em que o GitHub volta a responder (volta), para ninguém insistir antes dela.
    const zera = Number(r.headers.get('x-ratelimit-reset')) * 1000;
    throw Object.assign(new Error(chave ? 'O GitHub pediu para esperar: muitas leituras em pouco tempo.' : 'O GitHub pediu para esperar: sem chave ele deixa 60 leituras por hora, divididas com tudo que lê o GitHub desta rede.'), { volta: adiar > 0 ? Date.now() + adiar * 1000 : zera > Date.now() ? zera : Date.now() + 5 * 60_000 });
  }
  if (!r.ok) throw Object.assign(new Error(`O GitHub respondeu ${r.status}.`), { status: r.status });
  return r.text();
}
async function paginas(rota, chave, campo) {
  const tudo = [];
  for (let n = 1; n <= 10; n++) {
    const t = await pedir(`${API}${rota}${rota.includes('?') ? '&' : '?'}per_page=100&page=${n}`, chave); if (t === null) return null;
    const j = JSON.parse(t); if (campo && j.incomplete_results) throw new Error('A busca do GitHub veio incompleta.');
    const l = campo ? j[campo] : j; tudo.push(...l); if (l.length < 100) break;
  }
  return tudo;
}
// Os repositórios de uma conta. A listagem gasta o limite geral (sem chave, 60 leituras por hora para a rede inteira);
// quando ele acaba, a busca responde o mesmo por outro limite, que volta a cada minuto. Até o geral voltar, vai direto nela.
// Na leitura exata não há busca: ela pode demorar a mostrar o que acabou de ser criado.
// `atrasada` avisa quem chamou que a lista veio pela busca.
async function daConta(c, chave, exata, atrasada) {
  if (exata) return paginas(`/users/${c}/repos`, chave);
  if (!(espera.chave === chave && Date.now() < espera.ate)) try { return await paginas(`/users/${c}/repos`, chave); } catch (e) { if (!e.volta) throw e; espera = { chave, ate: e.volta }; }
  atrasada();
  try { return await paginas(`/search/repositories?q=${encodeURIComponent(`user:${c} fork:true`)}`, chave, 'items'); } catch (e) { if (e.status === 422) return null; throw e; }
}

async function manifesto(repo, chave) {
  // O público vem do endereço cru, que não gasta o limite da API.
  const t = await (repo.private ? pedir(`${API}/repos/${repo.full_name}/contents/modulos.json`, chave, 'application/vnd.github.raw') : pedir(`${CRU}/${repo.full_name}/${repo.default_branch}/modulos.json`));
  if (t === null) return null;
  try { const m = JSON.parse(t); if (!Array.isArray(m.modulos)) throw new Error(); return m; } catch { return { erro: true, modulos: [] }; }
}

// Com arquivo, a leitura fica guardada nele: vale depois de religar o módulo e é a resposta (com aviso) quando o GitHub
// não responde. Exata (npm run vaga) é a leitura de agora, inteira e pela listagem, ou o erro: quem vai criar um
// repositório não pode decidir por uma leitura velha, atrasada ou pela metade.
export async function ler({ contas, chave, fresco, arquivo, exata }) {
  if (exata) return buscar(contas, chave, true);
  const marca = crypto.createHash('sha256').update(JSON.stringify([contas, chave])).digest('hex'); // a chave não vai para o disco
  if (arquivo && guardado?.marca !== marca) try { const g = JSON.parse(fs.readFileSync(arquivo, 'utf8')); if (g.marca === marca && Array.isArray(g.dados?.repos)) guardado = g; } catch { /* sem leitura guardada */ }
  const velha = guardado?.marca === marca ? guardado : null;
  // A leitura sem os privados não toma o lugar de uma completa: vale os mesmos 10 minutos, só na memória.
  const recente = [parcial, velha].find(g => g?.marca === marca && Date.now() - g.em < VALE);
  if (!fresco && recente) return recente.dados;
  try {
    const dados = await buscar(contas, chave);
    const nova = { marca, em: Date.now(), dados };
    if (dados.semPrivados && velha && !velha.dados.semPrivados) { parcial = nova; return dados; }
    guardado = nova; parcial = null;
    if (arquivo) try { fs.writeFileSync(`${arquivo}.novo`, JSON.stringify(guardado), { mode: 0o600 }); fs.renameSync(`${arquivo}.novo`, arquivo); } catch { /* sem disco, fica só na memória */ }
    return dados;
  } catch (e) {
    if (!arquivo || !velha) throw e;
    return { ...velha.dados, aviso: { motivo: e.message, volta: e.volta ? new Date(e.volta).toISOString() : null } };
  }
}
async function buscar(contas, chave, exata) {
  const achados = new Map(), semConta = []; let semPrivados = null, pelaBusca = false;
  // Só a chave vê os privados, e eles não têm segunda via: acabadas as leituras, a página segue sem eles e avisa.
  const faltou = volta => { semPrivados = { volta: new Date(volta).toISOString() }; return null; };
  for (const c of contas) { const l = await daConta(c, chave, exata, () => { pelaBusca = true; }); if (l === null) semConta.push(c); else for (const r of l) achados.set(r.full_name, r); }
  const meus = async () => {
    if (!exata && espera.chave === chave && Date.now() < espera.ate) return faltou(espera.ate);
    try { return await paginas('/user/repos', chave); } catch (e) { if (exata || !e.volta) throw e; espera = { chave, ate: e.volta }; return faltou(e.volta); }
  };
  if (chave) for (const r of (await meus()) || []) if (contas.some(c => c.toLowerCase() === r.owner.login.toLowerCase())) achados.set(r.full_name, r);
  const candidatos = [...achados.values()].filter(r => (r.name.startsWith('meu-bot-') || r.topics?.includes('meu-bot')) && !r.archived);
  const repos = (await Promise.all(candidatos.map(async r => {
    const m = await manifesto(r, chave).catch(e => { if (exata || !r.private || !e.volta) throw e; return faltou(e.volta); }); if (!m) return null;
    return { nome: r.name, conta: r.owner.login, url: r.html_url, privado: r.private, modelo: Boolean(r.is_template), erro: Boolean(m.erro), mexido: r.pushed_at, abertas: r.open_issues_count || 0,
      modulos: m.modulos.map(x => ({ id: String(x?.id || x?.repo || '?'), rotulo: String(x?.rotulo || x?.id || x?.repo || '?'), versao: String(x?.versao || ''), porta: Number(x?.pagina?.porta) || null })) };
  }))).filter(Boolean).sort((a, b) => a.nome.localeCompare(b.nome));
  const destino = contas.at(-1) || null;
  // Todo repositório criado no destino gasta vaga, tenha módulo ou não.
  const criados = [...achados.values()].filter(r => r.owner.login.toLowerCase() === destino?.toLowerCase() && r.created_at).map(r => r.created_at);
  // Tudo que ainda está fora do destino, seja módulo ou não: é a conta da previsão.
  const origem = [...achados.values()].filter(r => r.owner.login.toLowerCase() !== destino?.toLowerCase()).map(r => ({ nome: r.name, fork: Boolean(r.fork) }));
  return { contas, destino, criados, origem, semConta, comChave: Boolean(chave), semPrivados, pelaBusca, repos, em: new Date().toISOString() };
}
