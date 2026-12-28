import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import http from 'node:http'; import os from 'node:os'; import path from 'node:path'; import { spawn } from 'node:child_process'; import { fileURLToPath } from 'node:url';
import { avisos } from '../admin/github.mjs'; import { montarFila, rotuloDia } from '../admin/ui/fila.js';
const R = fileURLToPath(new URL('..', import.meta.url)), l = f => fs.readFileSync(path.join(R, f), 'utf8'), P = 18893;
const mod = (id, porta, versao = '1.0.0') => ({ id, versao, porta });

test('id, porta e versão batem entre os arquivos', () => {
  const m = JSON.parse(l('modulos.json')).modulos[0];
  assert.equal(m.credenciais, undefined, 'o app não liga módulo com chave por preencher');
  assert.match(l('admin/config.sh'), new RegExp(`^ID=${m.id}$`, 'm')); assert.ok(l('admin/config.sh').includes(`:-${m.pagina.porta}}`)); assert.ok(l('admin/server.mjs').includes(`|| ${m.pagina.porta})`)); assert.equal(JSON.parse(l('package.json')).version, m.versao);
});
test('avisos: porta repetida, módulo em dois repositórios e manifesto com erro; o modelo não conta', () => {
  const a = avisos([{ nome: 'a', modulos: [mod('x', 1)] }, { nome: 'b', modulos: [mod('x', 1, '2.0.0')] }, { nome: 'c', modulos: [mod('y', 1)] }, { nome: 'd', erro: true, modulos: [] }, { nome: 'm', modelo: true, modulos: [mod('y', 1)] }]);
  assert.equal(a.length, 3); assert.match(a[0], /Porta 1 usada por x e y/); assert.match(a[1], /x está em 2 repositórios: a \(1\.0\.0\), b \(2\.0\.0\)/); assert.match(a[2], /^d:/);
  assert.deepEqual(avisos([{ nome: 'a', modulos: [mod('x', 1)] }, { nome: 'c', modulos: [mod('z', null)] }]), []);
});
test('fila: vaga hoje, próximos dias, o que fica e o que já foi copiado', () => {
  const agora = new Date(2026, 11, 31, 23, 30), em = (d, h) => new Date(2026, 11, d, h).toISOString(), r = (conta, nome, id, modelo) => ({ conta, nome, modelo, url: '', modulos: [mod(id || nome, 1)] });
  const repos = ['a', 'b', 'c', 'd'].map(n => r('velha', n)).concat({ ...r('velha', 'secreto'), privado: true }, r('velha', 'fica'), r('velha', 'mod', 'mod', true), r('velha', 'antigo', 'z'), r('Nova', 'renomeado', 'z'));
  const f = (criados, vagasDia = 2) => montarFila({ repos, destino: 'nova', criados, vagasDia, ficam: ['Fica'] }, agora);
  assert.deepEqual(f([em(30, 23), em(31, 0)]).fila.map(x => [x.nome, x.dias]), [['a', 0], ['b', 1], ['c', 1], ['d', 2]], 'ontem não gasta a vaga de hoje');
  const cheio = f([em(31, 1), em(31, 2), em(31, 3)]); assert.equal(cheio.livres, 0); assert.deepEqual(cheio.fila.map(x => x.dias), [1, 1, 2, 2]); assert.deepEqual(cheio.copiados.map(x => x.nome), ['antigo']);
  assert.equal(cheio.fila[0].quando.getFullYear(), 2027); assert.deepEqual(f([]).fila.slice(0, 3).map(rotuloDia), ['Tem vaga hoje', 'Tem vaga hoje', 'Amanhã']); assert.match(rotuloDia(cheio.fila[2]), /02\/01/);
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
  assert.deepEqual(nomes(d), ['meu-bot-a', 'meu-bot-b']); assert.equal(d.destino, 'nova'); assert.equal(d.vagasDia, 5); assert.deepEqual(d.criados, []); assert.equal(d.avisos.length, 1); assert.deepEqual([...metodos], ['GET'], 'só lê');
  assert.ok(!JSON.stringify(d).includes('segredo-gh') && !fs.readFileSync(path.join(dir, 'servico.log'), 'utf8').includes('segredo-gh'));
});
