import { useEffect, useState } from 'react';
import { ALPHABET, errors, guess, HANGMAN_WORDS, hangmanStatus, MAX_ERRORS, maskedWord, newHangman, baseLetter, type HangmanState } from '@/lib/games/hangman';
import SupportNudge from '@/components/support-nudge';
import { GameBar, GameStatus } from './game-ui';

const RANDOM = 'Sortear tema';

export default function HangmanGame() {
    const [theme, setTheme] = useState(RANDOM);
    const [game, setGame] = useState<HangmanState>(() => newHangman());
    const [wins, setWins] = useState(0);
    const status = hangmanStatus(game);
    const wrong = errors(game);

    useEffect(() => { if (status === 'won') setWins(value => value + 1); }, [status]);

    useEffect(() => {
        function onKey(event: KeyboardEvent) {
            const target = event.target as HTMLElement | null;
            if (event.ctrlKey || event.metaKey || event.altKey || target?.closest('input, textarea, select, [contenteditable]')) return;
            if (event.key.length === 1 && /^[A-Z]$/.test(baseLetter(event.key))) setGame(current => guess(current, event.key));
        }
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, []);

    const restart = (next = theme) => setGame(newHangman(next === RANDOM ? undefined : next));
    const masked = maskedWord(game);

    return <div className="space-y-4">
        <label className="block text-sm font-semibold text-[#3c3a31] sm:max-w-xs">Tema
            <select value={theme} onChange={event => { setTheme(event.target.value); restart(event.target.value); }} className="mt-1 block h-11 w-full rounded-md border border-[#cfc4b2] bg-white px-3 text-base">{[RANDOM, ...Object.keys(HANGMAN_WORDS)].map(name => <option key={name}>{name}</option>)}</select>
        </label>
        <GameBar stats={[{ label: 'Tema', value: game.category }, { label: 'Erros', value: `${wrong}/${MAX_ERRORS}` }, { label: 'Vitórias', value: wins }]} onRestart={() => restart()} restartLabel="Nova palavra" />
        <div className="grid items-center gap-5 sm:grid-cols-[140px_1fr]">
            <Gallows errors={wrong} />
            <p aria-label={`Palavra: ${masked.map(char => char ?? 'lacuna').join(' ')}`} className="flex flex-wrap justify-center gap-1.5 sm:justify-start">
                {masked.map((char, index) => <span key={index} aria-hidden="true" className={`flex h-11 w-8 items-end justify-center font-mono text-2xl font-bold ${/\p{L}/u.test(game.word[index]) ? 'border-b-2 border-[#31453b]' : ''} ${status === 'lost' && char === null ? 'text-[#a4532f]' : 'text-[#31453b]'}`}>{char ?? (status === 'lost' ? game.word[index] : '')}</span>)}
            </p>
        </div>
        <GameStatus tone={status === 'won' ? 'win' : status === 'lost' ? 'lose' : 'info'}>{status === 'won' ? `Acertou: ${game.word}!` : status === 'lost' ? `Enforcado! A palavra era ${game.word}.` : `Escolha uma letra. Restam ${MAX_ERRORS - wrong} erros.`}</GameStatus>
        <SupportNudge show={status !== 'playing'} />
        <div className="grid grid-cols-7 gap-1.5 sm:grid-cols-9">
            {ALPHABET.map(letter => {
                const used = game.guesses.includes(letter);
                const hit = used && [...game.word].some(char => baseLetter(char) === letter);
                return <button key={letter} type="button" disabled={used || status !== 'playing'} onClick={() => setGame(current => guess(current, letter))} aria-label={`Letra ${letter}${used ? (hit ? ', acertou' : ', errou') : ''}`}
                    className={`min-h-11 rounded-lg border text-base font-bold ${used ? (hit ? 'border-[#31453b] bg-[#dbe5d6] text-[#31453b]' : 'border-[#e2d9c9] bg-[#f3ede1] text-[#9b9585] line-through') : 'border-[#cfc4b2] bg-white text-[#31453b] hover:border-[#31453b]'} disabled:cursor-default`}>{letter}</button>;
            })}
        </div>
    </div>;
}

function Gallows({ errors: count }: { errors: number }) {
    const parts = [
        <circle key="head" cx="98" cy="48" r="12" />,
        <line key="body" x1="98" y1="60" x2="98" y2="100" />,
        <line key="arm-l" x1="98" y1="70" x2="82" y2="88" />,
        <line key="arm-r" x1="98" y1="70" x2="114" y2="88" />,
        <line key="leg-l" x1="98" y1="100" x2="84" y2="124" />,
        <line key="leg-r" x1="98" y1="100" x2="112" y2="124" />,
    ];
    return <svg viewBox="0 0 140 150" role="img" aria-label={`Forca com ${count} de ${MAX_ERRORS} partes desenhadas`} className="mx-auto h-36 w-32 fill-none stroke-[#31453b] stroke-[3] [stroke-linecap:round]">
        <path d="M20 140h70M40 140V12h58v24" />
        <g className="stroke-[#a4532f]">{parts.slice(0, count)}</g>
    </svg>;
}
