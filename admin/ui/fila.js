// Tem vaga agora ou entra na fila? O GitHub barra a conta que cria repositórios demais em pouco tempo, então a conta é
// das últimas 24 horas e não do dia do calendário: à meia-noite nada zera. Usado pela página e pelo admin/vaga.mjs; as
// horas são as de quem olha (fuso do computador).
const DIA = 24 * 3_600_000, dia = d => new Date(d.getFullYear(), d.getMonth(), d.getDate()), minuto = t => new Date(Math.ceil(t / 60_000) * 60_000);
const mesma = (a, b) => a.toLowerCase() === String(b || '').toLowerCase();
/** As criações que ainda gastam vaga: as das últimas 24 horas, da mais antiga à mais nova. */
const recentes = (criados, agora) => criados.map(c => +new Date(c)).filter(t => t > agora - DIA).sort((a, b) => a - b);

export function montarFila({ repos, destino, criados, vagasDia, ficam }, agora = new Date()) {
  const gastas = recentes(criados, agora), usadas = gastas.length, livres = Math.max(0, vagasDia - usadas);
  // A vaga seguinte abre quando a criação que está vagasDia posições atrás completa 24 horas.
  const abreEm = () => gastas.length < vagasDia ? +agora : gastas[gastas.length - vagasDia] + DIA;
  // A hora sobe para o minuto cheio: "às 18:59" nunca é antes de a vaga abrir.
  const marca = t => { const ja = t <= +agora, quando = ja ? new Date(+agora) : minuto(t); return { ja, dias: Math.round((dia(quando) - dia(agora)) / DIA), quando }; };
  const abre = marca(abreEm());
  const chave = m => `${m.id}@${m.versao}`, la = repos.filter(r => mesma(r.conta, destino)), nomes = new Set(la.map(r => r.nome)), mods = new Set(la.flatMap(r => r.modulos.map(chave)));
  const fora = repos.filter(r => !mesma(r.conta, destino) && !r.modelo && !r.privado && !ficam.some(f => mesma(f, r.nome)));
  // Já está no destino com o mesmo nome, ou com outro nome e os mesmos módulos na mesma versão.
  const jaFoi = r => nomes.has(r.nome) || (r.modulos.length > 0 && r.modulos.every(m => mods.has(chave(m))));
  // Cada um da fila gasta a vaga que recebe: o seguinte espera a próxima.
  const fila = fora.filter(r => !jaFoi(r)).map(r => { const t = abreEm(); gastas.push(t); return { nome: r.nome, url: r.url, ...marca(t) }; });
  return { vagasDia, usadas, livres, abre, fila, copiados: fora.filter(jaFoi).map(r => ({ nome: r.nome, url: r.url })) };
}

// O único que não sai da conta de origem.
const FICA = 'meu-bot', RITMOS = [1, 3, 5, 10];
/** Quando termina de migrar tudo, em cada ritmo. `privados` é o que a leitura sem chave não vê. */
export function previsao({ origem, repos, destino, criados, vagasDia, privados = 0, comChave }, copiados = [], agora = new Date()) {
  const la = new Set([...repos.filter(r => mesma(r.conta, destino)).map(r => r.nome), ...copiados.map(c => c.nome)]), hoje = dia(agora);
  const faltam = origem.filter(r => r.nome !== FICA && !la.has(r.nome)), forks = faltam.filter(r => r.fork).length, extra = comChave ? 0 : privados, total = faltam.length + extra;
  const usadas = recentes(criados, agora).length;
  const fim = (n, v) => new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() + Math.ceil(Math.max(0, n - Math.max(0, v - usadas)) / v));
  return { total, forks, privados: extra, ritmos: [...new Set([...RITMOS, vagasDia])].sort((a, b) => a - b).map(v => ({ v, atual: v === vagasDia, todos: fim(total, v), semForks: fim(total - forks, v) })) };
}
export const dataLonga = (d, ano = true) => d.toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', ...(ano ? { year: 'numeric' } : {}) });
/** "hoje às 18:59", "amanhã às 01:13" ou "qui., 31/12 às 18:59". */
export const rotuloHora = x => `${x.dias === 0 ? 'hoje' : x.dias === 1 ? 'amanhã' : x.quando.toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit' })} às ${x.quando.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`;
export const rotuloDia = x => x.ja ? 'Tem vaga agora' : rotuloHora(x).replace(/^./, c => c.toUpperCase());
export const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;
// Com a leitura velha não se sabe o que foi criado depois dela, e sem os privados a conta das criações pode sair menor:
// nos dois casos nem vaga nem hora se afirmam.
const incerta = d => Boolean(d.aviso || d.semPrivados);
export const textoVagas = (f, d) => incerta(d) ? 'Não dá para confirmar se há vaga agora: falta uma leitura completa do GitHub.'
  : f.livres ? `${f.livres === 1 ? 'Resta 1 vaga' : `Restam ${f.livres} vagas`} agora, de ${f.vagasDia} a cada 24 horas.`
  : `Sem vaga agora: ${plural(f.usadas, 'repositório criado', 'repositórios criados')} nas últimas 24 horas, limite de ${f.vagasDia}. A próxima abre ${rotuloHora(f.abre)}.`;
/** O texto e a classe ao lado de cada módulo da fila. */
export const estadoVaga = (x, d) => incerta(d) ? ['', ''] : [rotuloDia(x), x.ja ? 'vaga' : 'nota'];
/** A lista que veio pela busca pode estar atrasada. Com a leitura velha não se repete: o aviso dela já diz mais. */
export const avisoBusca = d => d.pelaBusca && !d.aviso ? 'Esta lista veio pela busca do GitHub e pode estar atrasada: um repositório recém-criado pode faltar, e a conta das vagas também. Antes de criar um, confira com npm run vaga.' : '';
