# meu-bot-modulos-admin

Módulo do meu-bot para administrar os outros módulos enquanto eles mudam de `diegofornalha` para `meu-bot-modulos`.

A página lista cada módulo com conta, versão e visibilidade, conta quantos já estão no destino e aponta o que precisa de atenção: porta usada por dois módulos, o mesmo módulo em dois repositórios e manifesto com erro.

**Tem vaga hoje ou entra na fila.** O GitHub barra a conta que cria repositórios demais em pouco tempo, sem informar o limite. A página conta os criados hoje no destino e dá um dia a cada módulo que falta: hoje, se há vaga, ou o próximo dia livre. São 5 vagas por dia, na opção **Vagas por dia**; o que não migra fica em **Não migram**. Módulo privado não entra na fila, porque o destino é público.

Antes de criar um repositório no destino, confira: `npm run vaga -- meu-bot-exemplo` (sai com 0 se tem vaga, 3 se entra na fila).

**Só lê o GitHub.** Mover, publicar ou apagar repositório continua no GitHub.

- No app não há chave: aparecem só os repositórios públicos. (O app não deixa ligar um módulo com chave por preencher, nem opcional.)
- Fora do app, `npm run vaga` usa `GITHUB_TOKEN` ou o login do `gh`, só para ler.
- As contas ficam na opção **Contas do GitHub**; a última é o destino.
- Testes: `npm test` (com um GitHub falso local).
