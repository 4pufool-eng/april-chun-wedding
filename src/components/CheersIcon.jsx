// Same drawing as the Figma "Cheers Icon": two clinking glasses with a sparkle.
export default function CheersIcon() {
  return (
    <span className="flex h-14 w-14 items-center justify-center rounded-full bg-burgundy" aria-hidden="true">
      <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" style={{ transform: 'translateY(2px)' }}>
        <path d="M3.6 5.2 L9.6 4 L10.4 8.6 A3 3 0 0 1 4.6 9.8 Z" />
        <path d="M7.6 12.4 L8.6 18.2" /><path d="M6.4 18.6 L10.6 17.8" />
        <path d="M20.4 5.2 L14.4 4 L13.6 8.6 A3 3 0 0 0 19.4 9.8 Z" />
        <path d="M16.4 12.4 L15.4 18.2" /><path d="M13.4 17.8 L17.6 18.6" />
        <path d="M12 3.2 V1.4" /><path d="M9.6 2.2 L9 1.2" /><path d="M14.4 2.2 L15 1.2" />
      </svg>
    </span>
  );
}
