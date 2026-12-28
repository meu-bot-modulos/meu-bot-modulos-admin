import { montarFila, rotuloDia } from './fila.js';
const $ = id => document.getElementById(id);
const el = (tag, classe, texto) => { const e = document.createElement(tag); if (classe) e.className = classe; if (texto) e.textContent = texto; return e; };
const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;

function item(x, estado, classe) {
  const li = el('li'), a = el('a', 'repo', x.nome); a.href = x.url; a.target = '_blank'; a.rel = 'noreferrer';
  li.append(a); if (estado) li.append(el('span', classe, estado)); return li;
}
function migracao(d) {
  const f = montarFila(d); $('migracao').hidden = false;
  $('vagas').textContent = f.livres ? `${f.livres === 1 ? 'Resta 1 vaga' : `Restam ${f.livres} vagas`} hoje, de ${f.vagasDia}.` : `Sem vaga hoje: ${plural(f.usadas, 'repositório criado', 'repositórios criados')}, limite de ${f.vagasDia} por dia. Os próximos entram na fila.`;
  $('fila').replaceChildren(...f.fila.map(x => item(x, rotuloDia(x), x.dias ? 'nota' : 'vaga'))); $('vazia').hidden = f.fila.length > 0;
  $('conferir').hidden = !f.copiados.length; $('copiados').replaceChildren(...f.copiados.map(x => item(x)));
}

async function carregar(fresco) {
  $('atualizar').disabled = true;
  try {
    const r = await fetch(`/api/modulos${fresco ? '?fresco=1' : ''}`), d = await r.json(); if (!r.ok) throw new Error(d.erro);
    const feitos = d.repos.filter(x => x.conta.toLowerCase() === d.destino?.toLowerCase()).length;
    $('erro').hidden = !d.semConta.length; $('erro').textContent = d.semConta.length ? `Não achei no GitHub: ${d.semConta.join(', ')}. Confira a opção Contas do GitHub.` : '';
    $('situacao').textContent = `${feitos} de ${plural(d.repos.length, 'repositório', 'repositórios')} em ${d.destino}.`;
    migracao(d);
    $('quando').textContent = `Lido às ${new Date(d.em).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}.${d.comChave ? '' : ' Só os repositórios públicos.'}`;
  } catch (e) { $('situacao').textContent = ''; $('erro').hidden = false; $('erro').textContent = `Não deu para ler: ${e.message}`; }
  $('atualizar').disabled = false;
}
$('atualizar').addEventListener('click', () => carregar(true));
carregar(false);
