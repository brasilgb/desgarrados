/** "12º", as the list and the own card show it. */
export const place = (position: number) => `${position}º`;

/** "+16", "−16" or "0", with the real minus sign. */
export const signed = (change: number) => (change > 0 ? `+${change}` : change < 0 ? `−${-change}` : '0');

export const plural = (value: number, one: string, many: string) => `${value} ${value === 1 ? one : many}`;
