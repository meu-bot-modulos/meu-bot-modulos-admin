import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import http from 'node:http'; import os from 'node:os'; import path from 'node:path'; import { spawn } from 'node:child_process'; import { fileURLToPath } from 'node:url';
import { avisoBusca, estadoVaga, montarFila, previsao, rotuloDia, rotuloHora, textoVagas } from '../admin/ui/fila.js';
const R = fileURLToPath(new URL('..', import.meta.url)), l = f => fs.readFileSync(path.join(R, f), 'utf8'), P = 18893;
const mod = (id, porta, versao = '1.0.0') => ({ id, versao, porta });

test('id, porta e versão batem entre os arquivos', () => {
  const m = JSON.parse(l('modulos.json')).modulos[0];
  assert.equal(m.credenciais, undefined, 'o app não liga módulo com chave por preencher');
  assert.match(l('admin/config.sh'), new RegExp(`^ID=${m.id}$`, 'm')); assert.ok(l('admin/config.sh').includes(`:-${m.pagina.porta}}`)); assert.ok(l('admin/server.mjs').includes(`|| ${m.pagina.porta})`)); assert.equal(JSON.parse(l('package.json')).version, m.versao);
});
test('fila: a conta é das últimas 24 horas, cada um ganha a hora da sua vaga, o que fica e o que já foi copiado', () => {
  const agora = new Date(2026, 11, 31, 23, 30), em = (d, h, m = 0, s = 0) => new Date(2026, 11, d, h, m, s).toISOString(), r = (conta, nome, id, modelo) => ({ conta, nome, modelo, url: '', modulos: [mod(id || nome, 1)] });
  const repos = ['a', 'b', 'c', 'd'].map(n => r('velha', n)).concat({ ...r('velha', 'secreto'), privado: true }, r('velha', 'fica'), r('velha', 'mod', 'mod', true), r('velha', 'antigo', 'z'), r('Nova', 'renomeado', 'z'));
  const f = (criados, vagasDia = 2) => montarFila({ repos, destino: 'nova', criados, vagasDia, ficam: ['Fica'] }, agora), rotulos = x => x.fila.map(rotuloDia);
  const passou = f([em(30, 23), em(31, 0)]); assert.deepEqual([passou.usadas, passou.livres, passou.abre.ja], [1, 1, true], 'o que fez 24 horas devolve a vaga');
  assert.deepEqual(rotulos(passou), ['Tem vaga agora', 'Amanhã às 00:00', 'Amanhã às 23:30', 'Sáb., 02/01 às 00:00']);
  const virada = f([em(31, 0), em(30, 23, 45)]); assert.deepEqual([virada.usadas, virada.livres, virada.fila[0].ja], [2, 0, false], 'a meia-noite não zera: ontem à noite ainda gasta vaga');
  assert.equal(rotuloHora(virada.abre), 'hoje às 23:45'); assert.deepEqual(rotulos(virada), ['Hoje às 23:45', 'Amanhã às 00:00', 'Amanhã às 23:45', 'Sáb., 02/01 às 00:00']);
  const cheio = f([em(31, 1), em(31, 2), em(31, 3)]); assert.deepEqual([cheio.usadas, cheio.livres], [3, 0]); assert.deepEqual(cheio.fila.map(x => x.dias), [1, 1, 2, 2]); assert.deepEqual(cheio.copiados.map(x => x.nome), ['antigo']);
  assert.equal(cheio.fila[0].quando.getFullYear(), 2027); assert.equal(rotuloHora(cheio.abre), 'amanhã às 02:00', 'acima do limite, espera a que falta sair'); assert.match(rotuloDia(cheio.fila[2]), /02\/01 às 02:00/);
  assert.deepEqual(rotulos(f([])).slice(0, 3), ['Tem vaga agora', 'Tem vaga agora', 'Amanhã às 23:30'], 'quem recebe a vaga gasta: o terceiro espera o primeiro');
  assert.equal(rotuloDia(f([em(31, 1, 0, 30)], 1).fila[0]), 'Amanhã às 01:01', 'a hora sobe para o minuto cheio'); assert.equal(f(['torto', em(31, 23, 0)], 1).usadas, 1);
});
test('com a leitura velha ou sem os privados a página não afirma vaga nem hora', () => {
  const agora = new Date(2026, 11, 31, 12), f = criados => montarFila({ repos: [{ conta: 'velha', nome: 'a', url: '', modulos: [] }], destino: 'nova', criados, vagasDia: 1, ficam: [] }, agora);
  const livre = f([]), cheia = f([new Date(2026, 11, 31, 9).toISOString()]), incertas = [{ aviso: { motivo: 'x', volta: null } }, { semPrivados: { volta: '2026-12-31T16:00:00Z' } }], certa = { semPrivados: null };
  assert.match(textoVagas(livre, certa), /^Resta 1 vaga agora/); assert.deepEqual(estadoVaga(livre.fila[0], certa), ['Tem vaga agora', 'vaga']);
  assert.match(textoVagas(cheia, certa), /^Sem vaga agora: 1 repositório criado .* amanhã às 09:00\.$/); assert.deepEqual(estadoVaga(cheia.fila[0], certa), ['Amanhã às 09:00', 'nota']);
  for (const d of incertas) for (const x of [livre, cheia]) { assert.match(textoVagas(x, d), /^Não dá para confirmar/); assert.deepEqual(estadoVaga(x.fila[0], d), ['', '']); }
});
test('versão diferente no destino não conta como copiado', () => {
  const f = montarFila({ repos: [{ conta: 'velha', nome: 'junto', modulos: [mod('z', 1, '2.0.0')] }, { conta: 'nova', nome: 'z', modulos: [mod('z', 1)] }], destino: 'nova', criados: [], vagasDia: 5, ficam: [] });
  assert.deepEqual([f.fila.map(x => x.nome), f.copiados], [['junto'], []]);
});
test('previsão: o fim em cada ritmo, sem o meu-bot nem o que já foi', () => {
  const agora = new Date(2026, 11, 28, 19), hoje = new Date(2026, 11, 28, 18).toISOString(), origem = [{ nome: 'meu-bot' }, { nome: 'foi' }, ...Array.from({ length: 189 }, (_, i) => ({ nome: `r${i}`, fork: i < 38 }))];
  const d = { origem, repos: [{ conta: 'nova', nome: 'foi' }], destino: 'nova', criados: Array(10).fill(hoje), vagasDia: 5, privados: 47 }, p = previsao(d, [], agora), data = x => [x.getDate(), x.getMonth() + 1, x.getFullYear()];
  assert.deepEqual([p.total, p.forks, p.ritmos.map(r => r.v)], [236, 38, [1, 3, 5, 10]]); const r = v => p.ritmos.find(x => x.v === v);
  assert.deepEqual(data(r(5).todos), [14, 2, 2027]); assert.deepEqual(data(r(5).semForks), [6, 2, 2027]); assert.deepEqual(data(r(1).todos), [21, 8, 2027]); assert.deepEqual(data(r(10).todos), [21, 1, 2027]);
  assert.deepEqual(data(previsao({ ...d, origem: origem.slice(0, 5), criados: [], privados: 0 }, [], agora).ritmos[2].todos), [28, 12, 2026], 'cabe nas vagas de hoje'); assert.equal(previsao({ ...d, comChave: true }, [], agora).total, 189);
  assert.deepEqual(data(previsao({ ...d, criados: Array(10).fill(new Date(2026, 11, 27, 20).toISOString()) }, [], agora).ritmos[2].todos), [14, 2, 2027], 'os de ontem à noite contam igual');
  assert.deepEqual(data(previsao({ ...d, origem: origem.slice(0, 5), criados: Array(5).fill(new Date(2026, 11, 27, 20).toISOString()), privados: 0 }, [], agora).ritmos[2].todos), [29, 12, 2026], 'e tiram as vagas de agora');
});
test('lê as contas, mostra o privado só com a chave, e a chave não sai na resposta nem no log', async t => {
  const b = fs.mkdtempSync(path.join(os.tmpdir(), 'adm-')), dir = path.join(b, 'mod'); fs.mkdirSync(dir); fs.writeFileSync(path.join(dir, 'pagina.token'), 'tok'); fs.writeFileSync(path.join(b, 'k.env'), ''); fs.writeFileSync(path.join(dir, 'opcoes.json'), JSON.stringify({ CONTAS: 'velha; nova' }));
  const repo = (conta, name, priv) => ({ name, full_name: `${conta}/${name}`, owner: { login: conta }, private: priv, default_branch: 'main', html_url: `https://github.com/${conta}/${name}`, pushed_at: '2026-01-01T00:00:00Z' });
  const pub = repo('velha', 'meu-bot-a', false), pri = repo('velha', 'meu-bot-b', true), metodos = new Set();
  const gh = http.createServer((q, r) => { metodos.add(q.method); const p = new URL(q.url, 'http://x').pathname, ok = o => r.end(JSON.stringify(o)), m = id => ({ modulos: [{ id, versao: '1.0.0', pagina: { porta: 9 } }] });
    if (p === '/users/velha/repos') return ok([pub, repo('velha', 'outro', false), repo('velha', 'meu-bot-sem', false)]); if (p === '/users/nova/repos') return ok([]);
    if (p === '/user/repos' && q.headers.authorization === 'Bearer segredo-gh') return ok([pub, pri, repo('alheia', 'meu-bot-z', true)]);
    if (p === '/velha/meu-bot-a/main/modulos.json') { assert.equal(q.headers.authorization, undefined); return ok(m('a')); } if (p === '/repos/velha/meu-bot-b/contents/modulos.json') return ok(m('b')); r.statusCode = 404; r.end(); }).listen(0, '127.0.0.1');
  await new Promise(ok => gh.once('listening', ok));
  const env = { ...process.env, MODULO_DIR: dir, MODULO_PAGINA_TOKEN: path.join(dir, 'pagina.token'), MODULO_ENV: path.join(b, 'k.env'), MODULO_OPCOES: path.join(dir, 'opcoes.json'), PORTA_DE_TESTE: String(P), GITHUB_API_TESTE: `http://127.0.0.1:${gh.address().port}` };
  const sh = f => new Promise(ok => { const c = spawn('sh', [path.join(R, 'admin', f)], { env }); let s = ''; c.stdout.on('data', d => { s += d; }); c.stderr.on('data', d => { s += d; }); c.on('exit', codigo => ok({ codigo, s })); });
  t.after(async () => { await sh('desinstalar.sh'); gh.close(); fs.rmSync(b, { recursive: true, force: true }); });
  const i = await sh('instalar.sh'); assert.equal(i.codigo, 0, i.s); assert.match((await sh('testar.sh')).s, /teste=ok/);
  const u = `http://127.0.0.1:${P}`, h = { headers: { cookie: 'modulo=tok' } }, nomes = d => d.repos.map(x => x.nome), pega = async () => (await fetch(`${u}/api/modulos`, h)).json();
  assert.equal((await fetch(`${u}/api/modulos`)).status, 403); assert.deepEqual(nomes(await pega()), ['meu-bot-a']);
  fs.writeFileSync(path.join(b, 'k.env'), "GITHUB_TOKEN='segredo-gh'\n"); const d = await pega();
  assert.deepEqual(nomes(d), ['meu-bot-a', 'meu-bot-b']); assert.equal(d.destino, 'nova'); assert.equal(d.vagasDia, 5); assert.deepEqual(d.criados, []); assert.deepEqual([...metodos], ['GET'], 'só lê');
  assert.ok(!JSON.stringify(d).includes('segredo-gh') && !fs.readFileSync(path.join(dir, 'servico.log'), 'utf8').includes('segredo-gh'));
});
test('acabadas as leituras, a lista vem pela busca; religado, vale a leitura guardada; e com o GitHub fora ela segue na tela com aviso', async t => {
  const b = fs.mkdtempSync(path.join(os.tmpdir(), 'adm-')), arquivo = path.join(b, 'leitura.json'), pedidos = []; let fora = false;
  const pub = { name: 'meu-bot-a', full_name: 'velha/meu-bot-a', owner: { login: 'velha' }, private: false, default_branch: 'main', html_url: '', pushed_at: '2026-01-01T00:00:00Z', created_at: '2026-01-01T00:00:00Z' };
  const gh = http.createServer((q, r) => { const u = new URL(q.url, 'http://x'), p = u.pathname; pedidos.push(p); if (fora) { r.statusCode = 500; return r.end(); }
    if (p.startsWith('/users/')) { r.writeHead(403, { 'x-ratelimit-remaining': '0', 'x-ratelimit-reset': String(Math.ceil(Date.now() / 1000) + 600) }); return r.end(); }
    if (p === '/search/repositories') { const c = /^user:(\S+) fork:true$/.exec(u.searchParams.get('q'))?.[1]; if (c === 'sumiu') { r.statusCode = 422; return r.end(); } return r.end(JSON.stringify({ incomplete_results: false, items: c === 'velha' ? [pub] : [] })); }
    if (p === '/velha/meu-bot-a/main/modulos.json') return r.end(JSON.stringify({ modulos: [{ id: 'a', versao: '1.0.0' }] })); r.statusCode = 404; r.end(); }).listen(0, '127.0.0.1');
  await new Promise(ok => gh.once('listening', ok)); const antes = process.env.GITHUB_API_TESTE; process.env.GITHUB_API_TESTE = `http://127.0.0.1:${gh.address().port}`;
  t.after(() => { gh.close(); fs.rmSync(b, { recursive: true, force: true }); if (antes === undefined) delete process.env.GITHUB_API_TESTE; else process.env.GITHUB_API_TESTE = antes; });
  const pede = { contas: ['velha', 'sumiu', 'nova'], chave: 'segredo-gh', arquivo }, nomes = d => d.repos.map(x => x.nome), listagens = () => pedidos.filter(p => p.startsWith('/users/')).length;
  const { ler } = await import('../admin/github.mjs?primeira'), d = await ler(pede);
  assert.deepEqual([nomes(d), d.semConta, d.criados, d.aviso], [['meu-bot-a'], ['sumiu'], [], undefined]); assert.equal(listagens(), 1, 'depois da recusa não insiste na listagem');
  assert.equal(fs.statSync(arquivo).mode & 0o777, 0o600); assert.ok(!fs.readFileSync(arquivo, 'utf8').includes('segredo-gh'), 'a chave não vai para o disco');
  fora = true; const religado = (await import('../admin/github.mjs?religado')).ler, feitos = pedidos.length;
  assert.equal((await religado(pede)).em, d.em); assert.equal(pedidos.length, feitos, 'dentro dos 10 minutos, religar não relê o GitHub');
  const velha = await religado({ ...pede, fresco: true }); assert.deepEqual([nomes(velha), velha.em, velha.aviso], [['meu-bot-a'], d.em, { motivo: 'O GitHub respondeu 500.', volta: null }]);
  assert.equal((await religado({ ...pede, chave: 'outra', fresco: false }).catch(e => e)).message, 'O GitHub respondeu 500.', 'a leitura de outra chave não serve');
  await assert.rejects(religado({ ...pede, exata: true }), /500/, 'npm run vaga não aceita leitura velha');
  fora = false; const e = await (await import('../admin/github.mjs?semBusca')).ler({ contas: ['velha'], chave: '', fresco: true, arquivo: path.join(b, 'sem-chave.json') }).then(() => null, e => e); assert.equal(e, null, 'sem chave a busca também responde');
});
const semLeituras = r => { r.writeHead(403, { 'x-ratelimit-remaining': '0', 'x-ratelimit-reset': String(Math.ceil(Date.now() / 1000) + 600) }); r.end(); };
test('npm run vaga não decide pela busca: acabadas as leituras, sai com 1 e diz a hora da volta', async t => {
  const b = fs.mkdtempSync(path.join(os.tmpdir(), 'adm-')), opcoes = path.join(b, 'opcoes.json'), pedidos = []; fs.writeFileSync(opcoes, JSON.stringify({ CONTAS: 'velha; nova' }));
  // A busca está atrasada: não mostra o que acabou de ser criado, e por ela haveria vaga.
  const gh = http.createServer((q, r) => { const p = new URL(q.url, 'http://x').pathname; pedidos.push(p); if (p.startsWith('/users/')) return semLeituras(r); r.end(JSON.stringify({ incomplete_results: false, items: [] })); }).listen(0, '127.0.0.1');
  await new Promise(ok => gh.once('listening', ok)); t.after(() => { gh.close(); fs.rmSync(b, { recursive: true, force: true }); });
  // Sem GITHUB_TOKEN e sem gh no PATH: é o caso sem chave.
  const env = { PATH: b, MODULO_OPCOES: opcoes, GITHUB_API_TESTE: `http://127.0.0.1:${gh.address().port}` };
  const v = await new Promise(ok => { const c = spawn(process.execPath, [path.join(R, 'admin/vaga.mjs')], { env }); let s = ''; c.stdout.on('data', d => { s += d; }); c.stderr.on('data', d => { s += d; }); c.on('close', codigo => ok({ codigo, s })); });
  assert.equal(v.codigo, 1, v.s); assert.match(v.s, /pediu para esperar.*Volta às \d\d:\d\d/); assert.doesNotMatch(v.s, /vagas agora/); assert.ok(!pedidos.includes('/search/repositories'));
});
test('com chave e sem leituras, a página segue com os públicos e avisa que os privados podem faltar', async t => {
  const repo = (name, priv) => ({ name, full_name: `velha/${name}`, owner: { login: 'velha' }, private: priv, default_branch: 'main', html_url: '', pushed_at: '2026-01-01T00:00:00Z', created_at: '2026-01-01T00:00:00Z' }), pedidos = [];
  let listagem = false;
  const gh = http.createServer((q, r) => { const u = new URL(q.url, 'http://x'), p = u.pathname, ok = o => r.end(JSON.stringify(o)); pedidos.push(p);
    if (p === '/search/repositories') return ok({ incomplete_results: false, items: u.searchParams.get('q').startsWith('user:velha ') ? [repo('meu-bot-a', false), repo('meu-bot-b', true)] : [] });
    if (p === '/velha/meu-bot-a/main/modulos.json') return ok({ modulos: [{ id: 'a', versao: '1.0.0' }] });
    if (listagem && p.startsWith('/users/')) return ok(p === '/users/velha/repos' ? [repo('meu-bot-a', false)] : []); semLeituras(r); }).listen(0, '127.0.0.1');
  await new Promise(ok => gh.once('listening', ok)); const antes = process.env.GITHUB_API_TESTE; process.env.GITHUB_API_TESTE = `http://127.0.0.1:${gh.address().port}`;
  t.after(() => { gh.close(); if (antes === undefined) delete process.env.GITHUB_API_TESTE; else process.env.GITHUB_API_TESTE = antes; });
  const pede = { contas: ['velha', 'nova'], chave: 'segredo-gh' }, nomes = d => d.repos.map(x => x.nome);
  const d = await (await import('../admin/github.mjs?semPrivados')).ler(pede);
  assert.deepEqual(nomes(d), ['meu-bot-a']); assert.ok(new Date(d.semPrivados.volta) > new Date()); assert.ok(!pedidos.includes('/user/repos'), 'já recusado, não insiste');
  listagem = true; const meio = await (await import('../admin/github.mjs?acabouNoMeio')).ler(pede);
  assert.deepEqual(nomes(meio), ['meu-bot-a']); assert.ok(meio.semPrivados, 'as leituras acabaram depois da listagem');
  await assert.rejects((await import('../admin/github.mjs?exata')).ler({ ...pede, exata: true }), e => Boolean(e.volta), 'npm run vaga não aceita leitura pela metade');
});
test('a leitura sem os privados não toma o lugar da completa, e a lista que veio pela busca é avisada', async t => {
  const b = fs.mkdtempSync(path.join(os.tmpdir(), 'adm-')), arquivo = path.join(b, 'leitura.json'); let modo = 'tudo', pedidos = 0;
  const repo = (name, priv) => ({ name, full_name: `velha/${name}`, owner: { login: 'velha' }, private: priv, default_branch: 'main', html_url: '', pushed_at: '2026-01-01T00:00:00Z', created_at: '2026-01-01T00:00:00Z' }), pub = repo('meu-bot-a', false), pri = repo('meu-bot-b', true);
  const gh = http.createServer((q, r) => { const u = new URL(q.url, 'http://x'), p = u.pathname, ok = o => r.end(JSON.stringify(o)); pedidos++;
    if (modo === 'fora') { r.statusCode = 500; return r.end(); }
    if (p === '/search/repositories') return ok({ incomplete_results: false, items: u.searchParams.get('q').startsWith('user:velha ') ? [pub] : [] });
    if (p === '/velha/meu-bot-a/main/modulos.json') return ok({ modulos: [{ id: 'a', versao: '1.0.0' }] });
    if (modo === 'semLeituras') return semLeituras(r);
    if (p === '/users/velha/repos') return ok([pub]); if (p === '/users/nova/repos') return ok([]); if (p === '/user/repos') return ok([pub, pri]);
    if (p === '/repos/velha/meu-bot-b/contents/modulos.json') return ok({ modulos: [{ id: 'b', versao: '1.0.0' }] }); r.statusCode = 404; r.end(); }).listen(0, '127.0.0.1');
  await new Promise(ok => gh.once('listening', ok)); const antes = process.env.GITHUB_API_TESTE; process.env.GITHUB_API_TESTE = `http://127.0.0.1:${gh.address().port}`;
  t.after(() => { gh.close(); fs.rmSync(b, { recursive: true, force: true }); if (antes === undefined) delete process.env.GITHUB_API_TESTE; else process.env.GITHUB_API_TESTE = antes; });
  const pede = { contas: ['velha', 'nova'], chave: 'segredo-gh', arquivo }, nomes = d => d.repos.map(x => x.nome), noDisco = () => nomes(JSON.parse(fs.readFileSync(arquivo, 'utf8')).dados);
  const { ler } = await import('../admin/github.mjs?parcial'), completa = await ler(pede);
  assert.deepEqual([nomes(completa), completa.pelaBusca, avisoBusca(completa)], [['meu-bot-a', 'meu-bot-b'], false, '']);
  modo = 'semLeituras'; const meia = await ler({ ...pede, fresco: true });
  assert.deepEqual([nomes(meia), Boolean(meia.semPrivados), meia.pelaBusca], [['meu-bot-a'], true, true]); assert.match(avisoBusca(meia), /pode estar atrasada/);
  assert.deepEqual(noDisco(), ['meu-bot-a', 'meu-bot-b'], 'a completa continua guardada');
  const feitos = pedidos; assert.equal((await ler(pede)).em, meia.em); assert.equal(pedidos, feitos, 'a incompleta também vale 10 minutos: não relê a cada minuto');
  modo = 'fora'; const volta = await ler({ ...pede, fresco: true }); assert.deepEqual([nomes(volta), volta.em, avisoBusca({ ...meia, aviso: volta.aviso })], [['meu-bot-a', 'meu-bot-b'], completa.em, '']);
  modo = 'tudo'; const outra = await ler({ ...pede, fresco: true }); assert.equal((await ler(pede)).em, outra.em, 'a completa nova substitui as duas'); assert.deepEqual(noDisco(), ['meu-bot-a', 'meu-bot-b']);
  // Sem completa guardada, a incompleta é melhor que nada.
  fs.rmSync(arquivo); modo = 'semLeituras'; await (await import('../admin/github.mjs?soParcial')).ler(pede); assert.deepEqual(noDisco(), ['meu-bot-a']);
});
