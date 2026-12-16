import { useCallback, useEffect, useRef, useState } from 'react';
import { readRecord, saveRecord } from '@/lib/games/records';
import { buildWordSearch, findSelection, lineCells, WORD_SEARCH_THEMES, type Point, type WordSearch } from '@/lib/games/word-search';
import SupportNudge from '@/components/support-nudge';
import { ChoiceGroup, GameBar, GameStatus } from './game-ui';

type Level = 'normal' | 'hard';
const SIZE = { normal: 10, hard: 12 } as const;
const WORDS = { normal: 8, hard: 10 } as const;

function build(theme: string, level: Level): WordSearch {
    const pool = [...WORD_SEARCH_THEMES[theme]].sort(() => Math.random() - 0.5).slice(0, WORDS[level]);
    return buildWordSearch(pool, SIZE[level], level === 'hard');
}

const key = (point: Point) => `${point.row}:${point.col}`;

export default function WordSearchGame() {
    const themes = Object.keys(WORD_SEARCH_THEMES);
    const [theme, setTheme] = useState(themes[0]);
    const [level, setLevel] = useState<Level>('normal');
    const [puzzle, setPuzzle] = useState<WordSearch>(() => build(themes[0], 'normal'));
    const [found, setFound] = useState<string[]>([]);
    const [anchor, setAnchor] = useState<Point | null>(null);
    const [focus, setFocus] = useState<Point>({ row: 0, col: 0 });
    const [message, setMessage] = useState('Toque na primeira e na última letra de uma palavra.');
    const [started, setStarted] = useState(() => Date.now());
    const [seconds, setSeconds] = useState(0);
    const [record, setRecord] = useState<number | null>(() => readRecord('caca-palavras:normal'));
    const grid = useRef<HTMLDivElement>(null);
    const done = found.length === puzzle.words.length;

    useEffect(() => {
        if (done) return;
        const timer = window.setInterval(() => setSeconds(Math.floor((Date.now() - started) / 1000)), 1000);
        return () => window.clearInterval(timer);
    }, [done, started]);

    useEffect(() => {
        if (done && saveRecord(`caca-palavras:${level}`, seconds, 'lower')) setRecord(seconds);
    }, [done, level, seconds]);

    const restart = useCallback((nextTheme = theme, nextLevel = level) => {
        setPuzzle(build(nextTheme, nextLevel)); setFound([]); setAnchor(null); setStarted(Date.now()); setSeconds(0);
        setRecord(readRecord(`caca-palavras:${nextLevel}`));
        setMessage('Toque na primeira e na última letra de uma palavra.');
    }, [theme, level]);

    const foundCells = new Set(puzzle.words.filter(item => found.includes(item.word)).flatMap(item => lineCells(item.start, item.end)!.map(key)));
    const preview = anchor && focus ? lineCells(anchor, focus) : null;
    const previewCells = new Set((preview ?? []).map(key));

    function select(point: Point) {
        if (done) return;
        if (!anchor) { setAnchor(point); setMessage(`Início marcado em ${puzzle.grid[point.row][point.col]}. Agora escolha a última letra.`); return; }
        if (anchor.row === point.row && anchor.col === point.col) { setAnchor(null); setMessage('Seleção cancelada.'); return; }
        const match = findSelection(puzzle, anchor, point);
        setAnchor(null);
        if (match && !found.includes(match.word)) {
            const next = [...found, match.word];
            setFound(next);
            setMessage(next.length === puzzle.words.length ? `Achou todas as ${next.length} palavras!` : `Achou ${match.word}! Faltam ${puzzle.words.length - next.length}.`);
        } else setMessage(match ? `${match.word} já foi encontrada.` : 'Não é uma das palavras. Tente de novo.');
    }

    function move(event: React.KeyboardEvent) {
        const delta: Record<string, [number, number]> = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] };
        if (event.key === 'Escape') { setAnchor(null); return; }
        if (!delta[event.key]) return;
        event.preventDefault();
        const [dr, dc] = delta[event.key];
        const next = { row: Math.min(puzzle.size - 1, Math.max(0, focus.row + dr)), col: Math.min(puzzle.size - 1, Math.max(0, focus.col + dc)) };
        setFocus(next);
        grid.current?.querySelector<HTMLButtonElement>(`[data-cell="${key(next)}"]`)?.focus();
    }

    const time = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;

    return <div className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
            <ChoiceGroup label="Tema" value={theme} onChange={value => { setTheme(value); restart(value, level); }} options={themes.map(name => ({ value: name, label: name }))} />
            <ChoiceGroup label="Nível" value={level} onChange={value => { setLevel(value); restart(theme, value); }} options={[{ value: 'normal', label: 'Normal' }, { value: 'hard', label: 'Difícil' }]} />
        </div>
        <GameBar stats={[{ label: 'Encontradas', value: `${found.length}/${puzzle.words.length}` }, { label: 'Tempo', value: time }, { label: 'Recorde', value: record === null ? '—' : `${Math.floor(record / 60)}:${String(record % 60).padStart(2, '0')}` }]} onRestart={() => restart()} restartLabel="Novo quadro" />
        <GameStatus tone={done ? 'win' : 'info'}>{done ? `Achou todas as palavras em ${time}!` : message}</GameStatus>
        <SupportNudge show={done} />
        <div className="grid gap-5 lg:grid-cols-[auto_1fr]">
            <div ref={grid} role="grid" aria-label={`Quadro de letras, ${puzzle.size} por ${puzzle.size}. Use as setas para navegar e Enter para marcar.`} onKeyDown={move} className="grid w-full max-w-[34rem] gap-0.5 select-none" style={{ gridTemplateColumns: `repeat(${puzzle.size}, minmax(0, 1fr))` }}>
                {puzzle.grid.flatMap((row, r) => row.map((letter, c) => {
                    const id = `${r}:${c}`;
                    const isFocus = focus.row === r && focus.col === c;
                    const isAnchor = anchor?.row === r && anchor.col === c;
                    return <button key={id} type="button" role="gridcell" data-cell={id} tabIndex={isFocus ? 0 : -1} onFocus={() => setFocus({ row: r, col: c })} onClick={() => select({ row: r, col: c })}
                        aria-label={`${letter}, linha ${r + 1}, coluna ${c + 1}${foundCells.has(id) ? ', em palavra encontrada' : ''}${isAnchor ? ', início da seleção' : ''}`}
                        className={`flex aspect-square min-h-7 items-center justify-center rounded text-sm font-bold sm:text-base focus-visible:outline focus-visible:outline-2 focus-visible:outline-terracota ${isAnchor ? 'bg-terracota text-white' : previewCells.has(id) && anchor ? 'bg-[#f1d6c1] text-terracota-escura' : foundCells.has(id) ? 'bg-[#dbe5d6] text-mate' : 'bg-white text-[#3c3a31]'}`}>{letter}</button>;
                }))}
            </div>
            <div>
                <h3 className="text-xs font-bold uppercase tracking-widest text-terracota-escura">Palavras</h3>
                <ul className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1 sm:grid-cols-3 lg:grid-cols-1">{puzzle.words.map(item => <li key={item.word} className={`font-mono text-sm ${found.includes(item.word) ? 'text-[#9b9585] line-through' : 'font-semibold text-mate'}`}>{item.word}{found.includes(item.word) && <span className="sr-only"> (encontrada)</span>}</li>)}</ul>
            </div>
        </div>
    </div>;
}
