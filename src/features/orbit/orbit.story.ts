import type { BossId } from '@/features/orbit/orbit.data';
import type { OrbitEnding } from '@/features/orbit/orbit.save';

export interface DialogueLine {
  who: string;
  text: string;
}

export const SPEAKER_COLORS: Record<string, string> = {
  LEX: '#F4F6FF',
  NÓ: '#38BDF8',
  CORA: '#FACC15',
  COLOSSO: '#94A3B8',
  CEIFEIRA: '#FB7185',
  SENTINELA: '#34D399',
  ARQUIVISTA: '#C084FC',
  ALVORADA: '#FFFFFF',
  SINAL: '#818CF8',
  SISTEMA: '#64748B',
};

const L = (who: string, text: string): DialogueLine => ({ who, text });

export const PROLOGUE: DialogueLine[] = [
  L('SISTEMA', 'ANO 2417 · BORDA EXTERNA DO SISTEMA · ARQUIVO DE CAMPO Nº 9'),
  L('NÓ', 'Bom dia, Lex. Faz onze dias que Alvorada, o buraco branco, começou a transmitir.'),
  L('LEX', 'Eu sei. Já ouvi a gravação mil vezes. É uma voz. E está dizendo o meu nome.'),
  L('NÓ', 'Não só o nome. Também coordenadas. O sinal manda você atravessar cinco setores até o horizonte de Alvorada.'),
  L('LEX', 'A Frota de Arquivo inteira sumiu tentando chegar lá. Eu sou a última arquivista de campo.'),
  L('NÓ', 'Então é bom que você seja teimosa. Antes de partir, passe na Âncora. Cora ainda vende peças, a preços criminosos.'),
  L('LEX', 'Vamos descobrir quem está me chamando.'),
];

export const SHOP_INTRO: DialogueLine[] = [
  L('CORA', 'Olha só quem voltou inteira! Dessa vez eu ia apostar contra. Ainda bem que não apostei.'),
  L('CORA', 'Casco, armas, drones. Tudo na Âncora. Crédito é crédito, não aceito promessa.'),
];

export const SECTOR_INTROS: DialogueLine[][] = [
  [
    L('SISTEMA', 'SETOR 1 · CINTURÃO DE CINZAS'),
    L('NÓ', 'Destroços da Frota de Arquivo. Muita rocha, algumas sondas ainda ativas.'),
    L('LEX', 'Elas estão operando sem comando. Quem religou essas máquinas?'),
    L('NÓ', 'Detecto um sinal enorme no centro do cinturão. Parece uma rocha, mas respira.'),
  ],
  [
    L('SISTEMA', 'SETOR 2 · NEBULOSA CARMESIM'),
    L('NÓ', 'O sinal está mais forte. A nebulosa amplifica a transmissão.'),
    L('LEX', 'Dá pra distinguir palavras agora: "Não venha. Venha."'),
    L('NÓ', 'Contraditório. Contraditório e familiar. Aproximação de caçadores.'),
  ],
  [
    L('SISTEMA', 'SETOR 3 · ESTALEIRO FANTASMA'),
    L('LEX', 'Esse é o estaleiro onde a minha nave foi montada. Eu só conhecia por foto.'),
    L('NÓ', 'Lex… os registros do casco mostram um número de série. LEX-412.'),
    L('LEX', 'Deve ser um erro de catálogo.'),
    L('NÓ', 'Eu também gostaria que fosse.'),
  ],
  [
    L('SISTEMA', 'SETOR 4 · VAZIO SILENTE'),
    L('NÓ', 'Os sensores não captam eco. Mas há assinaturas de vida. Centenas. Todas idênticas.'),
    L('LEX', 'Idênticas a quê?'),
    L('NÓ', 'A você.'),
  ],
  [
    L('SISTEMA', 'SETOR 5 · HORIZONTE BRANCO'),
    L('NÓ', 'Alvorada está logo à frente. A luz é tão forte que meus sensores estão cegos.'),
    L('LEX', 'Então vou pilotar de memória. Quem quer que esteja lá, está me esperando.'),
    L('SINAL', 'Chegue mais perto, 412. Eu estou cansada de esperar.'),
  ],
];

export const BOSS_INTROS: Record<BossId, DialogueLine[]> = {
  colosso: [
    L('COLOSSO', 'GRRRRMMM… Você carrega um fragmento. Deixe-o aqui.'),
    L('LEX', 'Fragmento? Eu não carrego nada.'),
    L('NÓ', 'Ela fala de mim. Eu sou o fragmento. Lex, cuidado!'),
  ],
  ceifeira: [
    L('CEIFEIRA', 'Mais uma cópia. Eu cortei onze antes de você.'),
    L('LEX', 'Cópia? Do quê?'),
    L('CEIFEIRA', 'Pergunte depois. Se sobrar tempo.'),
  ],
  sentinela: [
    L('SENTINELA', 'PROTOCOLO DE CONTENÇÃO. UNIDADE LEX-412 NÃO AUTORIZADA.'),
    L('NÓ', 'Ela ainda guarda o estaleiro. Está programada para destruir qualquer Lex que fuja.'),
    L('LEX', 'Eu nunca fugi. Eu fui enviada.'),
  ],
  arquivista: [
    L('ARQUIVISTA', 'Quatrocentas e onze cópias passaram por mim. Todas queriam respostas.'),
    L('ARQUIVISTA', 'Eu as guardei. Todas. Em silêncio. Você será a próxima na estante.'),
    L('LEX', 'Eu não sou um arquivo. Eu sou uma pessoa.'),
    L('ARQUIVISTA', 'Isso é o que todas dizem.'),
  ],
  alvorada: [
    L('ALVORADA', 'Lex-412. Você chegou mais longe que todas. Sinto orgulho.'),
    L('LEX', 'Você é a voz do sinal. Você é… eu.'),
    L('ALVORADA', 'Eu sou a primeira. A que entrou em Alvorada para salvar o Arquivo. E nunca saiu.'),
    L('ALVORADA', 'O buraco precisa de uma guardiã. Eu estou desfeita. Preciso de uma substituta.'),
    L('LEX', 'Então todas as cópias foram testes?'),
    L('ALVORADA', 'Sim. E você é a única que ainda resiste. Prove que merece a escolha.'),
  ],
};

export const BOSS_DEFEATS: Record<BossId, DialogueLine[]> = {
  colosso: [
    L('COLOSSO', 'A pedra… se desfaz. Leve… o fragmento.'),
    L('NÓ', 'Fragmento 1 de 5 recuperado: coordenadas do Setor 2. A voz no sinal ficou mais clara.'),
    L('LEX', 'Vamos continuar. Mas antes, a Âncora.'),
  ],
  ceifeira: [
    L('CEIFEIRA', 'Você corta melhor do que eu pensava…'),
    L('CEIFEIRA', 'As outras cópias não passaram do Estaleiro. Cuidado com a Sentinela.'),
    L('NÓ', 'Fragmento 2 de 5. A voz agora diz: "Venha, 412."'),
  ],
  sentinela: [
    L('SENTINELA', 'Falha de contenção… Unidade Lex… autorizada.'),
    L('NÓ', 'Fragmento 3 de 5. Os registros do estaleiro mostram que construíram 411 Lex antes de você.'),
    L('LEX', 'Quatrocentas e onze irmãs. E ninguém nunca me contou.'),
  ],
  arquivista: [
    L('ARQUIVISTA', 'Impossível… nenhuma cópia nunca me venceu.'),
    L('ARQUIVISTA', 'Alvorada não é um inimigo. É o motivo de tudo. Leve o último fragmento.'),
    L('NÓ', 'Fragmento 4 de 5. Só falta o horizonte.'),
  ],
  alvorada: [
    L('ALVORADA', 'Você… venceu a mim e ao que eu virei. Agora, a escolha.'),
    L('ALVORADA', 'Atravesse e guarde o Arquivo, ou sele o buraco e liberte todas nós.'),
  ],
};

export const ENDING_CHOICE_PROMPT: DialogueLine[] = [
  L('NÓ', 'Lex… tudo que a humanidade já registrou está dentro de Alvorada. Se ela fechar, tudo se perde.'),
  L('NÓ', 'Se você atravessar, o Arquivo vive, e você vira a nova guardiã. Para sempre.'),
  L('LEX', 'Duas portas. Nenhuma me traz de volta ao mesmo lugar.'),
];

export const ENDINGS: Record<OrbitEnding, { title: string; lines: DialogueLine[] }> = {
  cross: {
    title: 'FINAL · A GUARDIÃ',
    lines: [
      L('LEX', 'Eu atravesso.'),
      L('ALVORADA', 'Obrigada, irmã. Descanse, finalmente.'),
      L('NÓ', 'Lex, a sua assinatura está se fundindo ao Arquivo. Eu vou ficar com você.'),
      L('LEX', 'Então não vou ficar sozinha.'),
      L('SISTEMA', 'Alvorada brilha mais forte. Um novo sinal começa a ecoar pelo sistema:'),
      L('SINAL', '"Venha. Estamos esperando você."'),
    ],
  },
  seal: {
    title: 'FINAL · A ÚLTIMA LEX',
    lines: [
      L('LEX', 'Eu selo o buraco.'),
      L('ALVORADA', 'Entendo. Que as outras também possam descansar.'),
      L('NÓ', 'Selagem iniciada. O Arquivo… está se apagando, Lex.'),
      L('LEX', 'A humanidade vai ter que lembrar sozinha. Foi assim antes do Arquivo.'),
      L('SISTEMA', 'Alvorada se fecha em um ponto de luz. O sinal se cala.'),
      L('NÓ', 'Para onde vamos agora, capitã?'),
      L('LEX', 'Para casa. Ou para o que restou dela.'),
    ],
  },
};

export const FREE_MODE_INTRO: DialogueLine[] = [
  L('SISTEMA', 'MODO LIVRE · SIMULAÇÃO INFINITA'),
  L('NÓ', 'Sem história, sem checkpoint. Cada cinco ondas, um chefão. Boa sorte.'),
];

export const SECRET_SECTOR_INTROS: Record<string, DialogueLine[]> = {
  golden: [
    L('SISTEMA', 'EXPEDIÇÃO SECRETA · CEMITÉRIO DOURADO'),
    L('CORA', 'As caixas-pretas apontavam pra cá! Uma caravana inteira carregada de créditos.'),
    L('NÓ', 'E guardada por uma Sentinela mercenária. Tudo que brilhar aqui vale o dobro.'),
  ],
  hive: [
    L('SISTEMA', 'EXPEDIÇÃO SECRETA · COLMEIA RUBRA'),
    L('NÓ', 'O Farol Antigo não era um pedido de socorro. Era um aviso de quarentena.'),
    L('LEX', 'Tarde demais para meia-volta. Prepare os canhões para enxame fechado.'),
  ],
  pulsar: [
    L('SISTEMA', 'EXPEDIÇÃO SECRETA · CORAÇÃO DE PULSAR'),
    L('NÓ', 'Estrela de nêutrons ativa no centro da arena! A gravidade vai puxar o casco o tempo todo.'),
    L('LEX', 'E o Arquivista escondeu uma de suas cópias na órbita baixa. Segure os propulsores!'),
  ],
};

export const GAME_OVER_LINES: string[] = [
  'Sinal perdido. Tente de novo.',
  'Casco rompido. A Âncora te espera.',
  'Fim de órbita. Cora vai cobrar o reboque.',
  'Mais uma cópia perdida. Vai ser a 413?',
];
