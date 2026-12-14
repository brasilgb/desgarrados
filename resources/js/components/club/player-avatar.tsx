import { avatarColour, nicknameInitials } from '@/lib/club/nickname';
import { cn } from '@/lib/utils';

/** Default avatar: the nickname's initials on a colour derived from it. Decorative next to the name. */
export default function PlayerAvatar({ nickname, size = 'md', className }: { nickname: string; size?: 'sm' | 'md' | 'lg'; className?: string }) {
    const sizes = { sm: 'size-9 text-sm', md: 'size-14 text-lg', lg: 'size-20 text-2xl' };

    return <span aria-hidden="true" style={{ backgroundColor: avatarColour(nickname) }} className={cn('inline-flex shrink-0 select-none items-center justify-center rounded-full font-serif font-bold tracking-wide text-[#f5f0e6]', sizes[size], className)}>
        {nicknameInitials(nickname)}
    </span>;
}
