export type CreditedPhoto = { credit: string | null; ai_generated?: boolean; rights_type?: string | null; rights_author?: string | null; rights_license?: string | null; rights_source?: string | null; rights_source_url?: string | null };

/** The licence deed, as the free licences ask. `CC BY-SA 4.0` → creativecommons.org/licenses/by-sa/4.0 */
export function licenseUrl(license: string | null | undefined): string | null {
    if (!license) return null;
    if (/^cc0/i.test(license)) return 'https://creativecommons.org/publicdomain/zero/1.0/deed.pt-br';
    const match = /^cc[ -](by(?:-sa)?)[ -](\d\.\d)/i.exec(license.trim());

    return match ? `https://creativecommons.org/licenses/${match[1].toLowerCase()}/${match[2]}/deed.pt-br` : null;
}

/** Who took the picture, under what licence and where the original is. */
export default function PhotoCredit({ media, className, as: Tag = 'figcaption' }: { media: CreditedPhoto | null; className?: string; as?: 'figcaption' | 'p' }) {
    if (!media) return null;
    // A picture made by artificial intelligence is never passed off as a record of something real.
    if (media.ai_generated) return <Tag className={className}>Ilustração gerada por inteligência artificial, meramente ilustrativa{media.credit ? ` · ${media.credit}` : ''}.</Tag>;
    const licensed = media.rights_type === 'licensed' || media.rights_type === 'public_domain';
    const author = (licensed && media.rights_author) || media.credit;
    if (!author) return null;
    const deed = licenseUrl(media.rights_license);
    const link = 'underline underline-offset-2';

    return <Tag className={className}>
        Fotografia: {author}
        {licensed && media.rights_license && <> · {deed ? <a href={deed} target="_blank" rel="license noreferrer" className={link}>{media.rights_license}</a> : media.rights_license}</>}
        {media.rights_type === 'public_domain' && <> · domínio público</>}
        {licensed && media.rights_source_url && <> · <a href={media.rights_source_url} target="_blank" rel="noreferrer" className={link}>{media.rights_source ?? 'original'}</a></>}
        {media.rights_type === 'licensed' && <> · imagem redimensionada</>}
    </Tag>;
}
