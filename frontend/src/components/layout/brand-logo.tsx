import clsx from 'clsx';
import Image from 'next/image';
import Link from 'next/link';

type BrandLogoProps = {
  href?: string;
  ariaLabel?: string;
  className?: string;
  imageClassName?: string;
  priority?: boolean;
};

export function BrandLogo({
  href = '/',
  ariaLabel = 'Welluna home',
  className,
  imageClassName,
  priority = false,
}: BrandLogoProps) {
  return (
    <Link href={href} aria-label={ariaLabel} className={clsx('inline-flex w-fit', className)}>
      <Image
        src="/welluna-logo-primary.png"
        alt="Welluna"
        width={514}
        height={135}
        priority={priority}
        className={clsx('h-auto w-[168px] object-contain', imageClassName)}
      />
    </Link>
  );
}
