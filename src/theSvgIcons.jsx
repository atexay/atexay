const cdnBase = 'https://cdn.jsdelivr.net/gh/GLINCKER/thesvg@main/public/icons';

export function TheSvgIcon({ slug, label, className = '', size = 22 }) {
  return (
    <img
      className={`thesvg-icon ${className}`.trim()}
      src={`${cdnBase}/${slug}/default.svg`}
      width={size}
      height={size}
      alt={label}
      loading="lazy"
      decoding="async"
    />
  );
}
