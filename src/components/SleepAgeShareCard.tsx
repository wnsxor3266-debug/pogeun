import { forwardRef } from 'react'
import CloudLogo from './CloudLogo'

type SleepAgeShareCardProps = {
  age: number
  comparisonLabel: string
}

const KR_SANS =
  '-apple-system, BlinkMacSystemFont, "Apple SD Gothic Neo", "Noto Sans KR", "Malgun Gothic", sans-serif'

/** 화면 밖(off-screen)에 렌더링되어 html-to-image로 캡처되는 공유 전용 카드. 9:16 세로형. */
const SleepAgeShareCard = forwardRef<HTMLDivElement, SleepAgeShareCardProps>(function SleepAgeShareCard(
  { age, comparisonLabel },
  ref,
) {
  return (
    <div
      ref={ref}
      style={{
        position: 'relative',
        width: 540,
        height: 960,
        boxSizing: 'border-box',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 30,
        padding: '80px 48px',
        textAlign: 'center',
        color: '#f2efe9',
        fontFamily: KR_SANS,
        background:
          'radial-gradient(620px 620px at 50% -4%, rgba(217,181,106,0.18) 0%, transparent 62%), linear-gradient(180deg, #21253c 0%, #1c2033 46%, #171a2a 100%)',
      }}
    >
      <p
        style={{
          margin: 0,
          fontFamily: KR_SANS,
          fontSize: 24,
          fontWeight: 500,
          letterSpacing: 1,
          color: 'rgba(242, 239, 233, 0.75)',
        }}
      >
        포근 수면 나이 테스트
      </p>

      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
        <p
          style={{
            margin: 0,
            fontSize: 26,
            fontWeight: 500,
            color: 'rgba(242, 239, 233, 0.7)',
          }}
        >
          나의 수면 나이
        </p>
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
          <span
            style={{
              fontFamily: KR_SANS,
              fontSize: 192,
              fontWeight: 600,
              lineHeight: 0.9,
              letterSpacing: -6,
              color: '#edca83',
            }}
          >
            {age}
          </span>
          <span style={{ fontFamily: KR_SANS, fontSize: 50, color: '#edca83' }}>세</span>
        </div>
      </div>

      <p
        style={{
          margin: 0,
          maxWidth: 440,
          fontSize: 28,
          fontWeight: 600,
          letterSpacing: 0.2,
          color: '#f2efe9',
        }}
      >
        {comparisonLabel}
      </p>

      <p style={{ margin: 0, fontSize: 19, color: '#b7bfdf' }}>수면 습관을 돌아보는 참고용 테스트예요.</p>
      <div
        style={{
          position: 'absolute',
          bottom: 56,
          display: 'flex',
          alignItems: 'center',
          gap: 8,
          fontSize: 18,
          letterSpacing: 0.4,
          color: '#b7bfdf',
        }}
      >
        <CloudLogo size={22} />
        <span>포근</span>
        <span style={{ opacity: 0.5 }}>·</span>
        <span>pogeun.cloud/#sleep-test</span>
      </div>
    </div>
  )
})

export default SleepAgeShareCard
