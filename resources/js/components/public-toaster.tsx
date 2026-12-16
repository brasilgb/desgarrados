import { router, usePage } from '@inertiajs/react';
import { useEffect, useState } from 'react';
import { useOnDemand } from '@/hooks/use-on-demand';
import type { FlashToast } from '@/types/ui';

const loadToaster = () => import('@/components/ui/sonner').then(module => ({ default: module.Toaster }));

/** Most visits never see a notice, so the notices only download together with the first one. */
export default function PublicToaster() {
    const { flash } = usePage<{ flash?: { success?: string | null; error?: string | null } }>().props;
    const [Toaster, load] = useOnDemand(loadToaster);
    const [pending, setPending] = useState<FlashToast | null>(null);
    const hasNotice = Boolean(flash?.success || flash?.error);

    useEffect(() => {
        if (hasNotice) load();
    }, [hasNotice]);

    // The first notice sent by event arrives before the Toaster, which listens to the next ones itself.
    useEffect(() => {
        if (Toaster) return;

        return router.on('flash', event => {
            const toast = (event as CustomEvent).detail?.flash?.toast as FlashToast | undefined;
            if (!toast) return;
            setPending(toast);
            load();
        });
    }, [Toaster]);

    useEffect(() => {
        if (!Toaster || !pending) return;
        void import('sonner').then(({ toast }) => toast[pending.type](pending.message));
        setPending(null);
    }, [Toaster, pending]);

    return Toaster ? <Toaster /> : null;
}
