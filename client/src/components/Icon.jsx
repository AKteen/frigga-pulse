export default function Icon({
  name,
  size = 20,
  filled = false,
  weight = 400,
  className = '',
  label,
}) {
  return (
    <span
      className={`material-symbols-rounded shrink-0 ${className}`}
      style={{
        fontSize: `${size}px`,
        fontVariationSettings: `'FILL' ${filled ? 1 : 0}, 'wght' ${weight}, 'GRAD' 0, 'opsz' ${Math.max(20, Math.min(48, size))}`,
      }}
      aria-hidden={label ? undefined : 'true'}
      aria-label={label}
      role={label ? 'img' : undefined}
    >
      {name}
    </span>
  );
}
