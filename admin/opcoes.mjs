// As opções do módulo, lidas a cada pedido: mudar no app vale na hora.
import fs from 'node:fs';
const ler = () => { try { return JSON.parse(fs.readFileSync(process.env.MODULO_OPCOES || '', 'utf8')) || {}; } catch { return {}; } };
const lista = (v, padrao, re) => String(v ?? '').trim() ? String(v).split(/[;,\s]+/).filter(x => re.test(x)) : padrao;
export const contas = () => lista(ler().CONTAS, ['diegofornalha', 'meu-bot-modulos'], /^[A-Za-z0-9-]{1,39}$/);
export const ficam = () => lista(ler().FICAM, ['meu-bot-video', 'meu-bot-compartilhado'], /^[A-Za-z0-9._-]{1,100}$/);
export const privados = () => { const n = Number(ler().PRIVADOS); return Number.isInteger(n) && n >= 0 && n <= 5000 ? n : 0; };
export const vagasDia = () => { const n = Number(ler().VAGAS_DIA); return Number.isInteger(n) && n >= 1 && n <= 50 ? n : 5; };
