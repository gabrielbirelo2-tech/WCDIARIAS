# PROMPT DEFINITIVO — APRESENTAÇÃO "TUTORIAL COMPLETO — WC DIÁRIAS V9.17"

> **Como usar:** copie TODO o conteúdo a partir de "PROMPT:" abaixo e cole no Gamma, ChatGPT, Canva Magic Design, Copilot ou Beautiful.ai. Este prompt descreve o sistema REAL campo por campo — a IA não precisa adivinhar nem pesquisar nada. Resultado esperado: apresentação de 75–90 slides.

---

# PROMPT:

Você é um designer instrutor corporativo. Crie uma **apresentação completa em slides (16:9, 15–20 slides)** que funcione como **MANUAL VISUAL DEFINITIVO + TREINAMENTO PASSO A PASSO** do sistema descrito abaixo. O aluno nunca viu o sistema e, ao terminar os slides, deve saber operar 100% dele: cada tela, cada botão, cada campo, cada mensagem de erro, cada regra.

## PARTE 1 — MISSÃO E REGRAS ABSOLUTAS

1. **Fonte única de verdade = este prompt.** Ele descreve o sistema real. NÃO invente funções, campos, botões ou telas que não estão descritos aqui.
2. **NÃO simplifique.** Este prompt é propositalmente exaustivo. Cada módulo tem: objetivo, quem usa, campos, botões, estados, mensagens de erro literais e regras. Tudo vira slide.
3. Mensagens entre aspas são **literais do sistema** — reproduza-as exatamente (são provas de treinamento).
4. O que este prompt NÃO descreve, não existe. Se por acaso algum tema ficou de fora, escreva no slide: "Função não disponível nesta versão".
5. Nenhum dado real de pessoas. Use exemplos fictícios: **João da Silva, CPF 000.000.000-00, PIX joao@gmail.com**.
6. Toda operação importante segue o **MODELO PEDAGÓGICO**: PASSO 1 (o que fazer) → PASSO 2 (onde clicar) → PASSO 3 (o que preencher) → PASSO 4 (o que conferir) → PASSO 5 (resultado esperado, incluindo a mensagem que aparece).
7. Divida: nunca coloque duas telas diferentes no mesmo slide. Se ficar grande, quebre em mais slides (por isso a faixa vai até 90).

## PARTE 2 — IDENTIDADE VISUAL (todos os slides)

- **Cores:** verde primário #169b43 · vermelho de alerta #d12d35 · fundo escuro grafite #08241a · branco · cinza neutro.
- Tipografia moderna sem serifa (estilo Plus Jakarta Sans); títulos enormes e em negrito; corpo mínimo 18pt; **pouco texto por slide**.
- Cards arredondados com borda suave; ícones de linha (estilo Lucide); fluxogramas com setas; números grandes para contagens; badges coloridos para status (verde = confirmado/pago, âmbar = pendente, vermelho = erro/correção).
- Tom: treinamento corporativo de empresa de tecnologia. Nada de cliparts infantis.
- Toda captura de tela mencionada deve ser representada por **MOCKUP ESQUEMÁTICO** claramente rotulado como "ilustração" (com: barra lateral, título da tela, campos desenhados e o botão destacado com uma seta/círculo).

## PARTE 3 — FICHA TÉCNICA DO SISTEMA (use como base de todo o conteúdo)

**Nome:** WC DIÁRIAS · **Empresa:** W&C Alimentos · **Versão:** V9.17 · **Tipo:** sistema web (roda no navegador de computador e celular; no celular instala como app pela opção "Adicionar à tela de início", funcionando OFFLINE).
**Função:** gestão de diárias de trabalhadores operacionais — registro na portaria, entrada/saída, cálculo automático de hora extra, confirmação de valores, fechamento e pagamentos (PIX/dinheiro), com perfis de acesso, auditoria e backup.
**Onde ficam os dados:** salvos no **navegador do próprio dispositivo** (não há servidor central nem sincronização entre PCs). Por isso existe o BACKUP obrigatório (exportar arquivo JSON).
**Acesso:** https://wcdiarias1.netlify.app — e também instalado como app na tela inicial.

### SEGURANÇA (seção obrigatória de slides)
- Senhas armazenadas com **PBKDF2 (150 mil iterações + salt)** — nunca em texto puro.
- **Sessão expira em 30 minutos de inatividade** (logout automático com aviso).
- **Bloqueio de força bruta:** 5 tentativas de senha erradas → "Muitas tentativas de acesso. Aguarde X minuto(s) e tente novamente." (15 minutos de espera).
- **Integridade dos dados:** o sistema assina os dados salvos; se alguém adulterar manualmente o armazenamento do navegador, detecta e mostra "Alteração externa de dados detectada (integridade comprometida)…" e recarrega do estado seguro.
- **AUTENTICAÇÃO ≠ AUTORIZAÇÃO:** estar logado não dá acesso a tudo — cada tela e cada ação exige permissão específica do perfil, validada também por dentro do sistema (não é só esconder botão).
- **Trocar minha senha:** no menu; exige senha atual; nova senha com mínimo 6 caracteres e diferente da atual.

### FLUXO COMPLETO DA OPERAÇÃO (slide-mestre)
TRABALHADOR CHEGA → **PORTARIA** (localiza ou cadastra: nome + CPF + PIX) → **INICIAR DIÁRIA** (turno, área, valores) → TRABALHO → **FINALIZAR DIÁRIA** (saída registrada + hora extra calculada) → DIÁRIA FICA "PENDENTE" → **CONFIRMAÇÃO** (gerente/financeiro confere e grava os valores) → **FECHAMENTO** (seleciona confirmadas com PIX e prepara pagamentos agrupados por CPF) → **PAGAMENTO** (Pix, Dinheiro ou Outro; WhatsApp com os dados) → **CONFIRMAÇÃO DO PAGAMENTO** → **AUDITORIA** registra tudo automaticamente.

### PERFIS DE ACESSO E SUAS PERMISSÕES (slides individuais)
Permissões granulares por módulo × ação: **Visualizar, Cadastrar, Editar, Excluir, Aprovar, Exportar**.
- **ADMINISTRADOR — acesso total.** Tudo o que os outros fazem + Usuários & Permissões + Configurações + Auditoria + Painel TV + Backup. Números de referência: **83 permissões** (todas as caixinhas da matriz marcadas).
- **GERENTE — 34 acessos padrão.** Operação completa: Central (ver/criar/editar), Portaria (ver/cadastrar/editar), Quem está hoje, Escala (ver/criar/editar/aprovar), Calendário (ver/criar/editar), Trabalhadores (ver/cadastrar/editar), Diárias (ver/criar/editar/**confirmar**), Horas Extras (ver/criar/editar/aprovar), Correções (ver/criar/editar/aprovar), Fechamento (**só visualizar**), Relatórios (ver + exportar CSV), Auditoria (visualizar). **Não tem:** Usuários, Configurações, Pagamentos, Painel TV, Excluir (nenhum módulo), Exportar em geral.
- **FINANCEIRO — 19 acessos padrão.** Conferência e dinheiro: Diárias (ver/editar/**confirmar**), Horas Extras (ver/editar/aprovar), Correções (ver/editar/aprovar), Fechamento (ver/**criar**/**aprovar**), Pagamentos (ver/criar/**confirmar**/**excluir pagamento**), Relatórios (ver + exportar CSV). **Não tem:** Central, Portaria, Quem está hoje, Escala, Calendário, Trabalhadores, Usuários, Configurações, Auditoria, Painel TV.
- **PORTEIRO — 5 acessos padrão.** Recepção: Dashboard, Portaria (cadastrar pessoa + iniciar/finalizar diária), Quem está hoje. **Não vê:** qualquer área financeira ou administrativa.
- Regra do menu: **cada perfil só vê no menu lateral o que pode usar.**
- **Painel TV:** nenhum cargo padrão tem a permissão — **por padrão, apenas o Administrador** acessa (o admin pode liberar a caixinha "Painel TV → Visualizar" para outro usuário na matriz).
- **Comparativo rápido para slide-tabela:** Portaria → admin+gerente+porteiro · Trabalhadores → admin+gerente · Confirmar diária → admin+gerente+financeiro · Fechamento (criar) → admin+financeiro · Pagamentos → admin+financeiro · Auditoria → admin+gerente · Usuários/Configurações → só admin · Painel TV → só admin (por padrão).
- Mensagem real ao forçar URL sem permissão: "**Acesso Restrito** — Seu perfil atual (PORTEIRO) não possui autorização para acessar esta área. Caso acredite que isso seja um erro, procure um administrador para solicitar as permissões necessárias."
- Proteções de administrador: ninguém desativa a própria conta; o sistema nunca fica sem 1 administrador ativo ("Mantenha pelo menos um administrador ativo."; "Não é possível desativar o único administrador ativo.").

### GLOSSÁRIO (slide próprio)
**Diária** = um dia de trabalho de um trabalhador, com valor. · **Diária secundária/correção** = valores reais conferidos na confirmação. · **Hora extra (HE)** = minutos além do turno, calculados automaticamente. · **Turno** = diurno, noturno ou integral. · **Pendente** = aguardando confirmação. · **Confirmada** = valores validados. · **Em correção** = valor contestado, aguardando ajuste. · **Fechamento** = preparação dos pagamentos. · **PIX** = chave de pagamento do trabalhador (obrigatória no cadastro). · **Auditoria** = registro automático de todas as ações. · **PWA** = o site instalado como app no celular.

## PARTE 4 — DOCUMENTAÇÃO EXAUSTIVA MÓDULO POR MÓDULO
(cada bloco vira 2–5 slides; inclua campo, botão, estado e erro descritos)

### MÓDULO 1 — LOGIN (3 slides)
**Campos:** "Usuário / Identificação" (placeholder: "admin ou seu Gmail cadastrado") · "Senha de acesso".
**Fluxo:** abrir o site → digitar usuário → digitar senha → botão **"Entrar no Sistema"** → toast "Bem-vindo(a), [nome]!" → dashboard do perfil.
**"Continuar como [nome]":** a tela lembra o último usuário logado; ao clicar, pede **somente a senha** — sempre obrigatória. Botão **"Trocar de usuário"** volta ao formulário completo.
**Botão "Preencher usuário Administrador":** preenche APENAS o usuário "admin"; a senha nunca é automática.
**Credencial inicial (USO INTERNO — trocar no 1º acesso):** usuário **admin**; senha definida apenas no `.env` do servidor (`SEED_ADMIN_PASS`) — nunca publicada em documento.
**Erros literais:** "Preencha o usuário e a senha para continuar." · "Usuário não encontrado no sistema WC Diárias." · "Senha incorreta. Verifique suas credenciais e tente novamente." · "Este usuário está desativado. Procure um administrador." · "Muitas tentativas de acesso. Aguarde X minuto(s) e tente novamente."
**Esqueceu a senha:** não há recuperação automática — outro administrador redefine em Usuários & Permissões (Editar permissões → campo senha), ou o próprio usuário troca após logar.
**Sair:** botão "Sair" na lateral; em PC compartilhado, SEMPRE sair (sessão também cai sozinha após 30 min sem uso).

### MÓDULO 2 — TROCAR MINHA SENHA (1 slide)
Menu → **"Trocar minha senha"** → PASSO 1 digitar a senha atual · PASSO 2 nova senha (mín. 6) · PASSO 3 confirmar · PASSO 4 salvar → "Senha alterada com sucesso." · Erros: "A senha atual está incorreta." · "A nova senha deve ter pelo menos 6 caracteres." · "A nova senha deve ser diferente da atual."

### MÓDULO 3 — DASHBOARD (2 slides)
Painel inicial **diferente por perfil**. Título "PAINEL ADMINISTRATIVO" (admin), saudação "Olá, [nome]! 👋" e cartões de indicadores: trabalhados hoje, dentro agora, finalizadas, pendências, valores, pagamentos pendentes. Cartões clicáveis levam ao módulo correspondente. Explicar cada cartão: o que significa + o que acontece ao clicar.

### MÓDULO 4 — CENTRAL DE TRABALHO (2 slides)
Título "Central de trabalho" — "Tudo que precisa de atenção em um só lugar." Botão verde **"Registrar diária"** (leva à Portaria). 3 cartões: **"Dentro agora"** (contador + "N com hora extra"), **"A pagar"** (R$ das diárias pendentes + quantidade), **"Previstos ausentes"** (escala do dia ainda não chegou). Bloco **"O que precisa ser feito"**: linha clicável "[N] diária(s) aguardando validação — Total pendente R$ X" → Diárias · linha "[N] previsto(s) ainda não chegaram — Confira a escala de hoje." → Escala · se nada pendente: "Tudo em ordem no momento. ✓". Painel **"Hoje por área"** (dentro/diárias/valor por área) e **"Atalhos favoritos"**.

### MÓDULO 5 — PORTARIA (5 slides — CORAÇÃO OPERACIONAL, usada pelo porteiro)
Título "Portaria" — "Pesquise a pessoa e o sistema mostra automaticamente a próxima ação: iniciar ou finalizar diária." Badge "● Operação ativa". Painel "Controle de entrada e saída" com orientação: "Não crie uma nova diária manualmente. Selecione o trabalhador e use a ação indicada pelo estado dele."
**Busca:** campo de pesquisa por **nome, CPF, telefone, código (WC0001) ou função**, filtro **"Todas as áreas"**, resultados limitados a 10. Cada resultado mostra o estado do dia: **FORA (não chegou)** · **TRABALHANDO (verde)** · **FINALIZOU**.
**CADASTRAR NO LOCAL — botão "Cadastrar"** (modal "Cadastrar pessoa"): campos **Nome** · **CPF** (formato 000.000.000-00, precisa 11 números — erro "CPF precisa ter 11 números.") · **Telefone** · **Área** (Produção, Embalagem, Expedição, Manutenção, Qualidade, Logística) · **Setor** (padrão "Produção") · **Função** · **Diária** (R$, padrão 100) · **Hora extra** (R$, padrão 15) · **Chave PIX** (OBRIGATÓRIA) · **Observações**. Erros literais: "Informe o nome do trabalhador." · "Informe a chave PIX do trabalhador." · "Este CPF já está cadastrado." · "Você não possui permissão para cadastrar pessoas pela Portaria." Ao salvar: "[nome] cadastrado com sucesso. Agora você pode iniciar a diária."
**INICIAR DIÁRIA:** com a pessoa selecionada — campos **Turno** (diurno/noturno/integral) · **Valor da diária** (pré-preenchido com o cadastro) · **Extra** (R$ 0) → botão de iniciar → diária criada com entrada registrada. Erro se já aberta: "[nome] já está trabalhando desde HH:MM."
**FINALIZAR DIÁRIA:** no cartão do trabalhador, botão de finalizar registra a SAÍDA e **calcula a hora extra automaticamente** (minutos além do turno × valor). Após finalizar, o botão vira **"INICIAR NOVA DIÁRIA"** — o mesmo trabalhador pode ter **2 diárias no mesmo dia** (ex.: diurno e noturno), mas nunca duas abertas ao mesmo tempo.
**Painel lateral direito:** lista "Hoje" com quem está trabalhando agora.

### MÓDULO 6 — QUEM ESTÁ HOJE (2 slides)
Título "Quem está hoje" — "[data] • visão separada de quem está trabalhando e quem já finalizou." KPIs "Trabalhando" e "Finalizadas". Busca por nome. Cartões: 🟢 **"Trabalhando"** com hora de **Entrada** · ✓ **"Finalizada"** com **Entrada** e **Saída**. Cada cartão mostra nome, área e ID da diária.

### MÓDULO 7 — TRABALHADORES (3 slides)
Lista completa com busca e botão de novo cadastro. **Campos do cadastro/edição:** Nome · CPF (único — "Este CPF já está cadastrado para outro trabalhador.") · Telefone · Área · Setor · Função · **Diária (R$)** · **Hora extra (R$)** · **Chave PIX (obrigatória)** · Tipo de PIX · Banco · Titular do PIX · Ativo ☑ · Observações. **Código automático** sequencial (WC0001, WC0002…). Ações: **Editar**, **Ativar/Desativar** (desativado some da Portaria mas o histórico permanece). Mostrar onde o PIX é usado depois (Fechamento/Pagamentos).

### MÓDULO 8 — DIÁRIAS (4 slides)
Lista com filtros (data, status, busca). **Ciclo de status (fluxograma):** PENDENTE (âmbar) → CONFIRMADA (verde) · PENDENTE → **EM CORREÇÃO** (vermelho) → corrigida → volta a PENDENTE · PENDENTE/CONFIRMADA → CANCELADA.
**CONFIRMAR DIÁRIA (ação-chave — permissão "Aprovar"):** PASSO 1 abrir Diárias e achar a pendente · PASSO 2 conferir trabalhador, data, turno e área · PASSO 3 conferir/ajustar **valor da diária base** e **valor extra (valores secundários)** · PASSO 4 Confirmar → status verde, gravado **quem** e **quando** confirmou. Erro real sem permissão: "Seu perfil não possui autorização para confirmar diárias."
**REGRA DE DUPLICIDADE:** mesmo CPF + mesma data + **mesmo turno** = bloqueado; **turno diferente é permitido** (é assim que funciona a 2ª diária no dia).
**Excluir:** apenas com permissão "Excluir" em Diárias.

### MÓDULO 9 — CORREÇÕES (2 slides)
Quando um valor confirmado está errado. **Criar correção:** selecionar a diária → escrever **JUSTIFICATIVA** → ajustar valores base/extra → salvar. Erro real: justificativa precisa ter **mínimo 5 caracteres** ("…uma justificativa válida (mínimo 5 caracteres)."). **Regra de ouro:** a diária corrigida **VOLTA PARA "PENDENTE"** e precisa ser **confirmada novamente**. Quem pode: permissão "Editar" em Correções (gerente/financeiro/admin).

### MÓDULO 10 — HORAS EXTRAS (1–2 slides)
Consulta das HE calculadas automaticamente na Portaria (minutos além do turno). Filtros por trabalhador/período; colunas de minutos e valor. **Esta versão não tem fluxo de aprovação de HE** — os valores entram na diária e seguem o fluxo normal de confirmação.

### MÓDULO 11 — PLANEJAMENTO / ESCALA (2 slides)
Título "Planejamento / Escala" — "Monte a previsão do dia e compare previsto x presente." **Adicionar à escala:** selecionar **trabalhador** ("Selecione um trabalhador."), **data** e **turno** → "Pessoa adicionada à escala." Lista do dia com status: **Planejado → Presente** (quando registra diária) ou **Falta**. Ações: editar e remover ("Trabalhador removido"). A Central mostra "previstos ausentes" cruzando escala × portaria.

### MÓDULO 12 — CALENDÁRIO (1 slide)
Visão **mensal** dos dias com marcações de diárias e feriados; clicar no dia abre os detalhes; navegável entre meses.

### MÓDULO 13 — FECHAMENTO (3 slides)
Título "Fechamento" — "Consolide as diárias confirmadas e prepare pagamentos." KPIs: **"Pendentes de fechamento"** (quantidade), **"Valor"** (R$ total), **"Pagamentos já criados"**. Lista das diárias **CONFIRMADAS com PIX** prontas para pagar (se vazia: "Não há diárias confirmadas pendentes de fechamento."). Botão **"Preparar pagamentos"**: o sistema **AGRUPA as diárias por CPF** e cria **um pagamento por trabalhador** com o somatório. Regras: diária **pendente não entra**; diária já vinculada a pagamento não entra de novo. PASSO A PASSO: 1 conferir lista · 2 selecionar período · 3 preparar · 4 conferir em Pagamentos.

### MÓDULO 14 — PAGAMENTOS (4 slides)
Título "Pagamentos" — "Prepare, confira, confirme e acompanhe o histórico dos pagamentos." Seções: **"Resumo do processo"** e **"Histórico"** (com contagem de diárias em pagamentos). **Status:** pendente → pago | cancelado. **Métodos:** PIX · DINHEIRO · OUTRO (dinheiro não tem controle de caixa nesta versão). **CONFIRMAR PAGAMENTO** (modal "Confirmar pagamento"): marca como **pago** gravando quem/quando — só quem tem permissão "Aprovar" em Pagamentos. **CANCELAR** (modal "Cancelar pagamento", somente pendentes): pede **motivo**, que fica registrado no pagamento e na auditoria. **Botão WHATSAPP:** copia/monta a mensagem com dados do pagamento para enviar ao trabalhador. Bloqueio real: "Uma ou mais diárias já estão vinculadas a um pagamento." Permissões separadas: **Preparar** cria; **Confirmar pagamento** finaliza.

### MÓDULO 15 — PIX PONTA A PONTO (1 slide)
Cadastro do trabalhador (chave PIX obrigatória) → Fechamento só agrupa quem tem PIX → Pagamento mostra a chave para transferir → WhatsApp envia o comprovante/dados. Nunca mostrar PIX real em treinamento.

### MÓDULO 16 — RELATÓRIOS (1–2 slides)
Filtros por período e status; **EXPORTAR CSV** (abre no Excel) com colunas: **ID, Trabalhador, CPF, Data, Turno, Área, Valor, Status**. Nome do arquivo: wc-diarias-relatorio.csv. Permissão "Exportar".

### MÓDULO 17 — PAINEL TV (1 slide)
Título "Painel TV" — "Visão operacional **sem CPF, Pix ou valores individuais**." Tela escura para TV/monitor na portaria ou refeitório: lista grande de quem está trabalhando hoje, relógio e contadores. Ideal para exibição pública — sem dados sensíveis. **Acesso: por padrão, só o Administrador** (liberável por permissão na matriz).

### MÓDULO 18 — AUDITORIA (2 slides)
Registro **automático** de tudo: **quem** (usuário), **o que** (ação), **quando** (data/hora) e **detalhes**. Exemplos de ações registradas: Login Efetuado, Logout Efetuado, Logout Automático, Senha Alterada, Cadastro de Trabalhador, Diária Confirmada, Pagamento preparado/confirmado/cancelado, Backup Exportado/Restaurado, Usuário Criado/Desativado. Tipos: informativo, sucesso, alerta, erro. Busca por texto + filtro por tipo. Guarda as últimas **2.000** ocorrências. Só perfis com permissão veem.

### MÓDULO 19 — USUÁRIOS & PERMISSÕES (3 slides — admin)
Botão **"Novo usuário"** → campos: **Nome** · **Gmail** (é o login; precisa ser um @gmail.com) · **Perfil** (Administrador/Gerente/Financeiro/Porteiro) · **Unidade** (padrão "Unidade Principal") · **Senha** (mín. 6, com botão "Mostrar"). O perfil já carrega as permissões padrão (badges reais: "Administrador — Acesso total", "Gerente — 34 acessos padrão", "Financeiro — 19 acessos padrão", "Porteiro — 5 acessos padrão"). **Matriz de permissões:** 17 módulos × ações (83 caixinhas no total para o admin) com atalhos **"Aplicar padrão do cargo"**, **"Liberar tudo"**, **"Bloquear tudo"**. Salvar → "Usuário [nome] criado com sucesso." Cartão de cada usuário: botões **"Editar permissões"** e **"Desativar"/"Ativar"**. Explicar **Cargo ≠ Permissão individual** (dá para afinar por usuário). Proteções: não desativa a si mesmo; sempre resta 1 admin ativo. Erros: "Este nome de usuário já está cadastrado." · "Informe um Gmail válido, por exemplo: nome@gmail.com."

### MÓDULO 20 — CONFIGURAÇÕES (2 slides — admin)
Campos reais: **Nome da empresa** (W&C Alimentos) · **Unidade** · **Início da jornada** (07:00) · **Fim da jornada** (20:00) · **Início da hora extra** (20:00) · **Diária padrão** (R$ 100) · **Valor da hora extra** (R$ 15) · **Dias para pagamento atrasado** (7) · **Multiplicador fim de semana** (1,5×) · **Multiplicador feriado** (2×) · tolerância e **arredondamento de HE** (exato/mais próximo/acima/abaixo) · alerta de turno longo (180 min; longo = 16h) · som · **assinatura do WhatsApp** ("W&C Alimentos"). Botão salvar → "Configurações atualizadas." / "Configurações salvas." **Feriados:** cadastro com data, nome e multiplicador.

### MÓDULO 21 — BACKUP (2 slides — CRÍTICO)
Em Configurações, cartão **"Backup dos dados"** — "Os dados ficam salvos neste navegador. Exporte um backup regularmente — se o histórico do navegador for limpo, os dados se perdem." **"Exportar backup (JSON)"** → baixa `wc-diarias-backup-AAAA-MM-DD-HH-MM.json` → toast "Backup exportado. Guarde o arquivo em local seguro (pendrive ou nuvem)." → registrar na auditoria. **"Restaurar backup"** → escolher arquivo → "Restaurar substitui todos os dados atuais pelos do arquivo. Faça um export antes de testar." → restauração validada → página recarrega. **ROTINA RECOMENDADA: toda sexta-feira, e sempre antes de limpar o navegador/trocar de computador.**

### MÓDULO 22 — CELULAR/PWA (2 slides)
**Android (Chrome):** abrir o site → menu ⋮ → "Adicionar à tela de início" → instalar → ícone do app. **iPhone (Safari):** Compartilhar → "Adicionar à Tela de Início". Abre SEM INTERNET (os dados do dia ficam salvos no aparelho e sincronizam quando voltar — atenção: cada aparelho tem seus dados, por isso o backup). Login igual ao PC; menu lateral vira gaveta; botões grandes para toque.

## PARTE 5 — MAPA DE SLIDES (75–90)
1 Capa — WC DIÁRIAS · Manual Oficial de Utilização e Treinamento · W&C Alimentos · V9.17 | 2 O que é o sistema | 3 Onde os dados vivem (navegador + backup) | 4 Mapa dos 17 módulos | 5 Fluxo completo (fluxograma) | 6 Acesso e instalação (site + PWA) | 7 As 6 ações de permissão | 8–11 Perfis: Administrador (83 perms.), Gerente (34), Financeiro (19), Porteiro (5) — 1 slide cada, com lista do que pode/não pode | 12 Matriz módulo × ação (tabela, 83 caixinhas para o admin) | 13 Login passo a passo | 14 "Continuar como" + botão admin | 15 Erros de login literais | 16 Credencial inicial + trocar senha | 17 Segurança: PBKDF2 + sessão 30 min + bloqueio 5 tentativas + integridade | 18–19 Dashboard por perfil | 20–21 Central de Trabalho | 22–26 Portaria (busca; cadastrar no local; iniciar; finalizar + HE; 2ª diária no mesmo dia) | 27–28 Quem está hoje | 29–31 Trabalhadores (lista; campos; editar/desativar) | 32–35 Diárias (lista/filtros; ciclo de status; confirmar passo a passo; duplicidade) | 36–37 Correções (criar; volta a pendente) | 38 Horas Extras | 39–40 Escala | 41 Calendário | 42–44 Fechamento (o que é; preparar pagamentos; regras) | 45–48 Pagamentos (lista; confirmar; cancelar; WhatsApp) | 49 PIX ponta a ponta | 50 Relatórios CSV | 51 Painel TV | 52–53 Auditoria | 54–56 Usuários & Permissões (criar; matriz; proteções) | 57–58 Configurações + feriados | 59–60 Backup (exportar; restaurar + rotina semanal) | 61–62 Celular/PWA | 63 Uso no computador (atalhos, navegador recomendado) | 64–69 Troubleshooting (um slide por problema: Causa → Como verificar → Como resolver) | 70 Boas práticas (checklist) | 71–74 Fluxogramas por perfil (Porteiro; Gerente; Financeiro; Administrador) | 75 Exemplo completo João da Silva (cadastro → entrada → diária → finalização → confirmação → fechamento → pagamento) | 76–79 Checklists por perfil | 80–83 FAQ (12 perguntas) | 84 Mensagens de erro e o que significam (tabela) | 85 Glossário completo | 86 O que NÃO existe nesta versão (sem servidor central, sem sync entre PCs, sem aprovação própria de HE, sem controle de caixa do dinheiro, sem recuperação automática de senha) | 87 Suporte (procurar o administrador; registrar na auditoria) | 88 Encerramento — "WC DIÁRIAS · Manual de utilização e treinamento · W&C Alimentos · Versão V9.17".

## PARTE 6 — TROUBLESHOOTING (usar nos slides 64–69)
1. **"Não consigo entrar"** → causa: senha errada ou usuário desativado → verificar: digitar com atenção; conferir com o admin → resolver: 3 tentativas corretas; se desativado, "Este usuário está desativado. Procure um administrador."
2. **"Muitas tentativas de acesso"** → causa: 5 senhas erradas → verificar: aguardar → resolver: esperar 15 minutos; a senha NÃO muda sozinha.
3. **"Não vejo uma função no menu"** → causa: o perfil não tem a permissão → verificar: comparar com a matriz de permissões → resolver: pedir ao administrador.
4. **"Acesso Restrito" ao abrir uma tela** → causa: URL de área sem permissão → resolver: voltar e usar apenas o que o menu mostra.
5. **"Minha sessão caiu"** → causa: 30 min de inatividade (logout automático) → resolver: entrar novamente; é segurança em PC compartilhado.
6. **"Aviso de alteração externa de dados"** → causa: armazenamento do navegador adulterado → resolver: recarregar a página; o sistema recupera o estado seguro; avisar o administrador.
7. **"Não consigo pagar um trabalhador"** → causa: diária não confirmada ou sem PIX → verificar: status em Diárias; PIX no cadastro → resolver: confirmar a diária e completar o PIX.
8. **"Dados sumiram"** → causa: histórico do navegador limpo ou troca de dispositivo → resolver: restaurar o último backup; por isso a rotina semanal.
9. **"O botão Confirmar não aparece"** → causa: falta permissão "Aprovar" em Diárias → resolver: administrador concede em Usuários & Permissões.
10. **"Página 404 / endereço errado"** → causa: link antigo ou digitado errado → resolver: usar os itens do menu.

## PARTE 7 — FAQ (slides 80–83)
Como cadastrar trabalhador? (Portaria — nome, CPF, PIX obrigatórios) · Como iniciar e finalizar diária? · Como registrar a 2ª diária no mesmo dia? (finalizar → "INICIAR NOVA DIÁRIA", turno diferente) · Por que não consigo confirmar? (perfil/permissão) · Quem confirma diárias? (gerente/financeiro/admin — quem tem "Aprovar") · Como cadastrar o PIX? (no cadastro do trabalhador; obrigatório) · Como pagar? (Fechamento → Preparar pagamentos → Pagamentos → Confirmar) · Como cancelar um pagamento? (só pendente, com motivo) · Como criar usuário? (admin, Gmail + perfil + senha) · Como dar/tirar permissão? (matriz do usuário) · Como fazer backup? (Configurações → Exportar JSON, semanal) · Funciona sem internet? (sim, como app instalado; cada aparelho guarda seus dados) · Esqueci a senha — e agora? (outro admin redefine; não há e-mail de recuperação) · Onde vejo quem fez o quê? (Auditoria).

## PARTE 8 — CHECKLISTS FINAIS (slides 76–79)
**PORTEIRO:** ☐ Entrar com meu usuário ☐ Buscar a pessoa ☐ Cadastrar se for nova (nome/CPF/PIX) ☐ Iniciar diária (turno certo) ☐ Finalizar na saída ☐ Conferir "Quem está hoje" ☐ Sair ao terminar o turno.
**GERENTE:** ☐ Conferir Central pela manhã ☐ Validar pendências ☐ Confirmar diárias (valores reais) ☐ Tratar correções ☐ Acompanhar HE e escala ☐ Exportar relatório quando preciso ☐ Nunca emprestar meu usuário.
**FINANCEIRO:** ☐ Conferir diárias confirmadas ☐ Resolver correções ☐ Fechamento: agrupar por CPF ☐ Preparar pagamentos ☐ Pagar via PIX/Dinheiro ☐ Confirmar pagamento com quem/quando ☐ Cancelar com motivo quando preciso ☐ Relatórios CSV.
**ADMINISTRADOR:** ☐ Criar usuários com o perfil certo ☐ Revisar permissões do time ☐ Configurar valores/HE/feriados ☐ Trocar senhas quando necessário ☐ Exportar backup SEMANAL e guardar fora do PC ☐ Revisar Auditoria por sinais estranhos ☐ Garantir 1 admin ativo sempre.

## PARTE 9 — SLIDE 75: EXEMPLO COMPLETO (João da Silva)
08:00 João chega → porteiro busca "João" → não existe → **Cadastrar**: nome João da Silva, CPF 000.000.000-00, PIX joao@gmail.com, área Produção → salvar → **Iniciar diária** (turno diurno, R$ 100) → 17:30 **Finalizar** → sistema calcula HE → diária fica **PENDENTE** → gerente abre **Diárias**, confere valores e **CONFIRMA** → financeiro abre **Fechamento**, seleciona e **Preparar pagamentos** (agrupado por CPF) → **Pagamentos**: método **PIX**, botão **WhatsApp** envia os dados → **Confirmar pagamento** → status **PAGO** → tudo isso apareceu na **AUDITORIA** com usuário, ação e hora.

## PARTE 10 — ENCERRAMENTO
Slide final: "**WC DIÁRIAS** — Manual de utilização e treinamento — **W&C Alimentos** — **Versão V9.17**" + lema: "Cada diária registrada, confirmada e paga — com rastreabilidade total." + lembrete: "Fez mudança grande? Exporte o backup. Dúvida? A Auditoria tem a resposta."
