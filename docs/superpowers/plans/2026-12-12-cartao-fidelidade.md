# Cartão fidelidade com acesso da cliente — Plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A dona configura o cartão fidelidade (nome, ícone, cor, prêmio, modelo e meta) e cada cliente acompanha o próprio cartão por link ou QR code, sem senha.

**Architecture:** O módulo de fidelidade existente (`src/lib/loyalty.ts`, `src/pages/Fidelidade.tsx`) ganha campos de aparência e um token por cliente. Uma função `SECURITY DEFINER` no Supabase devolve o cartão a partir do token, e a página `/p/:slug/cartao/:token` a consome.

**Tech Stack:** React 19, TypeScript, Vite, Tailwind v4, Supabase (Postgres + RPC), biblioteca `qrcode` para o QR no navegador.

**Spec:** `docs/superpowers/specs/2026-12-12-cartao-fidelidade-design.md`

## Global Constraints

- Sem login para a cliente final.
- A página do cartão nunca expõe telefone, e-mail, CPF ou dados de outras clientes.
- Ícones só da lista fixa do app (lucide); sem upload de imagem.
- Cinco cores de destaque, todas da paleta da marca.
- Nenhum envio do token a serviço de terceiros (QR gerado no navegador).

## Review Focus

- Token inválido ou vazio: a página mostra "Cartão não encontrado" e nenhum dado (teste: função devolve `null` para token desconhecido e para string vazia).
- Negócio sem programa ativo (`model = 'off'`): o cartão mostra "Programa desativado" e não calcula saldo.
- Acúmulo vencido pela validade: não conta no saldo (teste: movimento com `at` anterior ao corte).
- Resgate maior que acúmulo: saldo nunca negativo (teste: saldo mínimo zero).
- Troca de token: o token antigo deixa de funcionar (teste: após regenerar, consulta com o antigo retorna `null`).

## File Structure

- Modify: `src/lib/types.ts` — campos novos em `LoyaltyConfig` e `DEFAULT_LOYALTY`.
- Modify: `src/lib/loyalty.ts` — `newCardToken()`, `cardStatus()` (saldo e progresso para a página pública).
- Modify: `src/lib/store.tsx` — `ensureCardToken(clientId)`, `regenerateCardToken(clientId)`.
- Modify: `src/pages/Fidelidade.tsx` — seção "Aparência do cartão", prévia, link e QR por cliente.
- Create: `src/components/LoyaltyCard.tsx` — visual do cartão (usado na prévia e na página pública).
- Create: `src/components/CardIcons.ts` — lista fixa de ícones e cores de destaque.
- Create: `supabase/migrations/20261213020000_loyalty_card_access.sql` — função `get_loyalty_card`.
- Modify: `src/lib/remote.ts` — `fetchLoyaltyCard(slug, token)`.
- Modify: `src/pages/PublicPage.tsx` — rota `cartao/:token` (ou página irmã `src/pages/CartaoFidelidade.tsx`).
- Modify: `src/App.tsx` — rota `/p/:slug/cartao/:token`.

## Interfaces (shared by tasks)

- `LoyaltyConfig` ganha: `cardName: string`, `icon: CardIconKey`, `accent: CardAccent`, `rewardServiceId: string` ('' = sem serviço).
- `type CardIconKey = 'scissors' | 'sparkles' | 'heart' | 'flower' | 'crown' | 'gem' | 'star' | 'gift'`
- `type CardAccent = 'rose' | 'wine' | 'gold' | 'sage' | 'ink'`
- `newCardToken(): string` — 32 caracteres aleatórios (`crypto.getRandomValues`).
- `cardStatus(config, movements, clientId, today?) => { balance: number; target: number; ready: boolean; progress: number }`
- `fetchLoyaltyCard(slug: string, token: string): Promise<LoyaltyCardView | null>`
- `LoyaltyCardView = { cardName, icon, accent, model, target, reward, validityDays, firstName, balance, ready, progress, movements: { at, kind, units, description }[] }`

---

### Task 1: Campos de aparência e helpers puros

**Files:**
- Modify: `src/lib/types.ts`
- Modify: `src/lib/loyalty.ts`
- Create: `src/components/CardIcons.ts`

- [ ] **Step 1: Escrever testes de `cardStatus`, `newCardToken` e do saldo com validade**

Testes (Vitest se já configurado; senão, script `node --test` com `tsx`): saldo sem acúmulos vencidos, saldo mínimo zero, `ready` quando saldo ≥ meta, `progress` limitado a 100, token com 32 caracteres e só `[A-Za-z0-9]`.

- [ ] **Step 2: Rodar e ver falhar** — `npx tsc -b` falha porque os campos e funções ainda não existem.

- [ ] **Step 3: Implementar**

- Em `types.ts`, adicionar os campos novos a `LoyaltyConfig` com `DEFAULT_LOYALTY`: `cardName: 'Cartão fidelidade'`, `icon: 'scissors'`, `accent: 'rose'`, `rewardServiceId: ''`.
- Em `CardIcons.ts`, exportar `CARD_ICONS` (chave → componente lucide) e `CARD_ACCENTS` (chave → classes Tailwind de fundo e texto).
- Em `loyalty.ts`, implementar `newCardToken()` e `cardStatus()` reaproveitando `loyaltyBalance`.

- [ ] **Step 4: Verificar** — `npx tsc -b && npx oxlint src/lib` sem erros novos.

- [ ] **Step 5: Commit**

```bash
git add src/lib src/components/CardIcons.ts docs
git commit -m "Cartão fidelidade: campos de aparência e helpers de saldo e token"
```

---

### Task 2: Função do banco `get_loyalty_card`

**Files:**
- Create: `supabase/migrations/20261213020000_loyalty_card_access.sql`

**Interfaces:**
- Consumes: tabelas `businesses` (`slug`, `data->'loyalty'`), `clients` (`data->>'loyaltyToken'`), `loyalty_movements` (`data`).
- Produces: `public.get_loyalty_card(p_slug text, p_token text) returns jsonb` (null se não encontrado).

- [ ] **Step 1: Escrever o teste SQL** dentro de uma transação com `rollback`: token válido devolve primeiro nome e saldo; token vazio ou desconhecido devolve `null`; acúmulo vencido não conta; resgate não deixa saldo negativo.

- [ ] **Step 2: Rodar e ver falhar** — `execute_sql` com o teste, antes da migration, retorna erro de função inexistente.

- [ ] **Step 3: Implementar** — função `language sql`, `stable`, `security definer`, `set search_path = ''`, mesma regra de `loyaltyBalance` (corte por `validityDays`, resgates subtraídos, mínimo zero). Revogar de `public`, conceder a `anon` e `authenticated`. Não lê `telefone`, `email` nem `cpf`.

- [ ] **Step 4: Verificar** — rodar o teste de novo, todos verdes; `get_advisors` sem alerta novo além dos já aceitos (SECURITY DEFINER por desenho).

- [ ] **Step 5: Commit** — `git add supabase/migrations && git commit -m "Cartão fidelidade: função pública get_loyalty_card por token"`

---

### Task 3: Token por cliente no store

**Files:**
- Modify: `src/lib/store.tsx`
- Modify: `src/lib/remote.ts`

**Interfaces:**
- Consumes: `newCardToken()` (Task 1).
- Produces: `ensureCardToken(clientId: string): string` e `regenerateCardToken(clientId: string): string` no contexto do store; `fetchLoyaltyCard(slug, token)` em `remote.ts`.

- [ ] **Step 1: Escrever teste** — `ensureCardToken` gera token na primeira chamada e devolve o mesmo nas seguintes; `regenerateCardToken` troca o valor.

- [ ] **Step 2: Rodar e ver falhar.**

- [ ] **Step 3: Implementar** — gravar `loyaltyToken` em `clients.data` pelo caminho de sync existente (`pushChanges`). `fetchLoyaltyCard` chama `supabase.rpc('get_loyalty_card', { p_slug, p_token })`.

- [ ] **Step 4: Verificar** — `npx tsc -b`.

- [ ] **Step 5: Commit** — `git commit -m "Cartão fidelidade: token por cliente no store e chamada pública"`

---

### Task 4: Visual do cartão e prévia

**Files:**
- Create: `src/components/LoyaltyCard.tsx`

**Interfaces:**
- Consumes: `CARD_ICONS`, `CARD_ACCENTS` (Task 1).
- Produces: `<LoyaltyCard cardName icon accent balance target reward progress />`.

- [ ] **Step 1: Teste visual** — renderizar com meta 10 e saldo 9: mostra 10 marcadores, 9 preenchidos, texto "Falta 1 para: {reward}".

- [ ] **Step 2: Rodar e ver falhar.**

- [ ] **Step 3: Implementar** — marcadores para `visitas`; barra com porcentagem para `pontos` e `procedimento`.

- [ ] **Step 4: Verificar** — `npx tsc -b` e `vite build`.

- [ ] **Step 5: Commit** — `git commit -m "Cartão fidelidade: componente visual do cartão"`

---

### Task 5: Tela Fidelidade com aparência, link e QR

**Files:**
- Modify: `src/pages/Fidelidade.tsx`
- Modify: `package.json` (dependência `qrcode`)

**Interfaces:**
- Consumes: `LoyaltyCard` (Task 4), `ensureCardToken`, `regenerateCardToken` (Task 3), `CARD_ICONS`, `CARD_ACCENTS` (Task 1).

- [ ] **Step 1: Teste de componente** — o formulário salva `cardName`, `icon`, `accent` e `rewardServiceId`; a prévia muda ao editar.

- [ ] **Step 2: Rodar e ver falhar.**

- [ ] **Step 3: Implementar**
- Seção "Aparência do cartão" no `ConfigForm`: nome, seletor de ícone (botões com ícone), seletor de cor, prêmio ligado a serviço (`select` com "Sem serviço" e os serviços do catálogo), prévia ao lado.
- Em cada linha de cliente: botão "Copiar link", QR code em modal (`qrcode.toDataURL`), botão "Gerar novo link" com confirmação.
- Instalar `qrcode` com `npm install qrcode`.

- [ ] **Step 4: Verificar** — `npx tsc -b && vite build`, abrir a tela e conferir prévia e link.

- [ ] **Step 5: Commit** — `git commit -m "Fidelidade: aparência do cartão, link e QR por cliente"`

---

### Task 6: Página pública do cartão

**Files:**
- Create: `src/pages/CartaoFidelidade.tsx`
- Modify: `src/App.tsx` (rota `/p/:slug/cartao/:token`, fora do splash como as demais `/p/`)

**Interfaces:**
- Consumes: `fetchLoyaltyCard` (Task 3), `LoyaltyCard` (Task 4).

- [ ] **Step 1: Teste** — token válido mostra nome, saldo e últimos movimentos; token inválido mostra "Cartão não encontrado" e nenhum dado; a página não tem campo de busca nem lista de outras clientes.

- [ ] **Step 2: Rodar e ver falhar.**

- [ ] **Step 3: Implementar** — `noindex` via `<meta name="robots">`, sem cookies de terceiros, estados de carregamento e erro.

- [ ] **Step 4: Verificar** — `vite build`; abrir a rota com token de teste no navegador.

- [ ] **Step 5: Commit** — `git commit -m "Cartão fidelidade: página pública da cliente"`

---

### Task 7: Verificação final

- [ ] **Step 1:** `npx tsc -b && vite build && npx oxlint src` — sem erros novos.
- [ ] **Step 2:** rodar os testes SQL da Task 2 e os testes unitários das Tasks 1, 3, 4, 5 e 6.
- [ ] **Step 3:** conferir no navegador: configurar, copiar link, abrir o link como cliente, regenerar e confirmar que o antigo deixa de funcionar.
- [ ] **Step 4:** relatório curto para a Julia com o que foi feito, o que ficou de fora e o que precisa de decisão (push para o GitHub só depois da sua confirmação).
