/** Logotipo oficial Musa Privé (coroa dourada). */
export default function Logo({ className = '', size = 'md' }: { className?: string; size?: 'sm' | 'md' | 'lg' }) {
  const h = size === 'sm' ? 'h-9' : size === 'lg' ? 'h-24 md:h-28' : 'h-12';
  return (
    <span className={`inline-flex items-center select-none ${className}`}>
      <picture>
        <source srcSet={size === 'lg' ? '/brand/logo.webp' : '/brand/logo-sm.webp'} type="image/webp" />
        <img
          src={size === 'lg' ? '/brand/logo.png' : '/brand/logo-sm.png'}
          alt="Musa Privé — acompanhantes de luxo"
          className={`${h} w-auto drop-shadow-[0_0_14px_rgba(212,175,55,0.35)]`}
          width={size === 'lg' ? 590 : 257}
          height={size === 'lg' ? 220 : 96}
          decoding="async"
        />
      </picture>
    </span>
  );
}
