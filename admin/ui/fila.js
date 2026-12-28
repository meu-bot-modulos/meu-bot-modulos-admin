// Tem vaga hoje ou entra na fila? O GitHub barra a conta que cria repositórios demais em pouco tempo, então cada dia
// tem um número de vagas. Usado pela página e pelo admin/vaga.mjs; o dia é o de quem olha (fuso do computador).
const dia = d => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const mesma = (a, b) => a.toLowerCase() === String(b || '').toLowerCase();

export function montarFila({ repos, destino, criados, vagasDia, ficam }, agora = new Date()) {
  const hoje = dia(agora), usadas = criados.filter(c => +dia(new Date(c)) === +hoje).length, livres = Math.max(0, vagasDia - usadas);
  const chave = m => `${m.id}@${m.versao}`, la = repos.filter(r => mesma(r.conta, destino)), nomes = new Set(la.map(r => r.nome)), mods = new Set(la.flatMap(r => r.modulos.map(chave)));
  const fora = repos.filter(r => !mesma(r.conta, destino) && !r.modelo && !r.privado && !ficam.some(f => mesma(f, r.nome)));
  // Já está no destino com o mesmo nome, ou com outro nome e os mesmos módulos na mesma versão.
  const jaFoi = r => nomes.has(r.nome) || (r.modulos.length > 0 && r.modulos.every(m => mods.has(chave(m))));
  const fila = fora.filter(r => !jaFoi(r)).map((r, i) => {
    const dias = i < livres ? 0 : 1 + Math.floor((i - livres) / vagasDia);
    return { nome: r.nome, url: r.url, dias, quando: new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() + dias) };
  });
  return { vagasDia, usadas, livres, fila, copiados: fora.filter(jaFoi).map(r => ({ nome: r.nome, url: r.url })) };
}

// O único que não sai da conta de origem.
const FICA = 'meu-bot', RITMOS = [1, 3, 5, 10];
/** Quando termina de migrar tudo, em cada ritmo. `privados` é o que a leitura sem chave não vê. */
export function previsao({ origem, repos, destino, criados, vagasDia, privados = 0, comChave }, copiados = [], agora = new Date()) {
  const la = new Set([...repos.filter(r => mesma(r.conta, destino)).map(r => r.nome), ...copiados.map(c => c.nome)]), hoje = dia(agora);
  const faltam = origem.filter(r => r.nome !== FICA && !la.has(r.nome)), forks = faltam.filter(r => r.fork).length, extra = comChave ? 0 : privados, total = faltam.length + extra;
  const usadas = criados.filter(c => +dia(new Date(c)) === +hoje).length;
  const fim = (n, v) => new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() + Math.ceil(Math.max(0, n - Math.max(0, v - usadas)) / v));
  return { total, forks, privados: extra, ritmos: [...new Set([...RITMOS, vagasDia])].sort((a, b) => a - b).map(v => ({ v, atual: v === vagasDia, todos: fim(total, v), semForks: fim(total - forks, v) })) };
}
export const dataLonga = (d, ano = true) => d.toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', ...(ano ? { year: 'numeric' } : {}) });
export const rotuloDia = x => x.dias === 0 ? 'Tem vaga hoje' : x.dias === 1 ? 'Amanhã' : x.quando.toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit' });
