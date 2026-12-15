/* The only globals the package uses. Browsers and Node.js have all of them; nothing here touches the DOM. */
declare function structuredClone<T>(value: T): T;
declare function setTimeout(task: () => void, delay: number): unknown;
declare function clearTimeout(id: unknown): void;
declare const crypto: { getRandomValues(bytes: Uint8Array): Uint8Array };

export const clone = <T>(value: T): T => structuredClone(value);

export const randomBytes = (length: number): Uint8Array => crypto.getRandomValues(new Uint8Array(length));

/** Runs a task later and returns how to cancel it. Tests pass an immediate scheduler. */
export type Scheduler = (task: () => void, delay: number) => () => void;

export const timerScheduler: Scheduler = (task, delay) => {
    const id = setTimeout(task, delay);
    return () => clearTimeout(id);
};
