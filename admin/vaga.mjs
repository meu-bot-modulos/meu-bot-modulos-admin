// Antes de criar um repositório no destino: node admin/vaga.mjs [nome-do-repositório]
// Sai com 0 se tem vaga agora, 3 se entra na fila e 1 se não deu para ler. Só lê o GitHub. A conta é das últimas 24 horas.
import { execFileSync } from 'node:child_process'; import { ler } from './github.mjs'; import { montarFila, rotuloDia, rotuloHora } from './ui/fila.js'; import { contas, vagasDia, ficam } from './opcoes.mjs';
// Sem GITHUB_TOKEN, usa o login do gh deste computador, se houver: sem chave o GitHub só deixa 60 leituras por hora.
const chave = () => { if (process.env.GITHUB_TOKEN) return process.env.GITHUB_TOKEN; try { return execFileSync('gh', ['auth', 'token'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(); } catch { return ''; } };
try {
  const d = await ler({ contas: contas(), chave: chave(), fresco: true }), f = montarFila({ ...d, vagasDia: vagasDia(), ficam: ficam() }), nome = process.argv[2];
  console.log(`vagas agora: ${f.livres} de ${f.vagasDia} (criados nas últimas 24 horas: ${f.usadas})${f.livres ? '' : `; a próxima abre ${rotuloHora(f.abre)}`}`);
  if (nome && (f.copiados.some(x => x.nome === nome) || d.repos.some(r => r.nome === nome && r.conta.toLowerCase() === d.destino.toLowerCase()))) { console.log(`${nome}: já está no destino`); process.exit(0); }
  const x = nome && f.fila.find(i => i.nome === nome);
  if (nome && !x) { console.log(`${nome}: não está na fila (nome errado, fica na conta de origem ou é privado)`); process.exit(1); }
  for (const i of x ? [x] : f.fila) console.log(`${i.nome}: ${rotuloDia(i)}`);
  process.exit((x ? x.ja : f.livres > 0) ? 0 : 3);
} catch (e) { console.error(e.message + (e.volta ? ` Volta às ${new Date(e.volta).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}.` : '')); process.exit(1); }
