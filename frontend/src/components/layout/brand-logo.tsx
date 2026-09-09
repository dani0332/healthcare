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
        src="/images/logo.svg"
        alt="Welluna"
        width={183}
        height={50}
        priority={priority}
        className={clsx('h-auto w-[168px] object-contain', imageClassName)}
      />
    </Link>
  );
}
