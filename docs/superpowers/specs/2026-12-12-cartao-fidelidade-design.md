# Cartão fidelidade com acesso da cliente — design

## Intenção
A dona do salão configura o programa de fidelidade do jeito dela (modelo, quantidade, prêmio, nome, ícone, cor). Cada cliente recebe um link pessoal (e um QR code) e acompanha o próprio cartão no celular, sem criar senha.

## Metas
- Dona configura tudo na tela Fidelidade, com prévia ao vivo do cartão.
- Cliente abre o link ou escaneia o QR e vê: nome do cartão, saldo, progresso, prêmio e últimos movimentos.
- A dona gera um novo link para uma cliente, e o antigo deixa de funcionar.
- Cliente vê só os próprios dados (primeiro nome, saldo e movimentos). Nenhum dado de contato.

## Não-metas
- Login ou senha para a cliente final.
- Upload de imagem para o ícone do cartão.
- Resgate feito pela cliente (a dona continua resgatando no app).
- Envio automático de link por WhatsApp (fica para depois).

## Anti-metas
- Expor telefone, e-mail, CPF ou dados de outras clientes pela página do cartão.
- Permitir listar clientes ou ler tabelas direto com a chave pública.

## Restrições
- Já existe o módulo de fidelidade (`src/lib/loyalty.ts`, `src/pages/Fidelidade.tsx`) com modelos off/visitas/pontos/procedimento, meta, prêmio, validade e serviços participantes. Reaproveitar tudo isso.
- Dados em tabelas com `data jsonb`, com RLS por dona. A página pública usa funções `SECURITY DEFINER` com `set search_path = ''`, como o catálogo e o agendamento já fazem.
- Sem imagem de terceiros: ícones de uma lista fixa de ícones já usados no app (lucide).

## Abordagens
1. **Token no cadastro da cliente + página `/p/:slug/cartao/:token` (escolhida).** Token aleatório de 32 caracteres gravado no cadastro da cliente; função do banco devolve só o cartão daquele token. Simples, sem senha, revogável gerando outro token.
2. Login por telefone + código por WhatsApp. Mais seguro, mas exige integração de envio e mais atrito. Fica como evolução.
3. Conta com e-mail e senha para cada cliente. Descartada: atrito alto e mais dado pessoal.

Escolha da dona e do ambiente: a abordagem 1 foi confirmada na conversa ("pode ser").

## Partes do desenho
- **Configuração (Fidelidade):** campos novos em `LoyaltyConfig`: `cardName` (texto), `icon` (chave da lista fixa), `accent` (uma de 5 cores da marca), `rewardServiceId` (opcional; serviço do catálogo que vira o prêmio). A prévia do cartão mostra o resultado enquanto a dona edita.
- **Link da cliente:** campo `loyaltyToken` no registro da cliente (`clients.data`). Gerado na primeira vez que o cartão é aberto ou copiado na tela Fidelidade. Botão "Gerar novo link" troca o token.
- **QR code:** gerado no navegador com a biblioteca `qrcode` (sem enviar o token a serviço de terceiros). Mostrado ao lado do link, com opção de copiar.
- **Função do banco `get_loyalty_card(p_slug, p_token)`:** procura a cliente pelo token dentro do negócio do slug, calcula saldo com a mesma regra de `loyalty.ts` (validade e resgates) e devolve jsonb com: nome do cartão, ícone, cor, modelo, meta, prêmio, primeiro nome da cliente, saldo, progresso e últimos 10 movimentos. Concedida a `anon` e `authenticated`.
- **Página `/p/:slug/cartao/:token`:** consome a função, mostra o cartão no visual da dona. Token inválido mostra "Cartão não encontrado" sem detalhes.

## Decisões minhas (para revisar)
- Os movimentos continuam sendo lidos pela mesma regra de saldo. Quando a função SQL e `loyalty.ts` divergirem, vale a regra do TypeScript; testo as duas com os mesmos dados.
- Página do cartão sem indexação (`noindex`) e sem cookies de terceiros.
- Token guardado no cadastro, e não em tabela nova, para não exigir migração de dados existentes.
- Sem limite de tentativas na função por enquanto (token de 32 caracteres aleatórios torna força bruta inviável); registrado como pendência de monitoramento.

## Fora do escopo desta entrega
- Resgate pela cliente, envio de link por WhatsApp, verificação por código.
