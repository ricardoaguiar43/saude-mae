import { ChevronDown } from "lucide-react";
import { Cabecalho } from "@/components/Cabecalho";
import { AbrirSecaoDoEndereco } from "./abrir-secao";

/** Nome de botão ou campo, como aparece na tela. */
function B({ children }: { children: React.ReactNode }) {
  return <strong className="font-semibold">{children}</strong>;
}

function Lista({ children }: { children: React.ReactNode }) {
  return <ul className="list-disc space-y-1.5 pl-5">{children}</ul>;
}

type Secao = { id: string; titulo: string; conteudo: React.ReactNode };

const SECOES: Secao[] = [
  {
    id: "entrar",
    titulo: "Como entrar e sair",
    conteudo: (
      <>
        <p>
          Toque em <B>Entrar com Google</B> e escolha o e-mail que foi convidado. Só entra quem o administrador da família
          convidou (veja <a href="#mais" className="link">Mais</a>).
        </p>
        <p>
          Para sair, vá em <B>Mais</B> e toque em <B>Sair</B>, no fim da tela.
        </p>
      </>
    ),
  },
  {
    id: "barra",
    titulo: "A barra de baixo",
    conteudo: (
      <>
        <p>Os sete botões no pé da tela levam às partes principais do app:</p>
        <Lista>
          <li><B>Início</B>: o que está agendado, a última consulta, o que falta resolver e atalhos para as listas.</li>
          <li><B>Consulta</B>: todas as consultas, agendadas e já feitas, com o filtro para procurar.</li>
          <li><B>Exame</B>: os exames, agendados e já feitos.</li>
          <li><B>Novo</B> (o botão redondo do meio): registrar consulta, exame, remédio, pendência, ocorrência, condição ou médico.</li>
          <li><B>Remédio</B>: os remédios em uso e o histórico.</li>
          <li><B>Buscar</B>: procurar qualquer coisa em todo o histórico.</li>
          <li><B>Mais</B>: todas as listas, inclusive a de médicos, e as configurações.</li>
        </Lista>
        <p>
          Dentro de uma tela, o <B>Voltar</B> no alto, à esquerda, leva à tela anterior.
        </p>
      </>
    ),
  },
  {
    id: "inicio",
    titulo: "Início",
    conteudo: (
      <>
        <p>
          <B>Próximos (consultas e exames)</B> mostra as consultas e os exames agendados, do mais próximo ao mais distante. No dia de uma
          consulta aparece ao lado dela o botão <B>Gravar</B> (veja <a href="#gravar" className="link">Gravar e fotografar</a>).
        </p>
        <p>
          <B>Última consulta</B> mostra a consulta feita mais recentemente; <B>Ver todas</B> abre a lista completa (veja{" "}
          <a href="#consultas" className="link">Consultas</a>).
        </p>
        <p>
          <B>Pendências</B> mostra o que falta resolver (veja <a href="#pendencias" className="link">Pendências</a>).
        </p>
        <p>
          No fim da tela ficam os atalhos para as listas: <B>Consultas</B>, <B>Exames</B>, <B>Remédios</B>, <B>Médicos</B>,
          <B> Ocorrências</B>, <B>Condições</B> e <B>Pendências</B>.
        </p>
      </>
    ),
  },
  {
    id: "consultas",
    titulo: "Consultas",
    conteudo: (
      <>
        <p>
          O botão <B>Consulta</B> da barra de baixo mostra todas as consultas: primeiro as <B>Agendadas</B>, depois as
          <B> Realizadas</B>, da mais recente para a mais antiga. Toque numa delas para ver tudo o que foi registrado.
        </p>
        <p>Para achar uma consulta, toque em <B>Filtro</B>:</p>
        <Lista>
          <li><B>Buscar nas consultas</B>: uma palavra do que foi dito, como “tosse” ou “pressão”. Procura também nos anexos.</li>
          <li><B>Especialidade</B> e <B>Médico</B>: só as consultas daquela área ou daquele médico.</li>
          <li><B>Mostrar apenas favoritos</B>: só as consultas marcadas com a estrela.</li>
        </Lista>
        <p>
          Toque em <B>Aplicar</B>. Enquanto o filtro estiver ligado, o botão mostra <B>Filtro (ativo)</B>; para ver tudo de
          novo, toque em <B>Limpar</B>.
        </p>
      </>
    ),
  },
  {
    id: "pendencias",
    titulo: "Pendências",
    conteudo: (
      <>
        <p>
          O que a família ainda precisa fazer: uma pergunta para um médico, uma consulta a marcar, algo a comprar ou enviar.
        </p>
        <Lista>
          <li>Para anotar depressa, escreva em <B>Nova pendência…</B>, no Início, e toque em <B>Adicionar</B>.</li>
          <li>
            Toque na pendência e em <B>Editar</B> para escolher o <B>Médico</B>, pôr um <B>Prazo</B> e escrever os <B>Detalhes</B>.
          </li>
          <li>Quando resolver, toque no <B>círculo</B> ao lado dela. Se foi engano, abra <B>Ver todas</B> e toque no círculo de novo.</li>
          <li>
            Primeiro vêm as vencidas (em vermelho) e as com prazo nos próximos 30 dias, depois as sem prazo e por último as de
            prazo distante.
          </li>
          <li>
            Na consulta aparecem as pendências daquele médico: vale olhar antes de sair de casa. <B>Adicionar pendência</B>,
            ali mesmo, já liga a pendência à consulta.
          </li>
          <li>
            Quem ligou os lembretes recebe um e-mail na véspera do prazo, e o lembrete de uma consulta lista as pendências
            com o médico dela.
          </li>
        </Lista>
      </>
    ),
  },
  {
    id: "consulta",
    titulo: "Registrar uma consulta",
    conteudo: (
      <>
        <p>
          Toque em <B>Novo</B> e depois em <B>Consulta</B>. Serve tanto para uma consulta que já aconteceu quanto para uma
          que vai acontecer.
        </p>
        <Lista>
          <li><B>Data e hora</B> já vem preenchida com o momento atual; mude se for outra.</li>
          <li><B>Situação</B>: <B>Realizada</B>, <B>Agendada</B> ou <B>Cancelada</B>. Uma consulta agendada aparece em Próximos, no Início.</li>
          <li>
            <B>Médico</B>: comece a digitar o nome e escolha na lista. Se o médico ainda não existir, toque em
            <B> Cadastrar “nome”</B>.
          </li>
          <li>
            <B>Local</B>: ao escolher o médico, vem o endereço principal dele. Se houver outro, toque em <B>Usar</B> para
            trocar. Os endereços ficam no cadastro do médico, um por linha.
          </li>
          <li><B>Motivo</B>: por que a consulta foi marcada.</li>
          <li><B>Resumo</B>: o que foi dito e examinado.</li>
          <li><B>Condutas</B>: exames pedidos, mudanças de remédio, cuidados.</li>
          <li><B>Mostrar mais</B> abre os campos menos usados: se foi presencial ou teleconsulta e o retorno previsto.</li>
          <li>Se não souber o dia exato, marque <B>Data aproximada</B> (só sei o mês ou o ano).</li>
        </Lista>
        <p>
          Se o médico receitou algo, use <B>Adicionar ou alterar prescrição</B> no mesmo formulário: um remédio novo ou a
          mudança de dose de um remédio em uso. Eles ficam ligados à consulta, com a data e o médico dela.
        </p>
        <p>
          Toque em <B>Salvar</B>. A consulta abre com a caixa <B>Durante a consulta</B> no alto, pronta para gravar.
        </p>
      </>
    ),
  },
  {
    id: "gravar",
    titulo: "Gravar e fotografar durante a consulta",
    conteudo: (
      <>
        <p>
          A caixa <B>Durante a consulta</B> aparece em toda consulta. No dia da consulta ela vem no alto da tela.
        </p>
        <p className="font-medium">No Android ou no computador</p>
        <Lista>
          <li>Toque em <B>Gravar a consulta</B> e permita o uso do microfone. O relógio e a barra verde mostram que está gravando.</li>
          <li><B>Pausar</B> e <B>Retomar</B> interrompem e continuam a mesma gravação.</li>
          <li><B>Tela preta</B> escurece a tela sem parar a gravação; dois toques para voltar. Também pode apagar a tela do celular.</li>
          <li>No fim, toque em <B>Encerrar e enviar</B>. O áudio vai para os Anexos da consulta.</li>
          <li>
            Se abrir outro app e a gravação parar, ao voltar toque em <B>Continuar gravando</B>. O que já foi gravado fica
            guardado no aparelho.
          </li>
          <li>
            Se aparecer o aviso <B>Gravação não enviada neste aparelho</B> (por falta de internet, por exemplo), toque em
            <B> Enviar agora</B>.
          </li>
        </Lista>
        <p className="font-medium">No iPhone</p>
        <p>
          Grave com o app <B>Gravador</B> (Memos de Voz) do próprio iPhone. Ao final, volte à consulta e toque em
          <B> Anexar áudio</B> para escolher a gravação.
        </p>
        <p className="font-medium">Fotos</p>
        <p>
          <B>Fotografar</B> abre a câmera: bom para receitas, pedidos de exame e atestados. A foto vai para os Anexos da consulta.
        </p>
      </>
    ),
  },
  {
    id: "exames",
    titulo: "Exames",
    conteudo: (
      <>
        <p>
          Toque em <B>Exame</B>, na barra de baixo. No alto, escolha uma categoria (<B>Sangue</B>, <B>Urina</B>, <B>Imagem</B>,
          <B> Cardiológico</B>, <B>Outro</B>) ou <B>Todos</B>.
        </p>
        <p>
          Os <B>Agendados</B> vêm primeiro; depois os <B>Realizados</B>, do mais recente ao mais antigo, com a data do último em destaque.
        </p>
        <p>
          Para registrar, toque em <B>Novo</B>. O laudo em PDF ou a foto do resultado se acrescentam nos Anexos do exame.
        </p>
      </>
    ),
  },
  {
    id: "remedios",
    titulo: "Remédios",
    conteudo: (
      <>
        <p>Toque em <B>Remédio</B>, na barra de baixo. Há duas abas:</p>
        <Lista>
          <li>
            <B>Em uso</B>: o que ela toma hoje, com dose, como tomar e quem receitou. Os de uso contínuo vêm primeiro; os que
            só se tomam em certas situações (por exemplo, “se tiver enjoo”) vêm depois, em <B>Só em certas situações</B>.
          </li>
          <li><B>Histórico</B>: todos os remédios, já tomados ou em uso, com todas as doses ao longo do tempo.</li>
        </Lista>
        <p>
          <B>Alterar dose</B>, no cartão do remédio: informe a nova dose e desde quando. A prescrição anterior é encerrada
          nessa data e uma nova começa; as duas ficam no Histórico.
        </p>
        <p>
          Para um remédio novo, toque em <B>Novo</B>. Se for só para certas situações, marque <B>Condicional</B> e escreva quando tomar.
        </p>
        <p>
          Os horários e os alertas de tomar o remédio ficam em outro aplicativo; o link está em <B>Mais</B>.
        </p>
      </>
    ),
  },
  {
    id: "medicos",
    titulo: "Médicos",
    conteudo: (
      <>
        <p>
          Em <B>Mais</B>, toque em <B>Médicos</B> para ver todos. A ficha de um médico reúne as consultas com ele,
          os exames que pediu e os remédios que receitou.
        </p>
        <p>
          Abaixo de cada endereço, na ficha do médico e na consulta, toque em <B>Google Maps</B> ou <B>Waze</B> para traçar a
          rota. O lembrete por e-mail da consulta traz os mesmos dois links.
        </p>
        <p>
          A <B>estrela</B> no alto marca o médico como favorito. Para cadastrar, toque em <B>Novo</B> (ou cadastre direto no
          formulário da consulta).
        </p>
      </>
    ),
  },
  {
    id: "condicoes",
    titulo: "Condições e ocorrências",
    conteudo: (
      <>
        <Lista>
          <li><B>Condições</B>: diagnósticos e alergias, desde quando existem.</li>
          <li><B>Ocorrências</B>: fatos do dia a dia, como queda, sintoma novo, ida ao pronto-socorro, internação ou vacina.</li>
        </Lista>
        <p>
          As duas listas ficam em <B>Mais</B>; para registrar, use <B>Novo</B> na barra de baixo ou no alto da lista.
        </p>
      </>
    ),
  },
  {
    id: "ficha",
    titulo: "Dentro de um registro",
    conteudo: (
      <>
        <p>Ao abrir uma consulta, exame, remédio ou qualquer outro registro, você encontra:</p>
        <Lista>
          <li><B>Editar</B>, no alto: corrigir ou completar o que foi escrito.</li>
          <li>A <B>estrela</B> (em consultas e médicos): marcar como favorito, para achar depressa (nas consultas, pelo filtro).</li>
          <li>
            <B>Anexos</B>: fotos, PDFs e áudios ligados ao registro. Toque em <B>Anexar foto, PDF ou áudio</B> para
            acrescentar. Quando houver, <B>Transcrição</B> (do áudio) ou <B>Texto extraído</B> (do documento) mostram o texto.
            <B> Remover</B> tira o anexo.
          </li>
          <li><B>Histórico</B>: quem mudou o quê, e quando.</li>
          <li>
            <B>Excluir</B>, no fim: o registro sai das telas, mas continua guardado no histórico. O administrador pode
            <B> Restaurar</B>.
          </li>
        </Lista>
      </>
    ),
  },
  {
    id: "pesquisa",
    titulo: "Pesquisa",
    conteudo: (
      <>
        <p>
          O botão <B>Buscar</B> da barra de baixo abre a Pesquisa, que mostra tudo o que foi registrado, do mais recente ao mais antigo. No fim
          da lista, <B>Ver mais antigos</B> carrega o restante.
        </p>
        <p>
          Digite uma palavra na caixa de busca e toque na lupa. A busca olha em tudo: consultas, exames, remédios,
          ocorrências, condições, textos dos anexos, transcrições das gravações e mensagens do WhatsApp.
        </p>
        <p>
          Em <B>Filtros</B>, marque os tipos que quer ver e escolha um período (<B>De</B> e <B>Até</B>). Toque em
          <B> Aplicar</B>; <B>Limpar</B> volta a mostrar tudo.
        </p>
      </>
    ),
  },
  {
    id: "mais",
    titulo: "Mais",
    conteudo: (
      <>
        <Lista>
          <li>
            Todas as listas: <B>Consultas</B>, <B>Exames</B>, <B>Remédios</B>, <B>Médicos</B>, <B>Ocorrências</B>,
            <B> Condições</B> e <B>Pendências</B>.
          </li>
          <li>
            <B>Preferências</B>: ligue <B>Receber lembretes por e-mail</B> para ganhar um aviso na véspera de consultas,
            exames agendados e prazos de pendências.
          </li>
          <li>
            <B>Família</B> (só para o administrador): convidar alguém pelo e-mail Google, escolher se é editor (lê e
            registra) ou admin (também gerencia a família), desativar o acesso e ligar os lembretes de cada um.
          </li>
          <li>O link do aplicativo de controle da medicação.</li>
          <li><B>Sair</B>.</li>
        </Lista>
      </>
    ),
  },
  {
    id: "duvidas",
    titulo: "Dúvidas rápidas",
    conteudo: (
      <dl className="space-y-3">
        <div>
          <dt className="font-medium">Excluí um registro sem querer.</dt>
          <dd className="text-muted-foreground">Ele não se perdeu: peça ao administrador para abrir e tocar em Restaurar.</dd>
        </div>
        <div>
          <dt className="font-medium">A gravação parou no meio.</dt>
          <dd className="text-muted-foreground">
            Volte à consulta: o que foi gravado está no aparelho. Toque em Continuar gravando ou em Encerrar e enviar.
          </dd>
        </div>
        <div>
          <dt className="font-medium">Não acho uma consulta antiga.</dt>
          <dd className="text-muted-foreground">
            Use o Filtro em Consulta (por médico ou especialidade) ou o Buscar com uma palavra do que foi dito.
          </dd>
        </div>
        <div>
          <dt className="font-medium">Não sei a data exata.</dt>
          <dd className="text-muted-foreground">Ponha uma data próxima e marque Data aproximada.</dd>
        </div>
        <div>
          <dt className="font-medium">Escrevi algo errado.</dt>
          <dd className="text-muted-foreground">Abra o registro e toque em Editar. A versão anterior fica no Histórico.</dd>
        </div>
      </dl>
    ),
  },
];

export default function AjudaPage() {
  return (
    <>
      <Cabecalho titulo="Ajuda" voltar="/mais" subtitulo="Como usar o app, tela por tela." />
      <AbrirSecaoDoEndereco />
      <div className="space-y-6">
        <nav aria-label="Assuntos" className="rounded-xl border bg-background p-4">
          <p className="mb-2 text-sm text-muted-foreground">Toque num assunto para abrir:</p>
          <ol className="grid gap-x-4 gap-y-1.5 text-sm sm:grid-cols-2">
            {SECOES.map((s) => (
              <li key={s.id}>
                <a href={`#${s.id}`} className="link">{s.titulo}</a>
              </li>
            ))}
          </ol>
        </nav>

        <div className="space-y-3">
          {SECOES.map((s) => (
            <details key={s.id} id={s.id} className="group scroll-mt-18 rounded-xl border bg-background md:scroll-mt-30">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 font-medium [&::-webkit-details-marker]:hidden">
                {s.titulo}
                <ChevronDown className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180" aria-hidden />
              </summary>
              <div className="space-y-3 border-t px-4 py-4 text-[15px] leading-relaxed">{s.conteudo}</div>
            </details>
          ))}
        </div>
      </div>
    </>
  );
}
