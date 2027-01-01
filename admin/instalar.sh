#!/bin/sh
# Liga o módulo: copia esta pasta para a pasta do módulo na
# máquina e sobe a página só em 127.0.0.1:<PORTA>. Quem roda é o meu-bot (página Módulos), neste computador ou por SSH
# numa cópia desta pasta: nada aqui olha para fora dela. Recebe MODULO_DIR, MODULO_PAGINA_TOKEN (arquivo com o token da
# página), MODULO_OPCOES, MODULO_PRODUTO e MODULO_VERSAO; PORTA_DE_TESTE troca a porta. O módulo só lê o GitHub e guarda
# uma coisa só: a última leitura (leitura.json na pasta do módulo), para não reler a cada vez que liga.
set -eu
AQUI=$(cd "$(dirname "$0")" && pwd)
export PATH="$HOME/.local/bin:/opt/homebrew/bin:/usr/local/bin:$PATH"
: "${MODULO_DIR:?rode pelo meu-bot (página Módulos): falta MODULO_DIR}"
: "${MODULO_PAGINA_TOKEN:?rode pelo meu-bot (página Módulos): falta MODULO_PAGINA_TOKEN}"
. "$AQUI/config.sh"
command -v node >/dev/null 2>&1 || { echo "falta o Node 20 ou mais novo nesta máquina (comando node)"; exit 2; }
[ "$(node -p 'Number(process.versions.node.split(".")[0]) >= 20')" = "true" ] || { echo "o Node desta máquina é antigo: a página precisa do 20 ou mais novo"; exit 2; }
mkdir -p "$MODULO_DIR"
chmod go-rwx "$MODULO_DIR"

# Cópia inteira ou nenhuma: monta ao lado e troca.
rm -rf "$MODULO_DIR/app.novo"; mkdir "$MODULO_DIR/app.novo"
(cd "$AQUI" && tar cf - --exclude './node_modules' .) | (cd "$MODULO_DIR/app.novo" && tar xf -)
parar
rm -rf "$MODULO_DIR/app"; mv "$MODULO_DIR/app.novo" "$MODULO_DIR/app"

# Vigia: um laço em volta do node que sobe a página de novo se ela sair; ao receber o sinal de parada leva a página junto.
export PORTA MODULO_PAGINA_TOKEN MODULO_ENV="${MODULO_ENV:-$HOME/.config/meu-bot/modulos/modulos-admin.env}" MODULO_PRODUTO="$PRODUTO" MODULO_VERSAO="${MODULO_VERSAO:-}" MODULO_OPCOES="${MODULO_OPCOES:-$MODULO_DIR/opcoes.json}"
nohup sh -c 'echo $$ >"$1"; trap "kill \$F 2>/dev/null; exit 0" TERM INT; while :; do node "$2" & F=$!; wait $F; echo "[vigia] a página saiu; volta em 3 s"; sleep 3; done' vigia "$MODULO_DIR/servico.pid" "$MODULO_DIR/app/server.mjs" >"$MODULO_DIR/servico.log" 2>&1 &

i=0; while [ $i -lt 40 ]; do porta_aberta && { echo "$ID=no-ar porta=$PORTA"; exit 0; }; sleep 0.25; i=$((i+1)); done
echo "a página não subiu em 127.0.0.1:$PORTA: $(tail -n 3 "$MODULO_DIR/servico.log" | tr '\n' ' ')"; exit 3
