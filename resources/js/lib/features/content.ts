/* Explanatory texts of each tool and game page, rendered by SSR. Loaded only with the feature page, not with the search. */

export type FeatureContent = { seoTitle: string; about: string[]; howTo: string[]; method?: string[]; note?: string };

export const featureContent: Record<string, FeatureContent> = {
    'calculadora-de-porcentagem': {
        seoTitle: 'Calculadora de porcentagem online: quanto é X% de um valor',
        about: [
            'Porcentagem aparece no preço do mercado, no reajuste do aluguel, na nota da prova e na comissão de venda. Esta calculadora resolve as cinco perguntas mais comuns: quanto é uma porcentagem de um valor, quanto um número representa de outro, qual foi a variação entre dois valores e como fica um valor com acréscimo ou redução.',
            'Para variação percentual, a ordem importa: subir de 100 para 150 é um aumento de 50%, mas voltar de 150 para 100 é uma redução de 33,33%.',
        ],
        howTo: ['Escolha o tipo de cálculo.', 'Preencha os dois valores; aceita vírgula ou ponto como separador decimal.', 'O resultado aparece na hora e pode ser copiado.'],
        method: ['X% de V = X × V ÷ 100', 'A em relação a B = A ÷ B × 100', 'variação = (final − inicial) ÷ |inicial| × 100', 'acréscimo = V × (1 + X ÷ 100); redução = V × (1 − X ÷ 100)'],
    },
    'calculadora-de-desconto': {
        seoTitle: 'Calculadora de desconto: preço final e economia',
        about: [
            'Mostra quanto você paga e quanto economiza em uma promoção. Também resolve a pegadinha do desconto sobre desconto: 20% mais 10% não dão 30%, porque o segundo desconto incide sobre o preço já reduzido.',
        ],
        howTo: ['Informe o preço original.', 'Informe o desconto em porcentagem.', 'Se houver um segundo desconto (cupom, pagamento à vista), preencha o campo adicional.'],
        method: ['preço final = preço × (1 − desconto₁ ÷ 100) × (1 − desconto₂ ÷ 100)', 'economia = preço − preço final', 'desconto efetivo = economia ÷ preço × 100'],
    },
    'calculadora-de-juros': {
        seoTitle: 'Calculadora de juros simples e compostos',
        about: [
            'Compara o mesmo capital aplicado ou emprestado com juros simples e com juros compostos. Nos simples, os juros de cada período são calculados sempre sobre o valor inicial; nos compostos, os juros entram no saldo e passam a render juros também.',
            'Taxa e prazo podem estar em unidades diferentes. Uma taxa anual vira mensal de forma proporcional nos juros simples (divide por 12) e de forma equivalente nos compostos (raiz 12ª), que é como bancos e financeiras fazem a conversão.',
        ],
        howTo: ['Informe o capital inicial.', 'Informe a taxa e se ela é ao mês ou ao ano.', 'Informe o prazo em meses ou anos.'],
        method: ['simples: M = C × (1 + i × n)', 'compostos: M = C × (1 + i)ⁿ', 'taxa mensal equivalente = (1 + taxa anual)^(1/12) − 1'],
        note: 'Simulação matemática. Não inclui IOF, imposto de renda, tarifas nem inflação, e não é oferta de crédito ou de investimento.',
    },
    'calculadora-de-idade': {
        seoTitle: 'Calculadora de idade exata em anos, meses e dias',
        about: [
            'Calcula a idade exata, em anos, meses e dias, a partir da data de nascimento. Mostra também quantos dias de vida a pessoa já tem e quanto falta para o próximo aniversário.',
            'Quem nasceu em 29 de fevereiro tem o aniversário contado em 28 de fevereiro nos anos que não são bissextos. É possível escolher outra data de referência para saber a idade em um dia específico, como a data de um concurso ou de uma matrícula.',
        ],
        howTo: ['Informe a data de nascimento.', 'Deixe a data de referência em branco para usar o dia de hoje, ou escolha outra data.'],
        method: ['idade = diferença de calendário entre as duas datas, em anos, meses e dias completos'],
    },
    'diferenca-entre-datas': {
        seoTitle: 'Calcular dias entre datas e dias úteis',
        about: [
            'Conta quantos dias há entre duas datas e mostra o mesmo intervalo em semanas, em meses e em dias úteis de segunda a sexta. Serve para prazos, contagem de dias de viagem, tempo de obra ou quanto falta para uma data importante.',
            'Por padrão a contagem não inclui o dia inicial, como em prazos corridos. Marque a opção para incluir os dois extremos quando quiser contar, por exemplo, todos os dias de uma hospedagem.',
        ],
        howTo: ['Escolha a data inicial e a data final.', 'Decida se o último dia entra na conta.'],
        method: ['dias = data final − data inicial (+ 1 se incluir o último dia)', 'dias úteis = dias de segunda a sexta no intervalo'],
        note: 'Os dias úteis não descontam feriados nacionais, estaduais ou municipais. Para prazos legais, confira o calendário oficial do órgão responsável.',
    },
    'calculadora-de-horas-trabalhadas': {
        seoTitle: 'Calculadora de horas trabalhadas por dia e no mês',
        about: [
            'Soma a jornada de trabalho a partir do horário de entrada, do horário de saída e do intervalo. Mostra o total em horas e minutos e em horas decimais, que é o formato usado em planilhas e notas de serviço.',
            'Funciona para turnos que passam da meia-noite, como 22h às 6h. Informe o número de dias para multiplicar a jornada.',
        ],
        howTo: ['Informe a entrada e a saída no formato hh:mm.', 'Informe o intervalo em minutos.', 'Se quiser o total de vários dias iguais, informe quantos.'],
        method: ['jornada = saída − entrada − intervalo', 'horas decimais = minutos ÷ 60'],
        note: 'A conta soma só o tempo informado. Não calcula horas extras, adicional noturno, banco de horas nem regras de convenção coletiva.',
    },
    'calculadora-de-imc': {
        seoTitle: 'Calculadora de IMC para adultos',
        about: [
            'O índice de massa corporal (IMC) relaciona o peso com a altura e é usado como triagem inicial do estado nutricional de adultos. A calculadora mostra o índice, a faixa de classificação da Organização Mundial da Saúde e o intervalo de peso considerado adequado para a altura informada.',
            'O IMC é um indicador simples: não distingue gordura de massa muscular, não mostra onde a gordura está e não vale para crianças, adolescentes, gestantes e atletas. A interpretação do seu caso cabe a um profissional de saúde.',
        ],
        howTo: ['Informe o peso em quilos.', 'Informe a altura em metros (1,75) ou centímetros (175).'],
        method: ['IMC = peso (kg) ÷ altura (m)²', 'faixas da OMS: abaixo de 18,5; 18,5 a 24,9; 25 a 29,9; 30 a 34,9; 35 a 39,9; 40 ou mais'],
        note: 'Conteúdo informativo. Não substitui consulta, diagnóstico ou acompanhamento profissional.',
    },
    'conversor-de-temperatura': {
        seoTitle: 'Conversor de temperatura: Celsius, Fahrenheit e Kelvin',
        about: [
            'Converte temperaturas entre graus Celsius, usados no Brasil, graus Fahrenheit, comuns em receitas e previsões dos Estados Unidos, e Kelvin, a unidade da ciência. Aceita valores negativos, como os das geadas da Serra, até o zero absoluto (−273,15 °C).',
        ],
        howTo: ['Digite a temperatura.', 'Escolha a unidade de origem; as outras duas aparecem no resultado.'],
        method: ['°F = °C × 9 ÷ 5 + 32', '°C = (°F − 32) × 5 ÷ 9', 'K = °C + 273,15'],
    },
    'conversor-de-comprimento': {
        seoTitle: 'Conversor de medidas de comprimento',
        about: [
            'Converte uma medida entre milímetros, centímetros, metros, quilômetros, polegadas, pés, jardas, milhas terrestres e milhas náuticas. Útil para tela de TV e cano em polegadas, altura de avião em pés e distâncias em milhas.',
            'Polegada, pé, jarda e milha seguem as definições internacionais de 1959: uma polegada tem exatamente 2,54 cm.',
        ],
        howTo: ['Digite a medida.', 'Escolha a unidade de origem; todas as outras aparecem no resultado.'],
        method: ['valor em metros = valor × fator da unidade', 'resultado = metros ÷ fator da unidade de destino', '1 pol = 0,0254 m; 1 pé = 0,3048 m; 1 jarda = 0,9144 m; 1 milha = 1.609,344 m; 1 milha náutica = 1.852 m'],
    },
    'gerador-de-senhas': {
        seoTitle: 'Gerador de senhas fortes e seguras',
        about: [
            'Cria senhas aleatórias com o gerador criptográfico do próprio navegador (Web Crypto API). A senha é gerada no seu aparelho: não é enviada pela internet, não fica gravada e desaparece quando você fecha a página.',
            'Cada tipo de caractere escolhido aparece pelo menos uma vez. A opção de evitar caracteres parecidos tira l, I, 1, O e 0, que confundem quem precisa digitar a senha olhando para o papel.',
        ],
        howTo: ['Escolha o tamanho e os tipos de caractere.', 'Toque em “Gerar nova senha” quantas vezes quiser.', 'Copie a senha e guarde em um gerenciador de senhas.'],
        method: ['entropia = tamanho × log₂(número de caracteres possíveis)', 'sorteio sem viés por rejeição de amostras e embaralhamento de Fisher–Yates'],
        note: 'Use uma senha diferente para cada serviço e ative a verificação em duas etapas sempre que puder.',
    },
    'contador-de-palavras': {
        seoTitle: 'Contador de palavras e caracteres online',
        about: [
            'Conta palavras, caracteres com e sem espaços, frases, parágrafos e linhas enquanto você digita ou cola um texto. Ajuda a respeitar limites de redação, resumo de trabalho, legenda de rede social e mensagem de SMS.',
            'Letras acentuadas e emojis contam como um caractere, do jeito que aparecem na tela. O texto fica só no seu navegador e não é enviado nem guardado.',
        ],
        howTo: ['Digite ou cole o texto na caixa.', 'Os números se atualizam a cada alteração.'],
        method: ['palavras = sequências de letras e números (palavras com hífen contam como uma)', 'tempo de leitura ≈ palavras ÷ 200 por minuto'],
    },

    'jogo-da-memoria': {
        seoTitle: 'Jogo da memória gaúcho online',
        about: [
            'Um jogo da memória com palavras do jeito gaúcho de falar. Cada par junta uma palavra usada no Rio Grande do Sul, como bergamota, pandorga ou cacetinho, com o nome que ela tem em boa parte do Brasil.',
            'É um passatempo para todas as idades e um jeito leve de apresentar o vocabulário regional para quem é de fora, ou de matar a saudade de quem está longe.',
        ],
        howTo: ['Vire duas cartas por vez, com toque, clique ou teclado (Tab e Enter).', 'Se formarem um par, ficam abertas; se não, voltam a fechar.', 'Encontre os oito pares com o menor número de jogadas. O recorde fica salvo só neste aparelho.'],
    },
    'jogo-da-velha': {
        seoTitle: 'Jogo da velha online contra o computador ou a dois',
        about: [
            'O clássico jogo da velha, para jogar contra o computador ou com outra pessoa no mesmo aparelho. No nível difícil, o computador joga sem errar: o melhor resultado possível é o empate.',
        ],
        howTo: ['Escolha o modo e, contra o computador, o nível.', 'Marque uma casa por vez; vence quem completar uma linha, coluna ou diagonal.', 'O placar da sessão soma as vitórias e os empates.'],
    },
    'desafios-matematicos': {
        seoTitle: 'Desafios matemáticos de cálculo mental',
        about: [
            'Rodadas de dez contas para treinar cálculo mental. O nível fácil tem somas e subtrações até 20; o médio inclui multiplicações e divisões da tabuada; o difícil usa números maiores. Todas as respostas são números inteiros.',
            'Acertos seguidos valem bônus. É um bom exercício para crianças em fase de tabuada e para adultos que querem manter a cabeça afiada.',
        ],
        howTo: ['Escolha o nível.', 'Digite a resposta e confirme com Enter ou com o botão.', 'Ao fim das dez contas, veja a pontuação e o recorde do nível.'],
    },
    'jogo-da-forca': {
        seoTitle: 'Jogo da forca com palavras gaúchas e brasileiras',
        about: [
            'Descubra a palavra secreta letra por letra antes de completar o boneco. As palavras são do vocabulário gaúcho, de frutas e animais do Brasil e de profissões.',
            'Os acentos não atrapalham: ao escolher A, aparecem também Á, Ã e Â.',
        ],
        howTo: ['Escolha um tema ou deixe o sorteio decidir.', 'Toque nas letras ou use o teclado do computador.', 'São permitidos seis erros.'],
    },
    'caca-palavras': {
        seoTitle: 'Caça-palavras online com temas gaúchos',
        about: [
            'Encontre as palavras escondidas no quadro. Os temas são a lida campeira, a mesa gaúcha e a natureza do Sul. As palavras aparecem sem acento, como nos caça-palavras impressos.',
            'No nível normal elas ficam na horizontal, na vertical e na diagonal; no difícil, também de trás para frente.',
        ],
        howTo: ['Toque na primeira letra da palavra e depois na última.', 'No teclado, use as setas para andar pelo quadro e Enter para marcar.', 'A palavra encontrada fica riscada na lista.'],
    },
    'quiz-cultura-gaucha': {
        seoTitle: 'Quiz da cultura gaúcha: teste seus conhecimentos',
        about: [
            'Dez perguntas sorteadas sobre a história, a literatura, os costumes e a geografia do Rio Grande do Sul: da Revolução Farroupilha a Simões Lopes Neto, do chimarrão ao minuano.',
            'Cada resposta vem com uma explicação curta, para aprender enquanto joga.',
        ],
        howTo: ['Leia a pergunta e escolha uma das quatro alternativas.', 'Veja a explicação e avance para a próxima.', 'No fim, confira a pontuação e jogue de novo com outras perguntas.'],
    },
    'quiz-conhecimentos-gerais': {
        seoTitle: 'Quiz de conhecimentos gerais online',
        about: [
            'Dez perguntas sorteadas de história do Brasil, geografia, ciências, artes e matemática, em nível de ensino fundamental e médio.',
            'Cada resposta traz uma explicação curta. Bom para revisar conteúdos e para jogar em família.',
        ],
        howTo: ['Leia a pergunta e escolha uma das quatro alternativas.', 'Veja a explicação e avance para a próxima.', 'No fim, confira a pontuação e jogue de novo com outras perguntas.'],
    },
};
