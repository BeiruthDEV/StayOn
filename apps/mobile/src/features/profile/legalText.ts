/** Textos de privacidade, termos e licenças, em seções curtas. */
export type LegalDocument = {
  title: string;
  updated?: string;
  sections: readonly { heading: string; body: string }[];
};

const UPDATED = '23 de dezembro de 2026';

export function privacy(web: boolean): LegalDocument {
  return {
    title: 'Política de privacidade',
    updated: UPDATED,
    sections: [
      {
        heading: 'Em resumo',
        body: 'O StayOn não tem conta, não tem anúncios e não envia seus registros para nós. Tudo o que você cria fica neste aparelho.',
      },
      {
        heading: 'O que fica guardado',
        body: 'Nome, foto, áreas de foco, tarefas, hábitos, rotina, agenda, datas, histórico de foco, reflexões, apps escolhidos para bloquear e suas preferências.',
      },
      {
        heading: 'Como é protegido',
        body: web
          ? 'Os registros são gravados cifrados, mas na versão web a chave fica neste navegador. Limpar os dados do site ou usar uma janela privada pode apagar o histórico. Quem usar este navegador pode ver os registros.'
          : 'Os registros são cifrados e a chave fica no cofre do sistema. Eles não entram no backup do Android. Quem usar este aparelho desbloqueado pode ver os registros.',
      },
      {
        heading: 'Bloqueio de apps',
        body: 'Só no Android e só se você permitir. O serviço de acessibilidade recebe o nome do app que acabou de abrir, para barrar os que você escolheu. Ele não lê o conteúdo da tela nem o que você digita. A lista de apps instalados serve apenas para você escolher e não sai do aparelho.',
      },
      {
        heading: 'Fotos e arquivos',
        body: 'O app usa somente a foto ou o arquivo que você escolher, e lê tudo no próprio aparelho.',
      },
      {
        heading: 'O que usa a internet',
        body: 'Ao consultar feriados, o StayOn envia o ano à BrasilAPI. Como qualquer servidor, ela recebe também o seu endereço de rede.' + (web ? ' O servidor que hospeda o site também pode registrar o acesso.' : ''),
      },
      {
        heading: 'Seus direitos',
        body: 'Você vê e altera seus registros no próprio app. Para apagar tudo, use "Apagar todos os dados" no Perfil. Desinstalar o app também remove os registros.',
      },
    ],
  };
}

export const terms: LegalDocument = {
  title: 'Termos de uso',
  updated: UPDATED,
  sections: [
    {
      heading: 'O que é o StayOn',
      body: 'Um app gratuito para organizar tarefas, rotina e tempo de foco. Ao usar, você concorda com estes termos.',
    },
    {
      heading: 'Uso',
      body: 'Use o app para fins pessoais e dentro da lei. O que você registra é seu e é responsabilidade sua.',
    },
    {
      heading: 'Bloqueio de apps',
      body: 'O bloqueio é uma ajuda para manter o foco e pode falhar, conforme o aparelho e a versão do Android. Não use como controle de segurança ou de pais. Você pode desligar a permissão quando quiser.',
    },
    {
      heading: 'Seus registros',
      body: 'Como tudo fica no aparelho, não temos cópia. Se o aparelho for perdido ou os dados forem apagados, não há como recuperar.',
    },
    {
      heading: 'Sem garantias',
      body: 'O app é oferecido como está. Podem existir erros, e lembretes, contagens e datas devem ser conferidos quando forem importantes. Nada aqui retira direitos que a lei garante a você.',
    },
    {
      heading: 'Mudanças',
      body: 'O app e estes termos podem mudar. A data no topo mostra a versão atual.',
    },
  ],
};

/** Bibliotecas usadas diretamente pelo app e a licença de cada uma. */
export const licenses: LegalDocument = {
  title: 'Licenças de código aberto',
  sections: [
    {
      heading: 'MIT',
      body: 'React, React DOM, React Native, React Native Web, Expo e seus módulos, Expo Router, React Navigation, AsyncStorage, react-native-safe-area-context, react-native-screens, react-native-svg, @noble/ciphers.',
    },
    { heading: 'MIT e Zlib', body: 'pako.' },
    { heading: 'MIT e SIL Open Font License 1.1', body: 'Fonte Outfit (@expo-google-fonts/outfit).' },
  ],
};
