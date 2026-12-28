const $ = id => document.getElementById(id);
const el = (tag, classe, texto) => { const e = document.createElement(tag); if (classe) e.className = classe; if (texto) e.textContent = texto; return e; };
const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;

function linha(r) {
  const li = el('li'), t = el('div', 'repo'), a = el('a', '', r.nome); a.href = r.url; a.target = '_blank'; a.rel = 'noreferrer';
  t.append(a);
  for (const m of r.modulos) t.append(el('span', 'nota', [m.rotulo, m.versao, m.porta && `porta ${m.porta}`].filter(Boolean).join(' · ')));
  if (r.abertas) t.append(el('span', 'nota', plural(r.abertas, 'issue ou PR aberta', 'issues e PRs abertas')));
  li.append(t, el('span', r.privado ? 'privado' : 'nota', r.modelo ? 'Modelo' : r.privado ? 'Privado' : 'Público'));
  return li;
}

async function carregar(fresco) {
  $('atualizar').disabled = true;
  try {
    const r = await fetch(`/api/modulos${fresco ? '?fresco=1' : ''}`), d = await r.json(); if (!r.ok) throw new Error(d.erro);
    const feitos = d.repos.filter(x => x.conta.toLowerCase() === d.destino?.toLowerCase()).length;
    $('erro').hidden = true;
    $('situacao').textContent = `${feitos} de ${plural(d.repos.length, 'repositório', 'repositórios')} em ${d.destino}.`;
    $('atencao').hidden = !d.avisos.length; $('avisos').replaceChildren(...d.avisos.map(x => el('li', '', x)));
    $('contas').replaceChildren(...[...d.contas].reverse().map(c => {
      const s = el('section'), l = d.repos.filter(x => x.conta.toLowerCase() === c.toLowerCase()), ul = el('ul'); ul.append(...l.map(linha));
      s.append(el('h2', '', c), l.length ? ul : el('p', 'nota', d.semConta.includes(c) ? 'Esta conta não existe no GitHub.' : 'Nenhum módulo aqui ainda.')); return s;
    }));
    $('quando').textContent = `Lido às ${new Date(d.em).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}.${d.comChave ? '' : ' Sem a chave do GitHub, só aparecem os públicos.'}`;
  } catch (e) { $('situacao').textContent = ''; $('erro').hidden = false; $('erro').textContent = `Não deu para ler: ${e.message}`; }
  $('atualizar').disabled = false;
}
$('atualizar').addEventListener('click', () => carregar(true));
carregar(false);
