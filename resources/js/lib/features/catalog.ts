/*
 * Light index of the free tools and games: names, categories and addresses only, so the global search
 * can import it without the long texts (those live in content.ts and load with the feature page).
 * Slugs must match App\Support\FreeFeatures (checked by tests/js/features-catalog.test.mjs).
 */
import type { ToolId } from '../regional-tools-catalog.ts';

export type FeatureKind = 'calculator' | 'converter' | 'utility' | 'game';
export type FeatureArea = 'ferramentas' | 'jogos';

export type Feature = {
    slug: string;
    area: FeatureArea;
    kind: FeatureKind;
    category: string;
    title: string;
    description: string;
    /** Central Campeira tool reused here: it keeps its own address instead of getting a competing one. */
    regionalTool?: ToolId;
};

export const AREAS: Record<FeatureArea, { title: string; path: string; description: string }> = {
    ferramentas: { title: 'Ferramentas', path: '/ferramentas', description: 'Calculadoras, conversores e utilitários gratuitos que funcionam no seu navegador, sem cadastro.' },
    jogos: { title: 'Jogos e Passatempos', path: '/jogos', description: 'Jogos rápidos para passar o tempo e exercitar a cabeça, com temas da cultura gaúcha e brasileira.' },
};

export const KIND_LABELS: Record<FeatureKind, string> = { calculator: 'Calculadora', converter: 'Conversor', utility: 'Utilitário', game: 'Jogo' };

export const features: Feature[] = [
    { slug: 'calculadora-de-porcentagem', area: 'ferramentas', kind: 'calculator', category: 'Contas e compras', title: 'Calculadora de porcentagem', description: 'Quanto é X% de um valor, quanto um número representa do total, aumentos, reduções e variação percentual.' },
    { slug: 'calculadora-de-desconto', area: 'ferramentas', kind: 'calculator', category: 'Contas e compras', title: 'Calculadora de desconto', description: 'Preço final e economia de uma promoção, inclusive com desconto sobre desconto.' },
    { slug: 'calculadora-de-juros', area: 'ferramentas', kind: 'calculator', category: 'Contas e compras', title: 'Juros simples e compostos', description: 'Compare o montante com juros simples e compostos, com taxa ao mês ou ao ano.' },
    { slug: 'calculadora-de-idade', area: 'ferramentas', kind: 'calculator', category: 'Datas e horas', title: 'Calculadora de idade', description: 'Idade exata em anos, meses e dias e quanto falta para o próximo aniversário.' },
    { slug: 'diferenca-entre-datas', area: 'ferramentas', kind: 'calculator', category: 'Datas e horas', title: 'Diferença entre datas', description: 'Dias, semanas, meses e dias úteis entre duas datas.' },
    { slug: 'calculadora-de-horas-trabalhadas', area: 'ferramentas', kind: 'calculator', category: 'Datas e horas', title: 'Horas trabalhadas', description: 'Some a jornada a partir da entrada, da saída e do intervalo, inclusive em turnos que passam da meia-noite.' },
    { slug: 'calculadora-de-imc', area: 'ferramentas', kind: 'calculator', category: 'Saúde', title: 'Calculadora de IMC', description: 'Índice de massa corporal de adultos, com a faixa de classificação da OMS e orientação informativa.' },
    { slug: 'conversor-de-temperatura', area: 'ferramentas', kind: 'converter', category: 'Conversores', title: 'Conversor de temperatura', description: 'Converta entre graus Celsius, Fahrenheit e Kelvin.' },
    { slug: 'conversor-de-comprimento', area: 'ferramentas', kind: 'converter', category: 'Conversores', title: 'Conversor de comprimento', description: 'Milímetros, centímetros, metros, quilômetros, polegadas, pés, jardas e milhas.' },
    { slug: 'conversor-de-volume', area: 'ferramentas', kind: 'converter', category: 'Conversores', title: 'Conversor de volume', description: 'Litros, mililitros, metros cúbicos e galões americanos.', regionalTool: 'volume' },
    { slug: 'conversor-de-peso', area: 'ferramentas', kind: 'converter', category: 'Conversores', title: 'Conversor de peso', description: 'Quilos, gramas, toneladas e libras.', regionalTool: 'weight' },
    { slug: 'area-rural', area: 'ferramentas', kind: 'converter', category: 'Conversores', title: 'Conversor de área', description: 'Hectares, metros quadrados e os alqueires usados no Brasil.', regionalTool: 'area' },
    { slug: 'custo-de-combustivel', area: 'ferramentas', kind: 'calculator', category: 'Viagem e transporte', title: 'Gasto de combustível', description: 'Litros e custo de um trajeto com o consumo do seu veículo.', regionalTool: 'fuel' },
    { slug: 'custo-de-viagem', area: 'ferramentas', kind: 'calculator', category: 'Viagem e transporte', title: 'Custo de viagem', description: 'Combustível e pedágios de uma viagem de carro, só ida ou ida e volta.', regionalTool: 'travel' },
    { slug: 'gerador-de-senhas', area: 'ferramentas', kind: 'utility', category: 'Texto e segurança', title: 'Gerador de senhas', description: 'Senhas fortes e aleatórias geradas no seu aparelho, sem envio pela internet.' },
    { slug: 'contador-de-palavras', area: 'ferramentas', kind: 'utility', category: 'Texto e segurança', title: 'Contador de palavras', description: 'Palavras, caracteres com e sem espaços, frases, parágrafos e tempo de leitura.' },

    { slug: 'truco-gaucho', area: 'jogos', kind: 'game', category: 'Cartas', title: 'Truco Gaúcho', description: 'Truco com baralho espanhol, envido e flor: contra o computador, em três níveis, ou em mesas online com outras pessoas.' },
    { slug: 'jogo-da-memoria', area: 'jogos', kind: 'game', category: 'Memória', title: 'Jogo da memória gaúcho', description: 'Encontre os pares entre palavras do Rio Grande do Sul e o que elas significam no resto do Brasil.' },
    { slug: 'jogo-da-velha', area: 'jogos', kind: 'game', category: 'Raciocínio', title: 'Jogo da velha', description: 'Contra o computador, em três níveis, ou com duas pessoas no mesmo aparelho.' },
    { slug: 'desafios-matematicos', area: 'jogos', kind: 'game', category: 'Raciocínio', title: 'Desafios matemáticos', description: 'Rodadas de dez contas de somar, subtrair, multiplicar e dividir, do fácil ao difícil.' },
    { slug: 'jogo-da-forca', area: 'jogos', kind: 'game', category: 'Palavras', title: 'Jogo da forca', description: 'Adivinhe palavras do vocabulário gaúcho e brasileiro antes de completar o boneco.' },
    { slug: 'caca-palavras', area: 'jogos', kind: 'game', category: 'Palavras', title: 'Caça-palavras', description: 'Encontre palavras da lida campeira, da mesa gaúcha e da natureza do Sul.' },
    { slug: 'quiz-cultura-gaucha', area: 'jogos', kind: 'game', category: 'Quiz', title: 'Quiz da cultura gaúcha', description: 'Dez perguntas sobre história, literatura, costumes e geografia do Rio Grande do Sul.' },
    { slug: 'quiz-conhecimentos-gerais', area: 'jogos', kind: 'game', category: 'Quiz', title: 'Quiz de conhecimentos gerais', description: 'Dez perguntas de história do Brasil, ciências, geografia, artes e matemática.' },
];

export const findFeature = (area: FeatureArea, slug: string) => features.find(item => item.area === area && item.slug === slug && !item.regionalTool);

/** Address of a feature: reused Central Campeira tools keep theirs. */
export const featurePath = (feature: Feature) => (feature.regionalTool ? `/nossa-terra/ferramentas/${feature.slug}` : `${AREAS[feature.area].path}/${feature.slug}`);

/** Features of an area, leaving out reused tools that the admin disabled or renamed. */
export function areaFeatures(area: FeatureArea, regional?: { enabled: string[]; titles: Partial<Record<string, string>> }): Feature[] {
    return features
        .filter(item => item.area === area && (!item.regionalTool || !regional || regional.enabled.includes(item.regionalTool)))
        .map(item => (item.regionalTool && regional?.titles[item.regionalTool] ? { ...item, title: regional.titles[item.regionalTool]! } : item));
}

/** Same category first, then the rest of the area, up to `limit`. */
export function relatedFeatures(feature: Feature, pool: Feature[], limit = 4): Feature[] {
    const others = pool.filter(item => item.slug !== feature.slug);
    return [...others.filter(item => item.category === feature.category), ...others.filter(item => item.category !== feature.category)].slice(0, limit);
}

export const categoriesOf = (items: Feature[]) => [...new Set(items.map(item => item.category))];
