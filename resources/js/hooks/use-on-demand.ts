import { useState, type ComponentType } from 'react';

/**
 * A component downloaded only when it is needed. React.lazy would take the whole page down if the
 * download failed; here the caller says what to do instead.
 */
export function useOnDemand<P>(loader: () => Promise<{ default: ComponentType<P> }>): [ComponentType<P> | null, (onError?: () => void) => void] {
    const [component, setComponent] = useState<ComponentType<P> | null>(null);

    function load(onError?: () => void) {
        if (component) return;
        loader().then(module => setComponent(() => module.default)).catch(() => onError?.());
    }

    return [component, load];
}
