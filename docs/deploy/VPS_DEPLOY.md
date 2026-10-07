# Colocando o WC Diárias no ar na VPS

> **Para quem está instalando:** este guia é para colocar o sistema completo
> (site + servidor + banco de dados) em um servidor na internet (VPS),
> usando [Docker](https://docs.docker.com/get-started/overview/).
> Tudo o que você precisa já está neste repositório.
>
> **Requisito importante:** para o login por digital/Face ID funcionar, o site
> precisa estar em **https** (endereço que começa com `https://`). Para isso,
> use um **domínio** (ex.: `wcdiarias.com.br`) apontando para a VPS — veja o
> passo 4.

---

## O que você precisa

| Item | Para quê |
|---|---|
| Uma VPS com **Ubuntu 22.04 ou 24.04** (2 GB de RAM já basta) | servidor |
| Acesso por SSH (usuário + senha, ou chave) | instalar tudo |
| Um **domínio** (ex.: `wcdiarias.com.br`) | endereço fixo + HTTPS (biometria) |
| As senhas que você vai escolher (anote!) | passo 3 |

**O repositório já traz:** `Dockerfile`s, `docker-compose.yml`, `nginx.conf`,
`.env.example` e o `server/` completo. Ninguém precisa buildar nada no
computador pessoal: o Docker compila tudo **na própria VPS** ao executar o
passo 5.

---

## Passo 1 — Entrar na VPS

No seu computador, abra o terminal e conecte:

```bash
ssh root@IP_DA_VPS
# se usar chave: ssh root@IP_DA_VPS -i /caminho/chave.pem
```

> **Se estiver no Windows:** use o PowerShell (tem `ssh` nativo) ou o
> Terminal do Windows. O comando é o mesmo.

## Passo 2 — Instalar Docker e baixar o código

Copie e cole este bloco inteiro no terminal da VPS (ele faz tudo de uma vez):

```bash
# 2.1 — ferramentas básicas + Docker (oficial, via apt)
apt-get update
apt-get install -y ca-certificates curl git
install -m 0755 -d /etc/apt/keyrings
curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/ubuntu $(. /etc/os-release && echo $VERSION_CODENAME) stable" > /etc/apt/sources.list.d/docker.list
apt-get update
apt-get install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin

# 2.2 — código do sistema
cd /opt
git clone https://github.com/gabrielbirelo2-tech/WCDIARIAS.git wcdiarias
cd wcdiarias
```

*(Se preferir Node em vez de Docker, o guia manual está em
[`server/README.md`](../../server/README.md) — mas Docker é o caminho
recomendado e testado.)*

## Passo 3 — Criar o arquivo de senhas

Ainda na VPS, dentro de `/opt/wcdiarias`:

```bash
cp .env.example .env
nano .env
```

Preencha **obrigatoriamente** estes 3 campos:

```ini
# OBRIGATÓRIOS:
POSTGRES_PASSWORD=UMA_SENHA_FORTE_PARA_O_BANCO
AUTH_SECRET=UMA_CHAVE_SECRETA_LONGA_DE_64_CARACTERES
SEED_ADMIN_PASS=SENHA_DO_ADMIN_QUE_VOCE_VAI_USAR_NO_LOGIN

# Biometria na VPS: APONTE PARA O SEU DOMÍNIO (passo 4):
RP_ID=seudominio.com.br
WEBAUTHN_ORIGINS=https://seudominio.com.br

# Deixe CORS_ORIGINS=https://seudominio.com.br
CORS_ORIGINS=https://seudominio.com.br
```

Como gerar a chave secreta (rode dentro da VPS — já vem com o Ubuntu):

```bash
openssl rand -hex 32
```

*(No Windows, o equivalente é: `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`)*

> 💡 **Anote:** `SEED_ADMIN_PASS` é a senha do login **admin** no site
> (usuário criado na primeira vez que o servidor sobe). Você pode trocá-la
> depois dentro do sistema (Menu → Trocar minha senha).

Salve no nano: `Ctrl+O`, `Enter`, `Ctrl+X`.

## Passo 4 — Apontar o domínio para a VPS

No painel onde você comprou o domínio (Registro.br, GoDaddy, Hostinger, etc.),
crie um registro **A**:

| Tipo | Nome | Valor | TTL |
|---|---|---|---|
| A | `@` (ou `wcdiarias`) | `IP_DA_VPS` | automático |

> DNS pode levar de 5 min até 24 h para espalhar. Você pode seguir os passos
> 5–6 enquanto isso; só a emissão do certificado SSL (passo 6) exige que o
> DNS já responda.

## Passo 5 — Subir o sistema (site + servidor + banco)

```bash
docker network create web-public 2>/dev/null
docker compose up -d --build
```

O **primeiro** `up --build` demora 5–15 minutos (compila front e servidor).
Depois disso, verifique:

```bash
docker compose ps        # os 3 serviços devem aparecer "running (healthy)"

# Teste do servidor de dentro do Docker (deve imprimir JSON com "wc-diarias-server"):
docker compose exec api node -e "fetch('http://127.0.0.1:8082/health').then(r=>r.json()).then(j=>console.log(j))"
# Site: abra http://IP_DA_VPS não vai funcionar ainda — falta o passo 6 (proxy + https)
```

## Passo 6 — Abrir as portas (site acessível pela internet)

A pilha usa a rede `web-public` + [Nginx Proxy Manager](https://nginxproxymanager.com/)
ou Caddy para HTTPS. O jeito mais simples (recomendado):

```bash
docker run -d \
  --name proxy \
  --network web-public \
  -p 80:80 -p 443:443 -p 81:81 \
  -v npm_data:/data \
  -v npm_letsencrypt:/etc/letsencrypt \
  --restart unless-stopped \
  jc21/nginx-proxy-manager:latest
```

Configure no painel do Proxy Manager:

1. Abra `http://IP_DA_VPS:81` (usuário `admin@example.com`, senha `changeme` —
   **troque os dois no primeiro acesso**).
2. **Hosts → Proxy Hosts → Add Proxy Host**:
   - **Domain:** `seudominio.com.br`
   - **Scheme:** `http` | **Forward Host:** `wcdiaria` | **Port:** `8081`
   - Aba **SSL**: peça certificado `Request a new SSL Certificate`,
     marque **Force SSL**.
3. **Pronto** — acesse `https://seudominio.com.br` pelo celular e PC.
4. No `.env`, confirme `RP_ID=seudominio.com.br` e
   `WEBAUTHN_ORIGINS=https://seudominio.com.br`;
   depois `docker compose up -d` para aplicar (recria os containers).

## Passo 7 — Conferir que tudo funciona

Abra `https://seudominio.com.br` no celular e no PC e confira:

```bash
# Na VPS (opcional):
curl -s https://seudominio.com.br/health   # JSON com "wc-diarias-server"
docker compose logs api --tail 50          # se algo der errado, aparecem aqui
```

| O que testar | Onde |
|---|---|
| Login com usuário **admin** + sua senha | site |
| Trocar minha senha (menu do celular) | celular |
| **Cadastrar biometria** (digital/Face ID) — precisa de https ✓ | celular |
| Instalar o app pelo celular ( opção "Adicionar à tela inicial" ) | celular |

## Atualizar depois (a cada nova versão)

O fluxo é: o Gabriel sobe a versão para o GitHub → quem cuida da VPS roda:

```bash
cd /opt/wcdiarias
git pull
docker compose up -d --build
```

*(as imagens são recompiladas e os containers recriados; os **dados ficam no
volume `pgdata` e não se perdem**)*

## Backup dos dados

```bash
# Backup do banco (roda na VPS):
docker compose exec postgres pg_dump -U wcdiarias wcdiarias > backup_wcdiarias_$(date +%F).sql

# Restaurar (se preciso):
cat backup_wcdiarias_2026-10-07.sql | docker compose exec -T postgres psql -U wcdiarias -d wcdiarias
```

Guarde o arquivo `.sql` fora da VPS (nuvem, pendrive). Recomendação: uma vez
por semana.

## Problemas comuns

| Sintoma | Causa provável | O que fazer |
|---|---|---|
| `404` ou HTML com status 200 em `/api/*` | Proxy do nginx não instalado, ou `web-public` ausente | Refaça passo 5 (`docker network create web-public`) e passo 6 |
| "aparelho recusou" na biometria | Site **sem HTTPS** ou RP_ID errado | Confira o cadeado https no navegador; confira `RP_ID` e `WEBAUTHN_ORIGINS` no `.env` |
| Servidor "fora do ar" no app | `api` não subiu | `docker compose ps` + `docker compose logs api --tail 50` |
| Entrar na VPS: `connection refused` | SSH/bloqueio do provedor | Veja o painel do provedor (firewall/porta 22) |
| Porta 80/443 ocupadas por outro site | Já existe nginx na VPS | Use o Proxy Manager existente (passo 6.2) apontando para `wcdiaria:8081` |
| Login admin falha | `SEED_ADMIN_PASS` estava em branco no 1º boot (admin não é criado) | Sem perder dados: defina a senha no `.env` e rode `docker compose up -d` — na próxima inicialização o admin é criado automaticamente |

---

*Versão do guia: V9.18 · Sistema: WC Diárias (W&C Alimentos) ·
Repositório: [github.com/gabrielbirelo2-tech/WCDIARIAS](https://github.com/gabrielbirelo2-tech/WCDIARIAS)*
