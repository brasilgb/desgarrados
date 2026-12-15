import { useSyncExternalStore } from 'react';
import { DEFAULT_PREFS, getPrefs, watchPrefs, type TablePrefs } from '@/lib/games/table-prefs';

export const useTablePrefs = (): TablePrefs => useSyncExternalStore(watchPrefs, getPrefs, () => DEFAULT_PREFS);
