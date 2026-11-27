// Brightside mark: a sun rising over a smile.
export function LogoMark({ className = "size-9" }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" className={className} aria-hidden>
      <circle cx="20" cy="16" r="8.5" fill="#f2a93b" />
      <path d="M5.5 23.5c4.5 9.5 24.5 9.5 29 0" fill="none" stroke="#0f766e" strokeWidth="4.5" strokeLinecap="round" />
    </svg>
  );
}

export function HeroArt() {
  return (
    <svg
      viewBox="0 0 520 560"
      role="img"
      aria-label="A tooth standing in front of a rising sun"
      className="h-auto w-full"
    >
      <defs>
        <linearGradient id="tooth" x1="0" y1="0" x2="1" y2="0.2">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="0.6" stopColor="#f4fbf9" />
          <stop offset="1" stopColor="#cfeae5" />
        </linearGradient>
        <clipPath id="panel">
          <rect width="520" height="560" rx="44" />
        </clipPath>
      </defs>
      <g clipPath="url(#panel)">
        <rect width="520" height="560" fill="#0f766e" />
        <g className="art-sun">
          <circle cx="260" cy="290" r="215" fill="#13867d" />
          <circle cx="260" cy="290" r="168" fill="#2c9a90" />
          <circle cx="260" cy="290" r="128" fill="#f2a93b" />
        </g>
        <path d="M0 418C110 380 190 452 260 452S410 380 520 418V560H0Z" fill="#0b5d57" />
        <path d="M0 470C120 440 200 500 270 500S420 446 520 474V560H0Z" fill="#083f3b" />
        <g transform="translate(160 188)">
          <g className="art-tooth">
          <path
            d="M100 26C82 6 50 0 30 17C4 39 6 80 20 114C30 140 30 170 36 198C40 220 56 238 68 226C80 214 82 178 100 178C118 178 120 214 132 226C144 238 160 220 164 198C170 170 170 140 180 114C194 80 196 39 170 17C150 0 118 6 100 26Z"
            fill="url(#tooth)"
            stroke="#083f3b"
            strokeOpacity="0.18"
            strokeWidth="2"
          />
          <path
            d="M46 44C38 60 38 86 46 106"
            fill="none"
            stroke="#ffffff"
            strokeWidth="6"
            strokeLinecap="round"
            opacity="0.9"
          />
          </g>
        </g>
      </g>
    </svg>
  );
}
