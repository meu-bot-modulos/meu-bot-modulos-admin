// Tem vaga hoje ou entra na fila? O GitHub barra a conta que cria repositórios demais em pouco tempo, então cada dia
// tem um número de vagas. Usado pela página e pelo admin/vaga.mjs; o dia é o de quem olha (fuso do computador).
const dia = d => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const mesma = (a, b) => a.toLowerCase() === String(b || '').toLowerCase();

export function montarFila({ repos, destino, criados, vagasDia, ficam }, agora = new Date()) {
  const hoje = dia(agora), usadas = criados.filter(c => +dia(new Date(c)) === +hoje).length, livres = Math.max(0, vagasDia - usadas);
  const la = repos.filter(r => mesma(r.conta, destino)), nomes = new Set(la.map(r => r.nome)), ids = new Set(la.flatMap(r => r.modulos.map(m => m.id)));
  // O destino é público: módulo privado não entra na fila sozinho.
  const fora = repos.filter(r => !mesma(r.conta, destino) && !r.modelo && !r.privado && !ficam.some(f => mesma(f, r.nome)));
  // Já está no destino com o mesmo nome, ou com outro nome e os mesmos módulos.
  const jaFoi = r => nomes.has(r.nome) || (r.modulos.length > 0 && r.modulos.every(m => ids.has(m.id)));
  const fila = fora.filter(r => !jaFoi(r)).map((r, i) => {
    const dias = i < livres ? 0 : 1 + Math.floor((i - livres) / vagasDia);
    return { nome: r.nome, url: r.url, dias, quando: new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() + dias) };
  });
  return { vagasDia, usadas, livres, fila, copiados: fora.filter(jaFoi).map(r => ({ nome: r.nome, url: r.url })) };
}
export const rotuloDia = x => x.dias === 0 ? 'Tem vaga hoje' : x.dias === 1 ? 'Amanhã' : x.quando.toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit' });
