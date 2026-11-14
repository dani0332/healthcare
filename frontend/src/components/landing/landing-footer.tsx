import Image from 'next/image';
import { useTranslations } from 'next-intl';

export function LandingFooter() {
  const t = useTranslations('footer');

  // Built inside the component rather than at module scope: the labels are translated, and a
  // module-level constant would capture whichever locale happened to render first.
  const groups = [
    {
      title: t('product'),
      links: [
        [t('features'), '/#features'],
        [t('howItWorks'), '/#how-it-works'],
        [t('pricing'), '/pricing'],
        [t('security'), '/security'],
      ],
    },
    {
      title: t('company'),
      links: [
          [t('about'), '/about'],
          [t('blog'), '/#cta'],
          [t('careers'), '/careers'],
          [t('faq'), '/faq'],
          [t('contact'), '/contact'],
      ],
    },
    { title: t('legal'), links: [[t('privacyPolicy'), '/privacy'], [t('termsOfUse'), '/terms']] },
  ];

  return (
    <footer className="border-t border-white/10 bg-[#1A2E22] pb-7 pt-14 text-white">
      <div className="mx-auto grid w-full max-w-[1280px] gap-10 px-4 sm:grid-cols-2 sm:px-5 lg:grid-cols-4 lg:gap-8 lg:px-6">
        <div>
          <Image src="/images/footer_logo.svg" alt="Welluna" width={184} height={50} className="h-auto w-[178px] object-contain" />
          <p className="mt-3 max-w-xs text-sm leading-[1.75] text-white/90">{t('tagline')}</p>
        </div>
        {groups.map((group) => (
          <div key={group.title}>
            <p className="text-sm font-semibold uppercase tracking-wide text-white/90">{group.title}</p>
            <ul className="mt-4 space-y-2 text-base">
              {group.links.map(([label, href]) => <li key={label}><a href={href} className="text-white/90 transition hover:text-white">{label}</a></li>)}
            </ul>
          </div>
        ))}
      </div>

      <div className="mx-auto mt-12 flex w-full max-w-[1280px] flex-col gap-4 border-t border-white/15 px-4 pt-6 text-[13px] text-white/75 sm:px-5 md:flex-row md:items-center md:justify-between lg:px-6">
        <p>{t('availability')}</p>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
          <a href="/privacy" className="transition hover:text-white">{t('privacyPolicy')}</a>
          <a href="/terms" className="transition hover:text-white">{t('termsOfService')}</a>
          <span>{t('compactCopyright')}</span>
        </div>
      </div>
    </footer>
  );
}
