import { montarFila, previsao, dataLonga, rotuloDia, rotuloHora } from './fila.js';
const $ = id => document.getElementById(id);
const el = (tag, classe, texto) => { const e = document.createElement(tag); if (classe) e.className = classe; if (texto) e.textContent = texto; return e; };
const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;

const curta = d => d.toLocaleDateString('pt-BR');
const hora = d => d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
const quandoFoi = d => d.toDateString() === new Date().toDateString() ? `às ${hora(d)}` : `em ${d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })} às ${hora(d)}`;
const volta = v => v ? ` Volta ${quandoFoi(new Date(v))}.` : '';
function item(x, estado, classe) {
  const li = el('li'), a = el('a', 'repo', x.nome); a.href = x.url; a.target = '_blank'; a.rel = 'noreferrer';
  li.append(a); if (estado) li.append(el('span', classe, estado)); return li;
}
function migracao(d) {
  const f = montarFila(d); $('migracao').hidden = false;
  $('vagas').textContent = f.livres ? `${f.livres === 1 ? 'Resta 1 vaga' : `Restam ${f.livres} vagas`} agora, de ${f.vagasDia} a cada 24 horas.` : `Sem vaga agora: ${plural(f.usadas, 'repositório criado', 'repositórios criados')} nas últimas 24 horas, limite de ${f.vagasDia}. A próxima abre ${rotuloHora(f.abre)}.`;
  $('fila').replaceChildren(...f.fila.map(x => item(x, rotuloDia(x), x.ja ? 'vaga' : 'nota'))); $('vazia').hidden = f.fila.length > 0;
  $('conferir').hidden = !f.copiados.length; $('copiados').replaceChildren(...f.copiados.map(x => item(x)));
  const p = previsao(d, f.copiados), atual = p.ritmos.find(r => r.atual); $('previsao').hidden = !p.total; if (!p.total) return;
  $('fim').textContent = `${p.total === 1 ? 'Falta 1 repositório' : `Faltam ${p.total} repositórios`}. Com ${d.vagasDia} por dia, termina em ${dataLonga(atual.todos)}.`;
  $('ritmos').replaceChildren(...p.ritmos.map(r => { const tr = el('tr', r.atual ? 'atual' : ''), th = el('th', '', String(r.v)); th.scope = 'row'; tr.append(th, el('td', '', curta(r.todos)), el('td', '', curta(r.semForks))); return tr; }));
  $('conta').textContent = [p.forks && `Inclui ${plural(p.forks, 'fork', 'forks')}.`, d.comChave ? '' : p.privados ? `Inclui ${plural(p.privados, 'privado', 'privados')}, pelo número que está nas opções.` : 'Só os públicos: informe os privados nas opções.'].filter(Boolean).join(' ');
}

async function carregar(fresco) {
  $('atualizar').disabled = true;
  try {
    const r = await fetch(`/api/modulos${fresco ? '?fresco=1' : ''}`), d = await r.json(); if (!r.ok) throw Object.assign(new Error(d.erro), { volta: d.volta });
    const feitos = d.repos.filter(x => x.conta.toLowerCase() === d.destino?.toLowerCase()).length;
    // O GitHub não respondeu e o servidor mandou a leitura guardada: a página segue de pé e diz de quando ela é.
    const avisos = [d.semConta.length && `Não achei no GitHub: ${d.semConta.join(', ')}. Confira a opção Contas do GitHub.`, d.semPrivados && `Os repositórios privados podem faltar nesta leitura: o GitHub pediu para esperar.${volta(d.semPrivados.volta)}`, d.aviso && `${d.aviso.motivo}${volta(d.aviso.volta)} Esta é a leitura de antes: o que foi criado depois dela não aparece.`].filter(Boolean);
    $('erro').hidden = !avisos.length; $('erro').textContent = avisos.join(' ');
    $('situacao').textContent = `${feitos} de ${plural(d.repos.length, 'repositório', 'repositórios')} em ${d.destino}.`;
    migracao(d);
    $('quando').textContent = `Lido ${quandoFoi(new Date(d.em))}.${d.comChave ? '' : ' Só os repositórios públicos.'}`;
  } catch (e) { $('situacao').textContent = ''; $('erro').hidden = false; $('erro').textContent = `Não deu para ler: ${e.message}${volta(e.volta)}`; }
  $('atualizar').disabled = false;
}
$('atualizar').addEventListener('click', () => carregar(true));
carregar(false);
// Mantém a página em dia. A leitura do servidor vale 10 minutos, então isto quase nunca chega ao GitHub; e quando o
// GitHub manda esperar, o servidor não insiste na listagem antes da hora.
setInterval(() => { if (!document.hidden) carregar(false); }, 60_000);
