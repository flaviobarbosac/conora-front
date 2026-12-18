export type ReleaseNote = {
  version: string
  date: string
  items: readonly string[]
}

/** Newest first. Add the next published version at the top. */
export const RELEASE_NOTES: readonly ReleaseNote[] = [
  {
    version: '26.134',
    date: '18/12/2026',
    items: [
      'Em Cadastro, Membros, o convite por e-mail e o QR code ficam liberados no plano Família anual e no Duo.',
    ],
  },
  {
    version: '26.133',
    date: '18/12/2026',
    items: ['otimização de layout', 'melhorias no processo de onboard'],
  },
  {
    version: '26.132',
    date: '17/12/2026',
    items: [
      'No primeiro acesso, se o vídeo de boas-vindas não começar sozinho, aparece o botão Tocar para dar o play.',
      'No menu do perfil, Onboarding abre de novo a apresentação inicial.',
      'Em Registro Mensal, na importação de extrato, o PDF do Sicoob passa a ser lido. Se o arquivo for de um modelo ainda não conhecido, a tela avisa para falar com o suporte.',
      'Na página da live, dá para confirmar a vaga e ver as perguntas frequentes e os depoimentos.',
      'No celular Android, o aviso do Conora tenta de novo se o aparelho não registrar de primeira.',
    ],
  },
  {
    version: '26.131',
    date: '14/12/2026',
    items: [
      'Os cálculos do mês, do orçamento e do Raio-X ficaram mais precisos.',
      'No cadastro, a confirmação por WhatsApp pede o código de 6 dígitos que chegou na mensagem. O e-mail continua com o link.',
      'No primeiro acesso pelo site, o passo de avisos no celular não aparece. No celular, esse passo pode ser pulado.',
      'Se a confirmação do cadastro não chegar porque a caixa de e-mail está cheia, mesmo quando o aviso só aparece depois, o Conora mostra o aviso e oferece enviar pelo WhatsApp.',
    ],
  },
  {
    version: '26.130',
    date: '14/12/2026',
    items: [
      'No cadastro, dá para escolher se a confirmação da conta chega por e-mail ou por WhatsApp. O e-mail já vem marcado. O número do WhatsApp só aparece quando essa opção é escolhida, e precisa do DDD.',
      'Se a confirmação não sair porque a caixa de e-mail está cheia, o Conora avisa e oferece enviar pelo WhatsApp.',
      'O link para criar a conta vale 7 dias.',
      'Em Criar conta, Recuperar senha fica na tela.',
      'Em Entrar, Recuperar conta pede o CPF ou o e-mail e envia o link para definir uma senha nova.',
      'Depois do pedido, a tela mostra para qual e-mail o link foi enviado.',
    ],
  },
  {
    version: '26.128',
    date: '13/12/2026',
    items: [
      'No fim do primeiro acesso, o Conora explica o que chega no celular e pede permissão para avisar. Quem já usa e ainda não autorizou vê essa tela uma vez.',
      'Em Configurações, Comunicação: horário do lembrete diário, interruptores de lembrete, resumos, dicas e novidades, Recomeçar do zero e Ativar avisos neste aparelho.',
      'O Conora passa te informar no ritmo do dia a dia: lembrete, dicas, conta fixa dois dias antes, atenção no orçamento e família quando alguém lança um gasto ou fecha uma meta. As mensagens não mostram valores da sua vida.',
      'Na jornada, a pergunta de como você controlava antes (planilha, outro app ou nada) fica gravada. Planilha ou outro app abre Categorias para revisar os nomes.',
      'No cadastro, se o e-mail tiver um domínio digitado errado, o Conora sugere a correção.',
    ],
  },
  {
    version: '26.127',
    date: '13/12/2026',
    items: [
      'No fim do primeiro acesso, o Conora explica o que chega no celular e pede permissão para avisar. Quem já usa e ainda não autorizou vê essa tela uma vez.',
      'Em Configurações, Comunicação: horário do lembrete diário, interruptores de lembrete, resumos, dicas e novidades, e o botão Recomeçar do zero.',
      'No celular, o lembrete do horário escolhido traz atalhos: não gastei nada hoje, lançar agora e, se o horário for até 18h, lembrar mais tarde.',
      'O Conora passa a avisar no ritmo do dia a dia: lembrete, dicas dos primeiros 30 dias, conta fixa dois dias antes, atenção no orçamento, família quando alguém lança um gasto ou fecha uma meta, e convite a assinar no meio e no fim do teste. As mensagens não mostram valores da sua vida.',
      'Na jornada, a pergunta de como você controlava antes (planilha, outro app ou nada) fica gravada. Planilha ou outro app abre Categorias para revisar os nomes.',
      'No cadastro, se o e-mail tiver um domínio digitado errado, o Conora sugere a correção.',
    ],
  },
  {
    version: '26.126',
    date: '10/12/2026',
    items: [
      'No menu, Lançamentos agora se chama Registro Mensal. Fica abaixo de Início e antes do Raio-X. Na tela, o botão de novo lançamento agora diz Novo.',
      'Na Central de ajuda, os textos seguem o nome Registro Mensal.',
      'No Raio-X, o gastável e o saldo do mês começam com o saldo final do mês anterior, quando ele já foi fechado. Esse valor aparece como saldo inicial.',
      'Em Fechar mês, o resumo mostra Renda, Despesas e Resultado separados. Saiu o quadro de Orçamento desse resumo.',
      'Ao reabrir um mês fechado, a data de fechamento some. Quando ele for fechado de novo, a data nova é gravada.',
      'Em Mais, a lista do mês mostra todos os registros, com categoria principal e subcategoria. Os valores têm duas casas decimais, e a planilha exportada traz a mesma lista.',
    ],
  },
  {
    version: '26.125',
    date: '09/12/2026',
    items: [
      'No perfil, Seus feedbacks abre a conversa. Dá para ver a pergunta e cada retorno, com o dia e a hora.',
      'Na conversa, aparece quando a mensagem foi lida e quando ela foi respondida.',
      'Quando chega um retorno, o Conora avisa no celular, com o nome e a cara do app, e abre essa conversa. O texto completo também chega por e-mail.',
      'No Raio-X, Período e filtros fica fechado numa linha. Com o celular deitado, o gastável e o saldo do mês ficam lado a lado.',
    ],
  },
  {
    version: '26.124',
    date: '07/12/2026',
    items: [
      'Em Configurações, Ritmo, dá para ligar a faixa de gastos no Início. Ela mostra o percentual das categorias e fica visível o tempo todo. Toque na categoria abre ela no Raio-X. Nasce desligada.',
      'No Raio-X, o toque nas dívidas de uma categoria abre o que ainda está em aberto, com os pagamentos. O saldo do mês passa a contar essas dívidas.',
      'Ao apagar um lançamento que pagou uma dívida, esse pagamento sai da dívida.',
      'Em Mais, o resumo do mês lista os lançamentos, com data e categoria. A planilha exportada sai com números e datas em português.',
      'Em Patrimônio, com o mês fechado, teto e reserva desse mês não podem ser alterados.',
      'Em Projetos de vida, o início do rateio pode ficar em um mês anterior que ainda esteja aberto.',
    ],
  },
  {
    version: '26.123',
    date: '05/12/2026',
    items: [
      'No Início, ao falar com o Ian ou a Clara, em Ouvir dá para escolher Desligado, Ao tocar ou Sempre. Em Responder, Falando ou Por escrito.',
      'No celular, ao fechar o mês dentro do orçamento ou ao confirmar a assinatura, o Conora pode pedir uma avaliação na loja.',
      'No iPhone, o Conora aparece em português.',
      'No Plano, saíram as menções a cartão de crédito e a frase das quatro categorias grátis.',
    ],
  },
  {
    version: '26.122',
    date: '04/12/2026',
    items: [
      'Na Central de ajuda, saíram as mensagens de gráfico de pizza, limite de cartão, conta de destino, Insert e o toque no meio do Raio-X. O vídeo de visão geral deixa claro que o lançamento é por foto ou no lápis.',
    ],
  },
  {
    version: '26.121',
    date: '04/12/2026',
    items: [
      'Ao fotografar um comprovante, o lançamento espera a leitura. Fornecedor, valor e data entram quando a foto volta, em vez do nome do arquivo e da data de hoje.',
    ],
  },
  {
    version: '26.120',
    date: '04/12/2026',
    items: [
      'A leitura de fotos de recibos e comprovantes ficou mais confiável: fotos grandes, do iPhone (HEIC) e em PDF são lidas e o lançamento sai com fornecedor, CNPJ, valor e data.',
      'Se a leitura não for possível naquele momento, o Conora avisa com clareza em vez de pedir outra foto.',
    ],
  },
  {
    version: '26.119',
    date: '02/12/2026',
    items: [
      'No iPhone e no Android, os vídeos da Central de ajuda e do primeiro acesso voltam a abrir dentro do Conora.',
    ],
  },
  {
    version: '26.118',
    date: '01/12/2026',
    items: [
      'No primeiro acesso, o vídeo de boas-vindas e o de instruções abrem dentro do Conora.',
      'Na Central de ajuda, a Visão geral e os tutoriais de Dívidas, WhatsApp e Convidar para o grupo abrem em vídeo dentro do app.',
      'Na Central de ajuda, os assuntos ficam em ordem mais clara, com busca e atalho de vídeo nos temas que têm tutorial.',
    ],
  },
  {
    version: '26.117',
    date: '02/12/2026',
    items: [
      'No iPhone, a extensão de compartilhar volta a funcionar: na Galeria, abra Compartilhar e escolha o Conora.',
      'Na Central de ajuda, a seção Visão geral traz o vídeo do Ian e da Clara.',
      'No primeiro acesso, o cadastro abre um passo de cada vez, com a logo do Conora na boas-vindas. Não precisa cadastrar conta bancária nessa hora.',
      'No Raio-X, ao marcar Só vazamento, Dívidas ou Sem lançamento, as categorias da árvore abrem todas de uma vez.',
    ],
  },
  {
    version: '26.114',
    date: '01/12/2026',
    items: [
      'No primeiro acesso, o cadastro abre um passo de cada vez, com a logo do Conora na boas-vindas. Não precisa cadastrar conta bancária nessa hora.',
      'Na Central de ajuda, a seção Visão geral traz o vídeo de cerca de cinco minutos com o Ian e a Clara. O atalho fica logo depois de Começar.',
      'No Raio-X, ao marcar Só vazamento, Dívidas ou Sem lançamento, as categorias da árvore abrem todas de uma vez.',
    ],
  },
  {
    version: '26.113',
    date: '30/11/2026',
    items: [
      'Ao entrar de novo, quem ainda não viu o vídeo de boas-vindas assiste esse vídeo uma vez. O cadastro não precisa ser refeito.',
      'Em Configurações, abra Ritmo. Em Comunicação, você autoriza os e-mails e as mensagens pelo WhatsApp.',
      'No celular, o link conora.com.br/app abre o Conora.',
    ],
  },
  {
    version: '26.110',
    date: '30/11/2026',
    items: [
      'Em Projetos de vida, ao registrar um pagamento, o valor entra no orçamento e também no patrimônio.',
      'No Raio-X, o saldo com que o mês terminou passa a ser o saldo inicial do mês seguinte.',
      'Em Membros, dá para convidar outra pessoa para cuidar da edição do orçamento. Ela aceita pelo e-mail ou pelo QR. Até ela aceitar, nada muda. A assinatura continua com quem paga.',
      'Ajustamos um detalhe interno da assinatura pela loja. A tela do plano continua igual.',
      'Liberamos a publicação que estava travada porque o sistema local estava aberto.',
    ],
  },
  {
    version: '26.108',
    date: '18/11/2026',
    items: [
      'Aprimoração de layout em telas do app.',
    ],
  },
  {
    version: '26.107',
    date: '18/11/2026',
    items: [
      'No menu, abra Raio-X. Em Projetos de vida, abaixo dos prazos, aparece a Reserva de emergência com o saldo e quantos meses de essenciais ela cobre.',
      'No celular, o Conora pode avisar por notificação quando o mês fecha com pendências ou quando algo precisa da sua atenção.',
      'No menu, abra o mês. Antes de fechar, a leitura do mês vem em texto simples, no mesmo tom da conversa.',
      'Em Lançamentos, ao quitar dívidas, um valor pode ser dividido em sequência entre mais de uma dívida.',
      'No Raio-X, os filtros do mês e do escopo ficam mais claros para você achar o que procura.',
    ],
  },
  {
    version: '26.106',
    date: '18/11/2026',
    items: [
      'No começo, no passo Vídeo rápido, o vídeo passa no próprio Conora e começa sozinho. Para ver de novo, abra o menu do perfil e toque em Onboarding.',
    ],
  },
  {
    version: '26.105',
    date: '18/11/2026',
    items: [
      'Abra o menu, toque em Cadastros e depois em Retrospectiva, o último item, abaixo de Membros. Ali está o resumo do ano.',
      'Em Configurações, abra Compartilhar mês. O campo do mês está menor e continua mostrando o mês e o ano.',
      'Em Configurações, abra Ritmo. Os campos de meses da reserva, dia de fechamento e alerta de atenção ficaram menores.',
      'Em Configurações, abra WhatsApp. A lista de rascunhos para confirmar não aparece mais.',
    ],
  },
  {
    version: '26.103',
    date: '17/11/2026',
    items: [
      'Compartilhar um mês para o acompanhamento da análise financeira do consultor.',
      'Em Configurações, abra Compartilhar mês. Escolha o mês, toque em Adicionar mês e depois em Compartilhar meses. O mês fica na lista. Para tirar, confirme na lixeira.',
      'Quem acompanha escolhe esse mês e vê o Raio-X, o orçamento e os lançamentos daquele período.',
    ],
  },
  {
    version: '26.100',
    date: '16/11/2026',
    items: [
      'Você escolhe um mês e o consultor trabalha só nele. O que ele lança continua na sua conta, com o nome de quem fez.',
      'Dá para ver os meses compartilhados e entrar naquele mês. A degustação pode ser estendida, e o acesso liberado por um prazo ou sem data para acabar.',
      'A foto do boleto ou do cupom vira lançamento quando aparecem o CNPJ, quem recebeu, a data e o valor. Se faltar algo, você completa na hora ou manda uma foto mais nítida.',
      'O WhatsApp abre com a mensagem pronta. Você envia e o número fica ligado a esta conta. O código vale uma vez.',
      'São 7 dias com o Conora inteiro. Duo e Família entram quando você assina.',
      'Individual por 29,90 ao mês ou 299 ao ano. Duo por 39,90 ou 399. Família por 49,90 ou 499. No anual, dois meses saem de graça.',
      'O que muda em cada versão fica neste histórico: no menu do perfil, em Configurações e no número da versão.',
    ],
  },
]

export function latestRelease(): ReleaseNote {
  return RELEASE_NOTES[0]
}
