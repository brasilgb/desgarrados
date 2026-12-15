/* Games this server runs. A new one only needs its module here and its entry in the catalog of Laravel. */
import type { GameAction, GameEvent, GameModule, GameState, PlayerView } from '../../../packages/games-core/core/contracts.ts';
import { GameTable } from '../../../packages/games-core/core/table.ts';
import { trucoGaucho } from '../../../packages/games-core/games/truco-gaucho/module.ts';

export type AnyTable = GameTable<unknown, GameState, GameAction, GameEvent, PlayerView>;
type AnyModule = GameModule<unknown, GameState, GameAction, GameEvent, PlayerView>;

const MODULES: Readonly<Record<string, AnyModule>> = { [trucoGaucho.id]: trucoGaucho as unknown as AnyModule };

export function gameModule(id: string): AnyModule {
    if (!Object.hasOwn(MODULES, id)) throw new Error(`Jogo desconhecido: ${id}.`);
    return MODULES[id];
}
