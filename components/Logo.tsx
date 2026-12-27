export function Logo() {
  return (
    <span className="inline-flex items-center gap-2">
      <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden>
        <rect width="28" height="28" rx="7" fill="#ffc52e" />
        <path d="M7 20v-5M12 20v-9" stroke="#1b1400" strokeWidth="3.4" strokeLinecap="round" />
        <path d="M16 15.5l3 3.5 4-11" stroke="#1b1400" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" fill="none" />
      </svg>
      <span className="wide text-lg tracking-tight">
        <span className="font-medium">Super</span>
        <span className="font-extrabold">Encuesta</span>
      </span>
    </span>
  );
}
