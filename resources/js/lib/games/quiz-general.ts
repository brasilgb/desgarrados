import type { QuizQuestion } from './quiz.ts';

/** Original general knowledge questions. The first option is the correct one. */
export const GENERAL_QUIZ: QuizQuestion[] = [
    { question: 'Qual é a capital do Brasil?', options: ['Brasília', 'Rio de Janeiro', 'São Paulo', 'Salvador'], explanation: 'Brasília é a capital desde 1960; antes, foram Salvador e Rio de Janeiro.' },
    { question: 'Em que ano o Brasil declarou a independência?', options: ['1822', '1500', '1889', '1888'], explanation: 'A independência foi proclamada em 7 de setembro de 1822.' },
    { question: 'Qual é o maior planeta do Sistema Solar?', options: ['Júpiter', 'Saturno', 'Terra', 'Netuno'], explanation: 'Júpiter tem massa maior que a de todos os outros planetas somados.' },
    { question: 'Qual é a fórmula química da água?', options: ['H₂O', 'CO₂', 'O₂', 'NaCl'], explanation: 'Cada molécula de água tem dois átomos de hidrogênio e um de oxigênio.' },
    { question: 'Quem escreveu “Dom Casmurro”?', options: ['Machado de Assis', 'José de Alencar', 'Clarice Lispector', 'Jorge Amado'], explanation: 'O romance de Machado de Assis foi publicado em 1899.' },
    { question: 'Quantos estados tem o Brasil, além do Distrito Federal?', options: ['26', '27', '25', '24'], explanation: 'São 26 estados e o Distrito Federal, somando 27 unidades federativas.' },
    { question: 'Qual é o menor número primo?', options: ['2', '1', '3', '0'], explanation: 'Um número primo tem exatamente dois divisores; o 2 é o menor e o único par.' },
    { question: 'Quantos lados tem um hexágono?', options: ['6', '5', '7', '8'], explanation: 'Hexa vem do grego e significa seis.' },
    { question: 'Que gás as plantas absorvem do ar na fotossíntese?', options: ['Gás carbônico', 'Oxigênio', 'Nitrogênio', 'Hélio'], explanation: 'As plantas usam gás carbônico, água e luz para produzir açúcares e liberam oxigênio.' },
    { question: 'Qual é o continente mais populoso?', options: ['Ásia', 'África', 'Europa', 'América'], explanation: 'A Ásia concentra cerca de 60% da população mundial.' },
    { question: 'Qual é o maior bioma do Brasil em área?', options: ['Amazônia', 'Cerrado', 'Mata Atlântica', 'Pampa'], explanation: 'A Amazônia ocupa perto de metade do território brasileiro. O Pampa, do Sul, é o menor.' },
    { question: 'Quantos minutos há em 3 horas?', options: ['180', '120', '300', '360'], explanation: '3 × 60 = 180 minutos.' },
    { question: 'Qual oceano banha o litoral brasileiro?', options: ['Atlântico', 'Pacífico', 'Índico', 'Ártico'], explanation: 'Todo o litoral do Brasil está voltado para o Oceano Atlântico.' },
    { question: 'Quem pintou a “Mona Lisa”?', options: ['Leonardo da Vinci', 'Michelangelo', 'Pablo Picasso', 'Vincent van Gogh'], explanation: 'Leonardo da Vinci pintou a obra no início do século XVI; ela está no Museu do Louvre.' },
    { question: 'Qual é o órgão responsável por bombear o sangue no corpo humano?', options: ['Coração', 'Pulmão', 'Fígado', 'Rim'], explanation: 'O coração bombeia o sangue pelas artérias para todo o corpo.' },
    { question: 'Em que ano foi proclamada a República no Brasil?', options: ['1889', '1822', '1930', '1891'], explanation: 'A República foi proclamada em 15 de novembro de 1889.' },
    { question: 'Qual é o resultado de 7 × 8?', options: ['56', '54', '48', '64'], explanation: '7 × 8 = 56.' },
    { question: 'Quantos dias tem um ano bissexto?', options: ['366', '365', '364', '360'], explanation: 'No ano bissexto, fevereiro ganha o dia 29.' },
    { question: 'Qual é a língua oficial do Brasil?', options: ['Português', 'Espanhol', 'Tupi', 'Inglês'], explanation: 'O português é a língua oficial; a Libras também é reconhecida por lei como meio de comunicação.' },
    { question: 'Qual astro fica no centro do Sistema Solar?', options: ['Sol', 'Terra', 'Lua', 'Júpiter'], explanation: 'Os planetas giram ao redor do Sol.' },
];
