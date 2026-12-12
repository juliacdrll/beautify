# BEAUTIFY

**Beauty · Business · Technology**

O BEAUTIFY é um sistema de gestão feito para quem trabalha com beleza: lash designers, manicures, cabeleireiros, barbeiros, esteticistas e maquiadoras. A ideia é juntar, num lugar só, o que costuma ficar espalhado entre caderninho, WhatsApp e planilha: agenda, clientes, financeiro, fidelidade e a página em que as clientes conhecem o seu trabalho.

Cada especialidade ganha campos próprios. Quem faz extensão de cílios registra curvatura e espessura; quem faz unhas registra formato e técnica. Nada aparece que não faça sentido para o seu trabalho.

---

## O que tem aqui

**Agenda**
Visões de dia, semana e mês. O horário livre é calculado pela duração do serviço, pelo tempo de preparação, pelo expediente, pelo intervalo de almoço e pelos bloqueios. Não existe agendamento duplicado: se o horário conflita, o sistema recusa e diz o motivo. Cancelamentos, reagendamentos e faltas ficam no histórico, e nada é apagado.

**Clientes**
Ficha completa com histórico de atendimentos, frequência, valor acumulado, próximo horário, dias e períodos preferidos e anotações privadas. Para cada atendimento concluído, você preenche a ficha técnica da especialidade.

**Serviços**
Cadastro com valor, duração, preparação, prazo de retorno, disponibilidade e foto opcional. Dá para importar tudo de uma planilha.

**Catálogo público**
Cada profissional tem uma página própria (`/p/seu-negocio`) com os serviços agrupados por categoria, busca, filtros e agendamento em etapas. Você escolhe as cores, os formatos e o que aparece na página.

**Financeiro e relatórios**
Recebimentos integrais ou parciais, receitas avulsas, despesas por categoria, lucro estimado e evolução dos últimos 12 meses.

**Fidelidade**
Três modelos: selos por visita, pontos por valor pago ou pontos por procedimento. O resgate só acontece quando o saldo é suficiente.

**Avaliações**
Notas de 1 a 5 para atendimentos concluídos, com resposta da profissional. A média aparece no catálogo.

**Equipe**
Profissionais com perfil, comissão e produção individual. Dá para escolher quem atende cada horário.

**Automações e retorno**
Mensagens configuráveis (confirmação, lembrete, pós-atendimento, aniversário, manutenção e mais), com prévia. O retorno inteligente mostra quem está perto da manutenção e sugere horários livres de acordo com a preferência da cliente. Nada é agendado sem a confirmação dela.

**Beautify Intelligence**
Perguntas simples sobre o próprio negócio: quem não volta há muito tempo, qual serviço mais faturou, quais horários estão vagos, quando a agenda enche.

**Importação de planilhas**
Clientes, serviços e despesas, a partir de .xlsx, .xls ou .csv. Antes de gravar, você vê uma prévia com as linhas prontas e as que têm erro.

---

## Como rodar

Você precisa de Node.js 20 ou mais recente.

```bash
npm install
npm run dev
```

Abra `http://localhost:5173`, crie uma conta profissional com e-mail e senha e siga o onboarding. Para ver o sistema cheio de movimento, entre no painel e clique em **Carregar 12 meses fictícios**. Esses dados são de mentira e podem ser removidos a qualquer momento, sem tocar nos seus registros reais.

Outros comandos:

```bash
npm run build     # verifica os tipos e gera a versão de produção
npm run preview   # sobe a versão gerada para conferir
```

---

## Banco de dados (Supabase)

Os dados ficam no **Supabase** (Postgres + Auth), projeto `beautify`, região São Paulo.

- **Login:** e-mail e senha pelo Supabase Auth. No primeiro acesso, o negócio é criado com os dados do cadastro.
- **Tabelas:** `businesses` (uma por conta) e uma tabela por coleção do app (`clients`, `appointments`, `payments`, `blocks`, `expenses`, `reviews`, `loyalty_movements`, `members`, `automations`). Cada registro fica em `jsonb`, no mesmo formato dos tipos de `src/lib/types.ts`.
- **Segurança:** RLS em todas as tabelas. Cada profissional só lê e altera os dados do próprio negócio.
- **Página pública:** quem não tem login usa duas funções do banco. `get_public_catalog` devolve o catálogo e os horários ocupados, sem nenhum dado de cliente. `book_public` valida o pedido no servidor (serviço, expediente, intervalo, bloqueios e choques) antes de gravar.
- **Sincronização:** o app continua rápido porque trabalha com o estado em memória. `src/lib/remote.ts` compara o antes e o depois de cada alteração e envia ao banco só o que mudou.

O SQL completo está em `supabase/migrations/`. Para usar outro projeto do Supabase, defina `VITE_SUPABASE_URL` e `VITE_SUPABASE_PUBLISHABLE_KEY`.

---

## Estrutura

```
src/
  components/   botões, cards, modais, formulários e a marca
  lib/          regras de negócio: agenda, finanças, fidelidade,
                retorno, importação, automações e aparência
  pages/        uma página por tela do sistema
  App.tsx       rotas
```

Algumas regras importantes ficam em arquivos próprios, para facilitar a manutenção:

- `lib/scheduling.ts`: horários livres e conflitos
- `lib/technical.ts`: campos da ficha técnica por especialidade
- `lib/loyalty.ts`: acúmulo e resgate de fidelidade
- `lib/importer.ts`: leitura e validação das planilhas

---

## Pendências

- Integração com o WhatsApp Business Platform (hoje as mensagens são preparadas, mas o envio é manual).
- Fotos de trabalhos para a página pública, além da foto do serviço.
- Pagamentos online e sinal antecipado.

---

## Marca

A logo, a paleta e a tipografia seguem a identidade oficial do BEAUTIFY: vinho `#4A0E28`, rosa `#D63384`, blush `#F8D7E4` e off-white `#FAF7F8`, com Montserrat nos títulos e Inter no texto.
