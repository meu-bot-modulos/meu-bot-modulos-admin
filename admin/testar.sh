#!/bin/sh
# Teste do módulo (contrato do meu-bot): linhas "ferramenta<TAB>nome<TAB>descrição" e, no fim, "teste=ok" ou "teste=erro <motivo>".
AQUI=$(cd "$(dirname "$0")" && pwd)
export PATH="$HOME/.local/bin:/opt/homebrew/bin:/usr/local/bin:$PATH"
MODULO_DIR=${MODULO_DIR:-$HOME/.local/share/meu-bot/modulos/modulos-admin}
. "$AQUI/config.sh"
printf 'ferramenta\tmodulos-admin\tPágina de administração dos módulos em 127.0.0.1:%s\n' "$PORTA"
command -v node >/dev/null 2>&1 || { echo "teste=erro falta o Node (20 ou mais novo)"; exit 0; }
TOKEN=""
for f in "${MODULO_PAGINA_TOKEN:-}" "$MODULO_DIR/pagina.token"; do [ -n "$f" ] && [ -f "$f" ] && { TOKEN=$(cat "$f"); break; }; done
[ -n "$TOKEN" ] || { echo "teste=erro o módulo não está ligado nesta máquina (sem o token da página)"; exit 0; }
node -e '
fetch(`http://127.0.0.1:${process.argv[1]}/api/estado`, { headers: { authorization: `Bearer ${process.argv[2]}` }, signal: AbortSignal.timeout(10000) })
  .then(r => console.log(r.ok ? "teste=ok" : `teste=erro a página respondeu ${r.status}`))
  .catch(() => console.log("teste=erro a página não respondeu (desligue e ligue o módulo)"));' "$PORTA" "$TOKEN"
