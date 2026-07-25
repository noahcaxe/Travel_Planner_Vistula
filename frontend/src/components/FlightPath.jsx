import { useEffect, useRef } from 'react';

export default function FlightPath({ className = '', height = 80, ...rest }) {
  const pathRef = useRef(null);

  useEffect(() => {
    const path = pathRef.current;
    if (!path) return;
    const length = path.getTotalLength();
    path.style.strokeDasharray = `${length}`;
    path.style.strokeDashoffset = `${length}`;
    const raf = requestAnimationFrame(() => {
      path.style.transition = 'stroke-dashoffset 1.6s cubic-bezier(0.65,0,0.35,1) 0.25s';
      path.style.strokeDashoffset = '0';
    });
    return () => cancelAnimationFrame(raf);
  }, []);

  return (
    <svg
      className={`flight-path ${className}`}
      viewBox="0 0 1200 80"
      width="100%"
      height={height}
      preserveAspectRatio="none"
      aria-hidden="true"
      {...rest}
    >
      <path
        ref={pathRef}
        d="M6 60 C 260 8, 420 76, 600 40 S 940 6, 1194 44"
        stroke="var(--gold)"
        strokeWidth="1.5"
        strokeLinecap="round"
        fill="none"
        vectorEffect="non-scaling-stroke"
      />
      <circle cx="6" cy="60" r="4.5" fill="var(--terra)" />
      <circle cx="1194" cy="44" r="4.5" fill="var(--teal)" />
    </svg>
  );
}