/*
 * Reserved place for a future ad (Google AdSense). It renders nothing until ads are approved and
 * configured. Positions are chosen away from buttons and game controls, after the
 * interactive area and the explanatory text, so a tap aimed at a control never lands on an ad.
 */
export type AdPlacement = 'feature-after-content' | 'directory-after-list';

export default function AdSlot({ placement }: { placement: AdPlacement }) {
    void placement;
    return null;
}
