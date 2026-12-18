import { useId } from 'react'

/** A 12-hour scale. The arc measures sleep from estimated onset to waking. */
export function Dial({ duration }: { duration: number }) {
  const id = useId()
  const length = 100 * duration / 720
  return <svg className="dial-face" viewBox="0 0 224 224" aria-hidden="true">
    <defs>
      <linearGradient id={id} x1="0.08" y1="0.75" x2=".87" y2=".15">
        <stop stopColor="#959bea" />
        <stop offset=".42" stopColor="#d6b3be" />
        <stop offset="1" stopColor="#f5d393" />
      </linearGradient>
    </defs>
    <circle cx="112" cy="112" r="103" fill="none" stroke="#414969" strokeWidth="5" />
    {Array.from({length: 60}, (_, i) =>
      <line key={i} transform={'rotate(' + i * 6 + ' 112 112)'} x1="112" x2="112" y1="19"
        y2={i % 5 ? 23 : 27} stroke={i % 5 ? '#586184' : '#a2abca'} strokeWidth={i % 5 ? 1 : 1.6} />
    )}
    {duration > 0 && <>
      <circle cx="112" cy="112" r="103" fill="none" stroke={'url(#' + id + ')'} strokeWidth="5"
        pathLength="100" strokeDasharray={length + ' 100'} strokeDashoffset="0" strokeLinecap="round"
        transform="rotate(-90 112 112)" />
      <circle cx="112" cy="9" r="5.5" fill="#a0a5f3" />
      <circle cx="112" cy="9" r="6.5" fill="#ffdc99" stroke="#fce3b7" strokeWidth="1.5"
        transform={'rotate(' + (length * 3.6) + ' 112 112)'} className="dial-knob" />
    </>}
  </svg>
}

const hills = [
  'M0 79 Q18 47 49 55 T110 54 T170 47 V90 H0',
  'M0 79 Q33 76 61 57 T114 48 T170 44 V90 H0',
  'M0 75 Q40 40 89 54 T170 31 V90 H0',
  'M0 73 Q29 64 59 66 T114 51 T170 52 V90 H0',
]

/** Miniature skies identify the choices even when the time wraps at midnight. */
export function Horizon({ cycles, night }: { cycles: number; night: boolean }) {
  return <svg className="horizon" viewBox="0 0 154 86" aria-hidden="true" fill="currentColor">
    <g fill="#fff1dd" opacity=".77">
      <circle cx="65" cy="24" r=".8" /><circle cx="134" cy="33" r=".8" />
      <circle cx="89" cy="13" r="1" /><circle cx="78" cy="45" r=".8" />
      <path d="M116 21l.75 2.25L119 24l-2.25.75L116 27l-.75-2.25L113 24l2.25-.75Z" />
    </g>
    {night ? <path className="horizon-light" d="M103 27a12 12 0 1 0 14 16 12 12 0 0 1-14-16Z"/>
      : <circle className="horizon-light" cx="107" cy={cycles === 6 ? 38 : 49} r="12" />}
    <path d={hills[cycles - 3]} opacity=".8" />
    <path d="M0 87Q44 54 88 66C115 73 132 46 160 51V90H0Z" fill="var(--ridge)" />
    <path d="M0 83Q34 64 80 77T160 66V90H0Z" fill="var(--edge)" />
  </svg>
}
