# Issue tracker: GitHub

Issues e specs ficam no GitHub Issues de gabrielbirelo2-tech/WCDIARIAS.
Use a CLI `gh` dentro deste clone; fora dele, informe
`--repo gabrielbirelo2-tech/WCDIARIAS`.

## Operações

- Criar: `gh issue create --title "..." --body-file <arquivo>`.
- Ler: `gh issue view <n> --comments`; consulte também os labels.
- Listar: `gh issue list --state open --json number,title,body,labels`,
  com filtros `--label` e `--state` conforme necessário.
- Comentar: `gh issue comment <n> --body-file <arquivo>`.
- Aplicar/remover labels: `gh issue edit <n> --add-label "..."`
  ou `--remove-label "..."`.
- Fechar: `gh issue close <n> --comment "..."`.

Use arquivos temporários com o texto exato para corpos multilinha.
“Publicar no issue tracker” significa criar uma issue.
“Buscar o ticket relevante” significa ler a issue e seus comentários.

## Pull requests as a triage surface

**PRs as a request surface: no.**
