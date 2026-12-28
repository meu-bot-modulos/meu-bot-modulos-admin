# meu-bot-modulos-admin

Módulo **privado** do meu-bot para administrar os outros módulos enquanto eles mudam de `diegofornalha` para `meu-bot-modulos`.

A página lista cada módulo com conta, versão e visibilidade, conta quantos já estão no destino e aponta o que precisa de atenção: porta usada por dois módulos, o mesmo módulo em dois repositórios e manifesto com erro.

**Só lê o GitHub.** Mover, publicar ou apagar repositório continua no GitHub.

- Sem chave, aparecem só os repositórios públicos. Com `GITHUB_TOKEN` (fine-grained, Contents e Metadata em leitura), também os privados que ela alcança.
- As contas ficam na opção **Contas do GitHub**; a última é o destino.
- Testes: `npm test` (com um GitHub falso local).
