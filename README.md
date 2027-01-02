# meu-bot-modulos-admin

[![MBP 1](https://img.shields.io/badge/MBP-1-2f6feb)](https://github.com/meu-bot-modulos/meu-bot-protocol)

Módulo do meu-bot para administrar os outros módulos enquanto eles mudam de `diegofornalha` para `meu-bot-modulos`.

A página conta quantos módulos já estão no destino, mostra os próximos a migrar e os que já estão nas duas contas.

**Tem vaga agora ou entra na fila.** O GitHub barra a conta que cria repositórios demais em pouco tempo, sem informar o limite. A página conta os criados no destino nas últimas 24 horas e dá uma hora a cada módulo que falta: agora, se há vaga, ou a hora em que a próxima abre. À meia-noite nada zera: a vaga volta quando a criação faz 24 horas. São 5 vagas a cada 24 horas, na opção **Vagas por dia**; o que os apps ainda usam fica em **Por último**, fora da fila. Módulo privado não entra na fila, porque o destino é público.

**Previsão.** Mostra em que dia termina a migração de tudo que está na conta de origem, menos o `meu-bot`, em vários ritmos, com e sem os forks. Os privados entram pelo número da opção **Repositórios privados**.

Antes de criar um repositório no destino, confira: `npm run vaga -- meu-bot-exemplo` (sai com 0 se tem vaga agora, 3 se entra na fila).

**Só lê o GitHub.** Mover, publicar ou apagar repositório continua no GitHub.

- No app não há chave: contam só os repositórios públicos. (O app não deixa ligar um módulo com chave por preencher, nem opcional.)
- Sem chave o GitHub deixa 60 leituras por hora para a rede inteira, e qualquer outra coisa que o leia daqui gasta as mesmas. Por isso a página lê pouco e aguenta ficar sem: a leitura vale 10 minutos e fica guardada em `leitura.json`, na pasta do módulo (religar não relê); quando as 60 acabam, a lista das contas vem pela busca do GitHub, que tem outro limite (10 por minuto) e pode demorar um instante a mostrar um repositório recém-criado (a página avisa); e se o GitHub não responder, a página mostra a última leitura, diz de quando ela é e a que horas ele volta, sem afirmar se há vaga.
- Fora do app, `npm run vaga` usa `GITHUB_TOKEN` ou o login do `gh`, só para ler. Ele não usa a busca nem a leitura guardada: se as leituras acabaram, sai com 1 e diz a que horas o GitHub volta.
- As contas ficam na opção **Contas do GitHub**; a última é o destino.
- Com chave, se as leituras acabam antes dos privados, a página segue sem eles e avisa; essa leitura incompleta não toma o lugar da completa em `leitura.json`.
- Testes: `npm test` (com um GitHub falso local). Rodam também no GitHub, a cada PR e na `main`.
