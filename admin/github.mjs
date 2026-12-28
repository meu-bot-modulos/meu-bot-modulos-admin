// Lê no GitHub os repositórios de módulos (os meu-bot-* com modulos.json na raiz) das contas pedidas. Só GET.
const API = process.env.GITHUB_API_TESTE || 'https://api.github.com', CRU = process.env.GITHUB_API_TESTE || 'https://raw.githubusercontent.com';
const VALE = 10 * 60_000;
let guardado = null;

async function pedir(url, chave, tipo = 'application/vnd.github+json') {
  const r = await fetch(url, { headers: { accept: tipo, 'user-agent': 'meu-bot-modulos-admin', ...(chave ? { authorization: `Bearer ${chave}` } : {}) }, signal: AbortSignal.timeout(20_000) });
  if (r.status === 404) return null;
  if (r.status === 401) throw new Error('O GitHub recusou a chave. Confira se ela ainda vale.');
  if (r.status === 429 || (r.status === 403 && r.headers.get('x-ratelimit-remaining') === '0')) throw new Error('O GitHub pediu para esperar: muitas leituras em pouco tempo. Tente de novo em alguns minutos.');
  if (!r.ok) throw new Error(`O GitHub respondeu ${r.status}.`);
  return r.text();
}
async function paginas(rota, chave) {
  const tudo = [];
  for (let n = 1; n <= 10; n++) {
    const t = await pedir(`${API}${rota}${rota.includes('?') ? '&' : '?'}per_page=100&page=${n}`, chave); if (t === null) return null;
    const l = JSON.parse(t); tudo.push(...l); if (l.length < 100) break;
  }
  return tudo;
}

async function manifesto(repo, chave) {
  // O público vem do endereço cru, que não gasta o limite da API.
  const t = await (repo.private ? pedir(`${API}/repos/${repo.full_name}/contents/modulos.json`, chave, 'application/vnd.github.raw') : pedir(`${CRU}/${repo.full_name}/${repo.default_branch}/modulos.json`));
  if (t === null) return null;
  try { const m = JSON.parse(t); if (!Array.isArray(m.modulos)) throw new Error(); return m; } catch { return { erro: true, modulos: [] }; }
}

/** O que precisa de atenção. Separado da leitura para o teste. */
export function avisos(repos) {
  const todos = repos.filter(r => !r.modelo).flatMap(r => r.modulos.map(m => ({ ...m, repo: r.nome }))), out = [];
  const grupos = campo => { const g = new Map(); for (const m of todos) if (m[campo]) g.set(m[campo], [...(g.get(m[campo]) || []), m]); return g; };
  for (const [porta, l] of grupos('porta')) { const ids = [...new Set(l.map(m => m.id))]; if (ids.length > 1) out.push(`Porta ${porta} usada por ${ids.join(' e ')}: os dois não ligam na mesma máquina.`); }
  for (const [id, l] of grupos('id')) if (l.length > 1) out.push(`${id} está em ${l.length} repositórios: ${l.map(m => `${m.repo} (${m.versao})`).join(', ')}.`);
  for (const r of repos) if (r.erro) out.push(`${r.nome}: o modulos.json tem erro e o app não instala.`);
  return out;
}

export async function ler({ contas, chave, fresco }) {
  const marca = JSON.stringify([contas, chave]);
  if (!fresco && guardado?.marca === marca && Date.now() - guardado.em < VALE) return guardado.dados;
  const achados = new Map(), semConta = [];
  for (const c of contas) { const l = await paginas(`/users/${c}/repos`, chave); if (l === null) semConta.push(c); else for (const r of l) achados.set(r.full_name, r); }
  if (chave) for (const r of (await paginas('/user/repos', chave)) || []) if (contas.some(c => c.toLowerCase() === r.owner.login.toLowerCase())) achados.set(r.full_name, r);
  const candidatos = [...achados.values()].filter(r => r.name.startsWith('meu-bot-') && !r.archived);
  const repos = (await Promise.all(candidatos.map(async r => {
    const m = await manifesto(r, chave); if (!m) return null;
    return { nome: r.name, conta: r.owner.login, url: r.html_url, privado: r.private, modelo: Boolean(r.is_template), erro: Boolean(m.erro), mexido: r.pushed_at, abertas: r.open_issues_count || 0,
      modulos: m.modulos.map(x => ({ id: String(x?.id || x?.repo || '?'), rotulo: String(x?.rotulo || x?.id || x?.repo || '?'), versao: String(x?.versao || ''), porta: Number(x?.pagina?.porta) || null })) };
  }))).filter(Boolean).sort((a, b) => a.nome.localeCompare(b.nome));
  const destino = contas.at(-1) || null;
  // Todo repositório criado no destino gasta vaga, tenha módulo ou não.
  const criados = [...achados.values()].filter(r => r.owner.login.toLowerCase() === destino?.toLowerCase() && r.created_at).map(r => r.created_at);
  const dados = { contas, destino, criados, semConta, comChave: Boolean(chave), repos, avisos: avisos(repos), em: new Date().toISOString() };
  guardado = { marca, em: Date.now(), dados };
  return dados;
}
