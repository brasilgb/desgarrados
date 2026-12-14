/**
 * Client-side mirror of App\Support\Nickname, used for instant feedback only: the server validates
 * format, reserved words and uniqueness again.
 */
export const NICKNAME_MIN = 3;
export const NICKNAME_MAX = 20;
export const NICKNAME_PATTERN = /^[A-Za-z0-9](?:[A-Za-z0-9]|[._-](?=[A-Za-z0-9]))*$/;

/** First problem with a nickname, or null when the format is fine. */
export function nicknameProblem(value: string): string | null {
    const nickname = value.trim();
    if (nickname.length === 0) return null;
    if (nickname.length < NICKNAME_MIN || nickname.length > NICKNAME_MAX) return `Use de ${NICKNAME_MIN} a ${NICKNAME_MAX} caracteres.`;
    if (!NICKNAME_PATTERN.test(nickname)) return 'Use só letras sem acento, números e . _ - entre letras ou números.';

    return null;
}

/** Two letters for the default avatar: "Gaucho.Velho" → "GV", "peao" → "PE". */
export function nicknameInitials(nickname: string): string {
    const parts = nickname.split(/[._-]+/).filter(Boolean);
    const initials = parts.length > 1 ? `${parts[0][0]}${parts[1][0]}` : nickname.slice(0, 2);

    return initials.toLocaleUpperCase('pt-BR');
}

/** Stable earthy colour per nickname, from the portal palette, so avatars are told apart at a glance. */
const AVATAR_COLOURS = ['#31453b', '#7e402b', '#5b4a2f', '#2f5560', '#6a4a63', '#4d5f2c'] as const;

export function avatarColour(nickname: string): string {
    let hash = 0;
    for (const char of nickname.toLowerCase()) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;

    return AVATAR_COLOURS[hash % AVATAR_COLOURS.length];
}

/** "2026-12-14" → "dezembro de 2026", without time-zone shifts. */
export function joinedLabel(isoDate: string | null): string | null {
    if (!isoDate) return null;
    const [year, month] = isoDate.split('-').map(Number);
    const name = new Date(Date.UTC(year, month - 1, 15)).toLocaleDateString('pt-BR', { month: 'long', timeZone: 'UTC' });

    return `${name} de ${year}`;
}
