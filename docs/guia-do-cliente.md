# WC Diárias — Guia de Entrega e Uso (Cliente)

> Versão apresentável para impressão: [`docs/guia-do-cliente.html`](./guia-do-cliente.html)
> (abrir no navegador → `Ctrl+P` → Salvar como PDF).

## 1. Primeiro acesso

1. Abra o endereço do sistema no navegador.
2. Entre com o usuário `admin` e a senha do administrador — definida no arquivo `.env`
   do servidor (variável `SEED_ADMIN_PASS`). **Não existe senha padrão publicada.**
3. **No mesmo dia**, troque a senha: menu lateral → **Trocar minha senha**
   (senha atual → nova com mínimo 6 caracteres → confirmação).

> ⚠️ **Quem tiver a senha do administrador controla todo o sistema — guarde-a em segredo
> e troque-a logo após o primeiro acesso.**

**Tela "Bem-vindo" (usuário lembrado):** após o primeiro login, ao sair aparece
"Olá, [nome]". Ela lembra **quem** você é, **nunca a senha** — para entrar, a senha é
sempre solicitada. **Trocar de usuário** volta à tela de login completa.

## 2. Criar os usuários da equipe

Cada pessoa deve ter o **próprio usuário** — toda ação fica registrada na **Auditoria**
com o nome de quem fez. Criar em **Usuários & Permissões**:

| Perfil | O que geralmente faz |
|---|---|
| **Administrador** | Tudo: usuários, permissões, configurações, backup e auditoria. |
| **Gerente** | Operação do dia a dia: portaria, diárias, correções, planejamento, relatórios. |
| **Financeiro** | Fechamento e pagamentos, relatórios e conferência de diárias. |
| **Porteiro** | Portaria: registrar entrada e saída (iniciar/finalizar diária). |

As permissões podem ser ajustadas módulo por módulo em **Usuários & Permissões**.

## 3. Backup dos dados — rotina semanal obrigatória

> ⚠️ Os dados ficam salvos **no navegador do computador onde o sistema é usado**. Se o
> histórico do navegador for limpo ou o PC deixar de funcionar, **os dados se perdem** —
> a única proteção é o backup.

**Exportar (semanal):** **Configurações → Backup dos dados → Exportar backup (JSON)**
→ guarda o arquivo **fora do computador** (pendrive e/ou nuvem).
*Sugestão: toda sexta-feira, no fechamento da semana.*

**Restaurar:** **Configurações → Backup dos dados → Restaurar backup** → escolher o
JSON mais recente → o sistema recarrega com os dados. Serve também para **mudar de
computador** (exportar na antiga, restaurar na nova).

## 4. Instalar como aplicativo na portaria (PWA)

1. Abra o endereço no **Google Chrome** ou **Microsoft Edge**.
2. Clique no ícone de instalação **⊕ / ⤓** na barra de endereço
   (ou menu ⋮ → **Instalar WC Diárias** / **Criar atalho**).
3. Confirme — o sistema passa a abrir como programa próprio, com ícone na área de trabalho.

- **Funciona offline** após a primeira abertura (útil na portaria com internet instável).
- Internet só é necessária na primeira instalação e para receber atualizações.
- Os dados continuam sendo deste computador — **o backup do item 3 continua obrigatório**.

## 5. O dia a dia por perfil

*(disponível também dentro do sistema: **Configurações → Ajuda — como usar o sistema**)*

**🚪 Portaria**
1. Em **Portaria**, registre a entrada: pessoa nova cadastra na hora (nome, CPF, PIX)
   ou use **Pessoa cadastrada**.
2. Clique em **INICIAR DIÁRIA** — a saída fica pendente até a pessoa sair.
3. Na saída, clique em **FINALIZAR DIÁRIA** — a hora extra é calculada automaticamente.

**💰 Confirmação e pagamento**
1. Em **Diárias**, confira os valores e confirme a diária (quem tem permissão de aprovar).
2. Erros de ponto/cálculo vão para **Correções** — sempre registrados na auditoria.
3. Em **Fechamento**, prepare o pagamento por trabalhador e confirme em **Pagamentos**.

**🛠️ Administrador**
1. Crie usuários em **Usuários & Permissões** — cada perfil vê só o que pode.
2. Ajuste valores e horários em **Configurações** (jornada, hora extra, feriados).
3. **Exporte o backup regularmente** e guarde o arquivo fora do computador.
4. Toda ação fica registrada na **Auditoria**.

## 6. Segurança da sessão

- **Logout automático** após **30 minutos sem uso** — em PC compartilhado, ninguém usa a
  sessão esquecida do colega.
- **Senha sempre obrigatória** para entrar, mesmo com usuário lembrado.
- **Senhas protegidas**: gravadas com PBKDF2 (100 mil iterações + salt individual) —
  não é possível ler a senha de ninguém, nem pelo administrador.
- **Esqueceu a senha?** Somente o administrador redefine em **Usuários & Permissões**.

## 7. Problemas comuns

| Situação | O que fazer |
|---|---|
| Esqueci minha senha | Administrador redefine em **Usuários & Permissões**. |
| Limpei o histórico e os dados sumiram | **Configurações → Restaurar backup** com o JSON mais recente. |
| Outro PC não vê os mesmos dados | Funcionamento previsto (dados locais). Migrar com backup: exportar na antiga, restaurar na nova. |
| Tela desatualizada | `Ctrl+F5`. App instalado: fechar e reabrir (atualiza sozinho com internet). |
| Sessão fechou sozinha | Logout automático de 30 min. Entrar novamente. |
| Erro ao restaurar backup | Usar o arquivo `wc-diarias-backup-…json` exportado pelo próprio sistema. |

## ✓ Checklist de entrega

- [ ] Senha do `admin` trocada no primeiro acesso.
- [ ] Usuários criados para toda a equipe, um por pessoa, com o perfil certo.
- [ ] Primeiro backup exportado e guardado fora do computador.
- [ ] Aplicativo instalado no computador da portaria.
- [ ] Dia, horário e responsável da rotina de backup semanal combinados.
- [ ] Guia impresso ou salvo em local acessível.
