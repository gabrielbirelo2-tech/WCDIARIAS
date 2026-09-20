# WC Diárias V9.16.3 — Netlify

## Deploy pela interface do Netlify
1. Entre no Netlify.
2. Escolha **Add new project** → **Import an existing project**.
3. Conecte o GitHub/GitLab ou use o upload manual do projeto.
4. Se for Git, mantenha:
   - Build command: `pnpm build:netlify`
   - Publish directory: `dist/public`
5. Faça o deploy.

## Observações
- Esta versão está preparada para hospedagem do **frontend React/Vite** no Netlify.
- O redirecionamento SPA está configurado para que `/`, `/diarias`, `/usuarios`, etc. funcionem ao recarregar a página.
- Os dados da versão atual continuam usando o armazenamento/localStorage do navegador. Isso significa que o deploy no Netlify não transforma o sistema em um banco de dados compartilhado entre celulares/computadores.
- Para dados realmente compartilhados e login seguro entre vários dispositivos, será necessário conectar um backend/banco de dados (por exemplo, Supabase/Firebase ou API própria).
