import { useEffect, type ReactNode } from 'react'
import { Link, NavLink } from 'react-router-dom'
import { LogoMark } from '../components/Brand'
import { COOKIE_NOTICE_KEY, LEGAL, companyLine } from '../lib/legal'
import { supabase } from '../lib/supabase'

// Textos em linguagem simples, como pede a LGPD (art. 6º, VI e art. 9º).
// Revise com uma advogada ou advogado antes de começar a cobrar pelo serviço.

function LegalLayout({ title, children }: { title: string; children: ReactNode }) {
  useEffect(() => {
    document.title = `${title} · BEAUTIFY`
    window.scrollTo(0, 0)
    return () => {
      document.title = 'BEAUTIFY — Gestão para a beleza'
    }
  }, [title])

  const tab = ({ isActive }: { isActive: boolean }) =>
    `rounded-lg px-3 py-1.5 text-sm transition-colors ${isActive ? 'bg-blush-light text-wine' : 'text-ink/70 hover:text-wine'}`

  return (
    <div className="min-h-dvh bg-offwhite">
      <header className="border-b border-blush bg-white">
        <div className="mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-3 px-5 py-4">
          <Link to="/" className="flex items-center gap-2">
            <LogoMark height={28} />
            <span className="font-display text-sm font-semibold text-wine">beautify</span>
          </Link>
          <nav aria-label="Documentos legais" className="flex flex-wrap gap-1">
            <NavLink to="/termos" className={tab}>
              Termos de Uso
            </NavLink>
            <NavLink to="/privacidade" className={tab}>
              Privacidade
            </NavLink>
            <NavLink to="/cookies" className={tab}>
              Cookies
            </NavLink>
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-3xl px-5 py-10">
        <article className="legal rounded-2xl border border-blush bg-white p-6 sm:p-10">
          <h1 className="text-2xl sm:text-3xl">{title}</h1>
          <p className="mt-2 text-sm text-ink/60">Última atualização: {LEGAL.updatedAt}</p>
          <div className="mt-8 space-y-4 text-[15px] leading-relaxed text-ink/90">{children}</div>
        </article>
        <p className="mt-6 text-center text-xs text-ink/50">
          {companyLine()} · <a className="underline" href={`mailto:${LEGAL.email}`}>{LEGAL.email}</a>
        </p>
      </main>
    </div>
  )
}

const H2 = ({ children }: { children: ReactNode }) => <h2 className="pt-6 text-lg font-semibold text-wine">{children}</h2>
const UL = ({ children }: { children: ReactNode }) => <ul className="list-disc space-y-1.5 pl-5">{children}</ul>
const Mail = () => (
  <a className="font-medium text-rose underline" href={`mailto:${LEGAL.email}`}>
    {LEGAL.email}
  </a>
)

export function TermsPage() {
  return (
    <LegalLayout title="Termos de Uso">
      <p>
        Estes Termos regulam o uso do <strong>{LEGAL.product}</strong>, sistema de gestão para profissionais da beleza oferecido por{' '}
        <strong>{companyLine()}</strong> (“nós”). Ao criar uma conta, você declara que leu e aceita estes Termos e a{' '}
        <Link to="/privacidade" className="text-rose underline">
          Política de Privacidade
        </Link>
        . Se não concordar, não crie a conta.
      </p>

      <H2>1. Quem pode usar</H2>
      <UL>
        <li>Pessoas com 18 anos ou mais que trabalham com beleza e estética, como autônomas, MEI ou empresas.</li>
        <li>Quem cria a conta em nome de um negócio declara ter autorização para isso.</li>
        <li>Os dados do cadastro precisam ser verdadeiros e mantidos atualizados.</li>
      </UL>

      <H2>2. O que o BEAUTIFY faz</H2>
      <p>
        O BEAUTIFY ajuda você a organizar agenda, clientes, serviços, financeiro, fidelidade, avaliações e uma página pública de agendamento. Nós
        fornecemos a ferramenta. <strong>Os serviços de beleza, os preços e o atendimento às clientes são de responsabilidade de cada profissional.</strong>{' '}
        O BEAUTIFY não presta serviços de beleza, não recebe pagamentos das suas clientes e não intermedeia essas relações.
      </p>
      <p>
        Esta é uma versão inicial, oferecida <strong>sem cobrança</strong>. Se no futuro houver planos pagos, os preços, a forma de pagamento e as regras de
        cancelamento serão mostrados com clareza antes de qualquer contratação, e nada será cobrado sem a sua concordância.
      </p>

      <H2>3. Sua conta</H2>
      <UL>
        <li>Você é responsável por guardar sua senha e por tudo o que for feito com o seu acesso.</li>
        <li>
          Avise-nos em <Mail /> se suspeitar de uso indevido da sua conta.
        </li>
        <li>Você pode baixar seus dados e excluir a conta a qualquer momento, em “Privacidade e dados”, no menu.</li>
      </UL>

      <H2>4. Suas responsabilidades com os dados das suas clientes</H2>
      <p>
        Quando você cadastra clientes ou recebe agendamentos pela sua página pública, <strong>você é a controladora</strong> desses dados, como define a Lei
        Geral de Proteção de Dados (LGPD, Lei nº 13.709/2018). Por isso, você se compromete a:
      </p>
      <UL>
        <li>usar os dados das clientes só para atender, agendar, lembrar horários e cuidar do relacionamento com elas;</li>
        <li>informar suas clientes de que usa o BEAUTIFY para guardar esses dados e atender os pedidos delas de acesso, correção ou exclusão;</li>
        <li>
          <strong>não registrar dados de saúde</strong> (alergias, doenças, gestação, medicamentos e similares) nas observações ou fichas sem o
          consentimento específico e destacado da cliente (LGPD, art. 11), e só quando for realmente necessário para o procedimento;
        </li>
        <li>só cadastrar menores de 18 anos com o consentimento de um dos pais ou responsável (LGPD, art. 14);</li>
        <li>enviar mensagens pelo WhatsApp apenas para quem autorizou o contato, sem propaganda em massa;</li>
        <li>não importar listas de contatos obtidas de forma irregular.</li>
      </UL>

      <H2>5. Como tratamos os dados das suas clientes (nós como operadores)</H2>
      <p>Para os dados das suas clientes, nós atuamos como <strong>operadores</strong> (LGPD, art. 39). Isso quer dizer que:</p>
      <UL>
        <li>tratamos esses dados só para fazer o BEAUTIFY funcionar para você, seguindo as suas instruções;</li>
        <li>não vendemos, não alugamos e não usamos esses dados para fins próprios, como publicidade;</li>
        <li>mantemos medidas de segurança e sigilo, e só usamos os fornecedores listados na Política de Privacidade;</li>
        <li>ajudamos você a responder pedidos das titulares e avisamos você sem demora se houver um incidente de segurança que afete esses dados;</li>
        <li>quando você excluir a conta, apagamos esses dados, salvo o que a lei obrigue a guardar.</li>
      </UL>

      <H2>6. O que não é permitido</H2>
      <UL>
        <li>Usar o BEAUTIFY para atividades ilegais, fraude, spam ou para enganar clientes.</li>
        <li>Publicar na página pública conteúdo ofensivo, enganoso ou que viole direitos de outras pessoas (inclusive imagens sem autorização).</li>
        <li>Tentar acessar dados de outras contas, burlar a segurança, copiar ou fazer engenharia reversa do sistema.</li>
      </UL>
      <p>Podemos suspender contas que descumpram estas regras, avisando a titular sempre que possível.</p>

      <H2>7. Propriedade intelectual</H2>
      <p>
        A marca BEAUTIFY, a logo, o visual e o software pertencem a {LEGAL.company}. O conteúdo que você cadastra (fotos, textos, serviços e dados) continua
        sendo seu. Você nos autoriza a usá-lo apenas para exibir e operar o serviço, como na sua página pública.
      </p>

      <H2>8. Disponibilidade e responsabilidade</H2>
      <p>
        Trabalhamos para manter o BEAUTIFY no ar e seguro, mas podem ocorrer interrupções por manutenção, falhas de fornecedores ou de internet. Recomendamos
        baixar seus dados periodicamente. Respondemos pelos danos que causarmos nos termos da lei, inclusive do Código de Defesa do Consumidor quando ele se
        aplicar, e não respondemos por danos causados por uso indevido da conta, por decisões de cada profissional ou por serviços de terceiros que você
        escolher usar, como o seu WhatsApp.
      </p>

      <H2>9. Mudanças nestes Termos</H2>
      <p>
        Se mudarmos estes Termos, avisaremos dentro do sistema antes de a mudança valer. Se a mudança for relevante, pediremos um novo aceite. Você pode
        excluir a conta se não concordar.
      </p>

      <H2>10. Lei e foro</H2>
      <p>
        Aplica-se a lei brasileira. Quando houver relação de consumo, vale o foro do seu domicílio. Nos demais casos, fica eleito o foro de {LEGAL.forum}.
      </p>

      <H2>11. Contato</H2>
      <p>
        Dúvidas, pedidos e reclamações: <Mail />.
      </p>
    </LegalLayout>
  )
}

export function PrivacyPage() {
  return (
    <LegalLayout title="Política de Privacidade">
      <p>
        Esta Política explica, em linguagem simples, quais dados pessoais o <strong>{LEGAL.product}</strong> trata, para quê, com quem compartilha, por quanto
        tempo guarda e como você exerce seus direitos, conforme a Lei Geral de Proteção de Dados (LGPD, Lei nº 13.709/2018).
      </p>

      <H2>1. Quem é responsável</H2>
      <UL>
        <li>
          <strong>Dados das profissionais que usam o BEAUTIFY</strong> (conta e negócio): a controladora é <strong>{companyLine()}</strong>.
        </li>
        <li>
          <strong>Dados das clientes das profissionais</strong> (cadastradas por elas ou que agendam na página pública): a controladora é a{' '}
          <strong>profissional ou o negócio</strong> responsável pela página. Nós atuamos como operadores, seguindo as instruções dela.
        </li>
        <li>
          Canal de privacidade: <Mail />.
        </li>
      </UL>

      <H2>2. Quais dados tratamos</H2>
      <p>
        <strong>Da profissional (conta):</strong> nome, e-mail, telefone/WhatsApp, senha (guardada de forma cifrada pelo provedor de autenticação), nome
        do negócio, cidade, endereço, descrição, logo, especialidades, serviços, preços e horários de atendimento.
      </p>
      <p>
        <strong>Das clientes, inseridos pela profissional:</strong> nome, telefone, e-mail e data de nascimento (opcionais), preferências de dia e
        período, autorização de contato, observações, histórico de agendamentos, fichas técnicas do procedimento, pagamentos, pontos de fidelidade e
        avaliações.
      </p>
      <p>
        <strong>Das clientes, na página pública de agendamento:</strong> nome, telefone, serviço, data e horário escolhidos e a autorização de contato pelo
        WhatsApp.
      </p>
      <p>
        <strong>Dados técnicos:</strong> endereço IP, data e hora de acesso e tipo de navegador, quando a profissional entra na conta; e o registro do aceite
        destes documentos (versão, data e hora).
      </p>
      <p>
        Não pedimos dados sensíveis, como dados de saúde, origem racial, religião ou biometria. Orientamos as profissionais a não registrar informações de
        saúde nas observações sem o consentimento específico da cliente.
      </p>

      <H2>3. Para que usamos e com qual base legal</H2>
      <UL>
        <li>
          <strong>Criar e manter a conta e oferecer as funções do sistema</strong>: execução do contrato (LGPD, art. 7º, V).
        </li>
        <li>
          <strong>Receber agendamentos pela página pública</strong>: procedimentos preliminares ao atendimento, a pedido da própria cliente (art. 7º, V).
        </li>
        <li>
          <strong>Contato pelo WhatsApp sobre o atendimento</strong>: consentimento da cliente (art. 7º, I), que pode ser retirado a qualquer momento junto à
          profissional.
        </li>
        <li>
          <strong>Guardar registros de acesso por 6 meses</strong>: obrigação legal do Marco Civil da Internet (Lei nº 12.965/2014, art. 15) (art. 7º, II).
        </li>
        <li>
          <strong>Guardar a prova do aceite destes documentos</strong>: exercício regular de direitos e cumprimento do dever de comprovar o aceite (art. 7º,
          VI e art. 8º, §2º).
        </li>
        <li>
          <strong>Segurança, prevenção a fraudes e melhoria do sistema</strong>: legítimo interesse (art. 7º, IX), sempre respeitando seus direitos e sem
          publicidade direcionada.
        </li>
      </UL>

      <H2>4. Com quem compartilhamos</H2>
      <p>Não vendemos nem alugamos dados pessoais. Compartilhamos apenas com fornecedores necessários para o BEAUTIFY funcionar:</p>
      <UL>
        <li>
          <strong>Supabase</strong> (banco de dados e login): os dados ficam em servidores na região de São Paulo, Brasil. A empresa é dos Estados Unidos e
          pode ter acesso técnico para suporte e segurança.
        </li>
        <li>
          <strong>Vercel</strong> (hospedagem do site): entrega as páginas do sistema e pode processar dados técnicos, como o endereço IP, em servidores fora
          do Brasil.
        </li>
        <li>
          <strong>WhatsApp (Meta)</strong>: somente quando a profissional decide abrir uma conversa pelo próprio WhatsApp. O BEAUTIFY não envia mensagens
          automáticas.
        </li>
        <li>
          <strong>Autoridades públicas</strong>: quando houver ordem judicial ou obrigação legal.
        </li>
      </UL>
      <p>
        Quando há envio de dados para fora do Brasil, ele acontece para cumprir o contrato com você e com as garantias contratuais de proteção de dados
        desses fornecedores, nos termos do art. 33 da LGPD.
      </p>

      <H2>5. Por quanto tempo guardamos</H2>
      <UL>
        <li>Dados da conta e do negócio: enquanto a conta existir. Ao excluir a conta, apagamos na hora o negócio e todos os registros dele.</li>
        <li>Registros de acesso (IP, data e hora): pelo menos 6 meses, como exige o Marco Civil da Internet. Depois disso, são apagados.</li>
        <li>Prova do aceite destes documentos: pelo prazo em que possa ser necessária para defesa em processos (até 5 anos).</li>
        <li>Cópias de segurança dos fornecedores: são apagadas no ciclo normal de substituição dessas cópias.</li>
      </UL>

      <H2>6. Seus direitos</H2>
      <p>Pela LGPD (art. 18), você pode pedir a qualquer momento:</p>
      <UL>
        <li>confirmação de que tratamos seus dados e acesso a eles;</li>
        <li>correção de dados incompletos, errados ou desatualizados;</li>
        <li>anonimização, bloqueio ou eliminação de dados desnecessários ou tratados em desacordo com a lei;</li>
        <li>portabilidade dos dados;</li>
        <li>eliminação dos dados tratados com base no consentimento e informação sobre o que acontece se você não der o consentimento;</li>
        <li>informação sobre com quem compartilhamos seus dados;</li>
        <li>revogação do consentimento.</li>
      </UL>
      <p>
        <strong>Profissionais</strong> podem baixar os dados e excluir a conta direto no sistema, em “Privacidade e dados”. Para os outros pedidos, escreva
        para <Mail />. Respondemos em até 15 dias.
      </p>
      <p>
        <strong>Clientes das profissionais</strong> devem fazer o pedido primeiro à profissional que atendeu, que é a responsável pelos dados. Se não
        conseguir, escreva para nós, que ajudamos a encaminhar.
      </p>
      <p>
        Você também pode reclamar à Autoridade Nacional de Proteção de Dados (ANPD), em{' '}
        <a className="text-rose underline" href="https://www.gov.br/anpd" target="_blank" rel="noreferrer">
          gov.br/anpd
        </a>
        .
      </p>

      <H2>7. Segurança</H2>
      <UL>
        <li>Conexão protegida (HTTPS) em todas as páginas.</li>
        <li>Senhas cifradas pelo provedor de autenticação. Nós nunca vemos a sua senha.</li>
        <li>Cada conta só acessa os próprios dados, por regras aplicadas dentro do banco de dados.</li>
        <li>A página pública mostra apenas o catálogo e os horários ocupados, nunca dados de outras clientes.</li>
      </UL>
      <p>
        Se ocorrer um incidente de segurança que possa trazer risco ou dano relevante, avisaremos as pessoas afetadas e a ANPD nos prazos da Resolução
        CD/ANPD nº 15/2024.
      </p>

      <H2>8. Crianças e adolescentes</H2>
      <p>
        As contas do BEAUTIFY são só para maiores de 18 anos. Se uma profissional atender menores de idade, ela é responsável por obter o consentimento de um
        dos pais ou do responsável antes de cadastrar os dados (LGPD, art. 14).
      </p>

      <H2>9. Cookies</H2>
      <p>
        Usamos apenas o armazenamento essencial para manter você conectada e lembrar avisos. Não usamos cookies de publicidade nem de rastreamento. Veja a{' '}
        <Link to="/cookies" className="text-rose underline">
          Política de Cookies
        </Link>
        .
      </p>

      <H2>10. Mudanças nesta Política</H2>
      <p>
        Se mudarmos esta Política, avisaremos no sistema. Mudanças relevantes, como novas finalidades ou novos compartilhamentos, serão informadas antes de
        valer e, quando necessário, pediremos um novo aceite.
      </p>
    </LegalLayout>
  )
}

export function CookiesPage() {
  const clearNotice = () => {
    try {
      localStorage.removeItem(COOKIE_NOTICE_KEY)
    } catch {
      /* navegador sem armazenamento: nada a limpar */
    }
    window.location.reload()
  }

  return (
    <LegalLayout title="Política de Cookies">
      <p>
        Cookies e tecnologias parecidas (como o armazenamento local do navegador) são pequenos arquivos guardados no seu aparelho. Esta Política explica
        quais o <strong>{LEGAL.product}</strong> usa, seguindo o Guia Orientativo de Cookies da ANPD.
      </p>

      <H2>1. O que usamos</H2>
      <p>
        Usamos <strong>apenas itens estritamente necessários</strong>, sem os quais o sistema não funciona. Por isso, eles não dependem de consentimento,
        mas são informados aqui com transparência.
      </p>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[520px] border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-blush text-ink/60">
              <th className="py-2 pr-4 font-medium">Nome</th>
              <th className="py-2 pr-4 font-medium">Para que serve</th>
              <th className="py-2 pr-4 font-medium">Tipo</th>
              <th className="py-2 font-medium">Duração</th>
            </tr>
          </thead>
          <tbody className="align-top">
            <tr className="border-b border-blush/60">
              <td className="py-2 pr-4 font-mono text-xs">sb-…-auth-token</td>
              <td className="py-2 pr-4">Mantém a profissional conectada à conta (login).</td>
              <td className="py-2 pr-4">Essencial · armazenamento local</td>
              <td className="py-2">Até sair da conta</td>
            </tr>
            <tr>
              <td className="py-2 pr-4 font-mono text-xs">{COOKIE_NOTICE_KEY}</td>
              <td className="py-2 pr-4">Lembra que você já viu o aviso de cookies.</td>
              <td className="py-2 pr-4">Essencial · armazenamento local</td>
              <td className="py-2">Até você limpar o navegador</td>
            </tr>
          </tbody>
        </table>
      </div>

      <H2>2. O que não usamos</H2>
      <UL>
        <li>Cookies de publicidade, de redes sociais ou de rastreamento entre sites.</li>
        <li>Ferramentas de análise de navegação (como Google Analytics).</li>
        <li>Fontes carregadas de servidores de terceiros: as fontes do sistema são servidas pelo próprio BEAUTIFY.</li>
      </UL>
      <p>
        Se um dia passarmos a usar cookies que não sejam essenciais, eles virão desligados e só serão ativados se você aceitar, com as opções de aceitar e
        recusar no mesmo destaque.
      </p>

      <H2>3. Como apagar</H2>
      <p>
        Você pode apagar esses itens nas configurações do navegador. Ao apagar o login, será preciso entrar de novo. Para ver o aviso de cookies outra vez,{' '}
        <button type="button" onClick={clearNotice} className="text-rose underline">
          clique aqui
        </button>
        .
      </p>

      <H2>4. Contato</H2>
      <p>
        Dúvidas: <Mail />.
      </p>
    </LegalLayout>
  )
}

/** Versões aceitas pela profissional logada (para a tela "Privacidade e dados"). */
export async function fetchMyConsents() {
  const { data, error } = await supabase.from('consents').select('document, version, accepted_at').order('accepted_at', { ascending: false })
  if (error) throw error
  return data as { document: 'termos' | 'privacidade'; version: string; accepted_at: string }[]
}
