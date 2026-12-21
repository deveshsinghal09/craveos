export function Bowl() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 460 235"
      className="w-full max-w-[420px] mx-auto"
      fill="none"
      stroke="currentColor"
      strokeWidth="5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <ellipse cx="225" cy="208" rx="153" ry="13" fill="currentColor" opacity=".12" stroke="none" />
      <g transform="rotate(-5 220 130)">
        <path d="M282 114 407 16M288 121 434 40" strokeWidth="11" />
        <ellipse cx="211" cy="116" rx="149" ry="36" fill="#fff" />
        <path d="M115 121Q53 80 87 63Q119 50 143 113Q115 37 151 41Q184 44 176 119" fill="#55b58c" />
        <circle cx="282" cy="89" r="51" fill="white" />
        <circle cx="282" cy="89" r="25" fill="#ffbf47" />
        <g fill="#ffcf67">
          {[0, 1, 2, 3, 4].map((i) => (
            <path
              key={i}
              transform={"translate(" + i * 17 + " 0)"}
              d="M119 130 C118 78 168 56 201 94 L232 133 Z"
            />
          ))}
        </g>
        <path
          d="M62 113Q210 161 360 113Q334 195 250 201V211H172V201Q87 194 62 113Z"
          fill="var(--color-papaya)"
        />
        <path d="M80 139Q211 179 344 139" stroke="white" strokeWidth="7" />
        <path d="M178 166v6m62-6v6m-43 1q12 16 25 0" />
        <path d="M192 54q-15-10 0-22t-1-19m29 41q-13-9 1-19m-183 40 8 8m-20 16 13 1m342 38 12-9m-7 27 17 2" />
      </g>
    </svg>
  );
}
