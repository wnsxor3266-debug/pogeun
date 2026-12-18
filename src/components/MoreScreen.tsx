import SleepScienceInfo from './SleepScienceInfo'

type MoreScreenProps = {
  onOpenSleepTest: () => void
  onOpenPrivacy: () => void
}

function MoreScreen({ onOpenSleepTest, onOpenPrivacy }: MoreScreenProps) {
  return (
    <div className="more-screen fade-in">
      <button type="button" className="secondary-link secondary-link--feature" onClick={onOpenSleepTest}>
        수면 나이 테스트 시작하기 <span aria-hidden="true">→</span>
      </button>

      <SleepScienceInfo />

      <button type="button" className="secondary-link" onClick={onOpenPrivacy}>
        개인정보 처리방침
      </button>
    </div>
  )
}

export default MoreScreen
