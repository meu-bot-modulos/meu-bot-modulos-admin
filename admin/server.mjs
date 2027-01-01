// A página do módulo (contrato do modulos.json do meu-bot), só em 127.0.0.1 e só para ler.
//   pelo meu-bot: o instalar.sh sobe com MODULO_PAGINA_TOKEN, MODULO_ENV, MODULO_OPCOES e PORTA
//   sozinho:      node admin/server.mjs
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto'; import { fileURLToPath } from 'node:url';
import { ler } from './github.mjs'; import { contas, vagasDia, ficam, privados } from './opcoes.mjs';

const UI = path.join(path.dirname(fileURLToPath(import.meta.url)), 'ui');
const PORTA = Number(process.env.PORTA || 8896), TOKEN_ARQ = process.env.MODULO_PAGINA_TOKEN || '';
// A última leitura do GitHub, guardada na pasta do módulo (fora de app/, então religar ou atualizar não a apaga).
const LEITURA = process.env.MODULO_DIR ? path.join(process.env.MODULO_DIR, 'leitura.json') : '';
const TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8' };
const CSP = "default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'none'";

const chave = () => { try { return /^GITHUB_TOKEN=(.*)$/m.exec(fs.readFileSync(process.env.MODULO_ENV || '', 'utf8'))?.[1].trim().replace(/^(['"])(.*)\1$/, '$2') || ''; } catch { return ''; } };

const json = (res, status, o) => { res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' }); res.end(JSON.stringify(o)); };
const tokenAtual = () => { try { return fs.readFileSync(TOKEN_ARQ, 'utf8').trim() || null; } catch { return null; } };
const igual = (a, b) => typeof a === 'string' && typeof b === 'string' && Buffer.byteLength(a) === Buffer.byteLength(b) && crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));
const cookieDe = req => String(req.headers.cookie || '').split(';').map(p => p.trim()).find(p => p.startsWith('modulo='))?.slice(7);

const servidor = http.createServer(async (req, res) => {
  try {
    const u = new URL(req.url, 'http://127.0.0.1'), rota = u.pathname;
    if (!/^(127\.0\.0\.1|localhost)(:\d+)?$/.test(req.headers.host || '')) return json(res, 403, { erro: 'só em 127.0.0.1' });
    if (TOKEN_ARQ) {
      const t = tokenAtual(), naUrl = u.searchParams.get('token');
      if (t === null) return json(res, 403, { erro: 'sem token' });
      if (igual(naUrl, t)) { // tira o token do endereço e segue pelo cookie
        u.searchParams.delete('token');
        res.writeHead(303, { location: u.pathname.replace(/^\/+/, '/') + u.search, 'set-cookie': `modulo=${t}; HttpOnly; SameSite=Strict; Path=/`, 'cache-control': 'no-store' });
        return res.end();
      }
      const auth = String(req.headers.authorization || '');
      if (!igual(cookieDe(req), t) && !igual(auth.replace(/^Bearer /, ''), t)) return json(res, 403, { erro: 'sem token' });
    }
    if (req.method !== 'GET') return json(res, 405, { erro: 'método' });
    if (rota === '/api/estado') return json(res, 200, { ok: true });
    if (rota === '/api/modulos') return json(res, 200, { ...await ler({ contas: contas(), chave: chave(), fresco: u.searchParams.get('fresco') === '1', arquivo: LEITURA }), vagasDia: vagasDia(), ficam: ficam(), privados: privados() });
    const nome = rota === '/' ? 'index.html' : rota.slice(1), arq = path.join(UI, nome);
    if (!/^[a-z0-9-]+\.(html|js|css)$/.test(nome) || !fs.existsSync(arq)) return json(res, 404, { erro: 'não existe' });
    res.writeHead(200, { 'content-type': TIPOS[path.extname(nome)], 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', 'content-security-policy': CSP, 'referrer-policy': 'no-referrer' });
    fs.createReadStream(arq).pipe(res);
  } catch (e) { console.log('ERRO', e.message); json(res, 500, { erro: e.message, volta: e.volta ? new Date(e.volta).toISOString() : undefined }); }
});
for (const s of ['SIGTERM', 'SIGINT']) process.on(s, () => process.exit(0));
servidor.listen(PORTA, '127.0.0.1', () => console.log(`Administração dos módulos em http://127.0.0.1:${PORTA}`));
