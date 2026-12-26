// Decorative artwork. All order and delivery information is rendered separately.
export function Hamper() {
  return (
    <svg
      viewBox="0 0 300 170"
      className="inkDrawing"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth="3"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <ellipse cx="151" cy="151" rx="112" ry="8" opacity=".12" fill="currentColor" stroke="none" />
      <g transform="rotate(-6 146 83)">
        <path d="M122 93Q79 6 54 17Q24 30 88 108" fill="#ffbe51" />
        <path d="M50 51Q49 36 69 34M61 68Q63 53 83 52M73 84Q73 72 95 69" />
        <path
          d="M123 100Q75 60 107 53C92 25 120 26 128 48C145 22 163 47 148 68Q167 65 146 96Z"
          fill="#9aea80"
        />
        <path d="M129 87L121 56M126 76L139 59" />
        <circle cx="173" cy="70" r="26" fill="#ff8157" />
        <path
          d="M173 48L169 28M173 46Q170 31 150 33Q157 48 173 46M173 46Q181 28 192 36Q187 45 173 46"
          fill="#9aea80"
        />
        <g transform="rotate(16 210 95)">
          <path d="M200 94V57Q201 49 209 44V20H228V44Q237 49 237 57V94" fill="#e6e539" />
          <rect x="206" y="11" width="25" height="13" rx="4" fill="#a1ed87" />
          <path d="M201 61H236V81H201Z" fill="#fff8ed" />
          <path d="M213 70Q216 77 224 69" />
        </g>
        <path d="M58 85H245L225 143Q224 149 214 149H89Q80 149 78 143Z" fill="#a1ed87" />
        <rect x="50" y="77" width="203" height="16" rx="8" fill="#fff8ed" />
        <path d="M104 83L159 24Q165 19 170 25Q174 30 169 35L114 89Z" fill="#fff8ed" />
        <path d="M97 108L102 134M114 108L117 134M190 108L187 134M207 108L202 134" strokeWidth="5" />
        <path d="M140 114v4M166 114v4M145 126Q152 134 161 125" />
      </g>
      <path d="M30 77L14 69M32 93L8 94M268 52L285 39M270 66L291 65" />
    </svg>
  );
}
export function Courier() {
  return (
    <svg
      viewBox="0 0 320 192"
      className="inkDrawing"
      aria-hidden="true"
      stroke="currentColor"
      strokeWidth="3.5"
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M45 171H296M17 171H29M15 97H38M11 114H54M30 131H47" />
      {[98, 244].map((x) => (
        <g key={x}>
          <circle cx={x} cy="145" r="25" fill="#fff8ed" strokeWidth="8" />
          <circle cx={x} cy="145" r="8" fill="#d1e030" />
        </g>
      ))}
      <path d="M244 144L213 72L217 56L195 54M215 66L230 46" strokeWidth="6" />
      <circle cx="231" cy="41" r="9" fill="#fff8ed" />
      <path
        d="M50 138Q48 96 103 96H145L166 137H188Q214 111 205 73Q229 76 237 105Q215 103 198 150H142L130 138Z"
        fill="#d1e030"
      />
      <path d="M211 129Q237 93 272 125L263 131Q242 113 219 135Z" fill="#a2ed86" />
      <path d="M230 74Q254 72 248 88L235 89Z" fill="#ffbe51" />
      <rect x="71" y="88" width="90" height="15" rx="7" fill="#fff8ed" />
      <path
        d="M114 92L122 54Q127 39 146 46L188 64L196 55L205 64L195 78L154 73L150 92Z"
        fill="#ff8d60"
      />
      <path d="M142 92L175 94L179 125L194 130L191 137H164L156 108L137 104" fill="#a2ed86" />
      <circle cx="153" cy="30" r="21" fill="#fff8ed" />
      <path d="M130 37Q120 3 154 6Q172 7 176 25H152L146 40Z" fill="#d1e030" />
      <path d="M163 31V33M167 41L171 39M145 25H188" />
      <path d="M113 54Q101 68 77 60L60 54Q75 43 84 48Q99 55 113 54" fill="#ff8d60" />
      <rect x="46" y="63" width="60" height="39" rx="6" fill="#a2ed86" />
      <path d="M64 78v3M89 78v3M70 88Q76 94 83 88" />
    </svg>
  );
}
