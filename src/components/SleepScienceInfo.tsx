const AGE_GROUPS = [
  { label: '0~3개월', hours: '14~17시간' },
  { label: '4~12개월', hours: '12~16시간' },
  { label: '1~2세', hours: '11~14시간' },
  { label: '3~5세', hours: '10~13시간' },
  { label: '6~12세', hours: '9~12시간' },
  { label: '13~17세', hours: '8~10시간' },
  { label: '18~60세', hours: '7시간 이상' },
  { label: '61~64세', hours: '7~9시간' },
  { label: '65세 이상', hours: '7~8시간' },
]

const USAGE_STEPS = [
  {
    title: '지금 잠자리에 든다면',
    desc: '지금부터 잠드는 데 걸릴 시간을 더해 예상 기상 시각을 계산해요.',
  },
  {
    title: '일어날 시각이 정해졌다면',
    desc: '기상 시각에서 원하는 수면 시간과 잠들기까지 걸리는 시간을 빼면 언제 누울지 알 수 있어요.',
  },
  {
    title: '잠자리에 들 시각을 안다면',
    desc: '누울 시각을 입력하고, 충분히 자면서 다음 일정에도 맞는 기상 시각을 골라 보세요.',
  },
]

const SLEEP_STAGES = [
  {
    name: '얕은 비렘수면 · N1과 N2',
    desc: '깨어 있는 상태에서 잠으로 넘어가는 N1을 지나면 조금 더 깊이 잠드는 N2가 이어져요.',
  },
  {
    name: '깊은 비렘수면 · N3',
    desc: '느린 뇌파가 나타나는 깊은 잠이에요. 보통 밤의 앞부분에 더 길게 나타나요.',
  },
  {
    name: '렘수면 · REM',
    desc: '눈동자가 빠르게 움직이고 뇌의 활동이 활발해져요. 보통 아침에 가까워질수록 길어져요.',
  },
]

function SleepScienceInfo() {
  return (
    <section className="info fade-in" aria-label="수면 계획과 수면 주기">
      <div className="info__block">
        <h2 className="info__heading">오늘 밤 얼마나 잘 수 있을까요?</h2>
        <p className="info__text">
          밤 11시 30분에 누워 15분 뒤에 잠들고 아침 7시에 일어난다면, 중간에 깨지 않았을 때
          잘 수 있는 시간은 7시간 15분이에요. 포근의 계산기는 이렇게 잠자리에 드는 시각과
          잠드는 시각을 구분해요.
        </p>
      </div>

      <div className="info__block">
        <h2 className="info__heading">수면 계산기 사용법</h2>
        <div className="usage-list">
          {USAGE_STEPS.map((step) => (
            <div className="usage-list__item" key={step.title}>
              <p className="usage-list__title">{step.title}</p>
              <p className="usage-list__desc">{step.desc}</p>
            </div>
          ))}
        </div>
        <p className="info__text">
          계획을 저장해도 기상 알람은 울리지 않아요. 일어나야 하는 시각은 휴대폰 시계에 따로 설정해 주세요.
          포근의 취침 알림은 웹 페이지를 열어 둔 동안에만 작동하며, 절전 모드에서는 늦어질 수 있어요.
        </p>
      </div>

      <div className="info__block">
        <h2 className="info__heading">90분마다 잠이 얕아질까요?</h2>
        <p className="info__text">
          잠을 자는 동안 비렘수면과 렘수면이 반복돼요. 한 주기는 대개 80~100분 정도지만 같은 밤에도
          길이가 달라질 수 있어요. 포근은 계획을 비교할 수 있도록 한 주기를 90분으로 가정해요.
        </p>
        <p className="info__text">
          계산기만으로 실제 잠든 시각이나 수면 단계를 알 수는 없어요. 표시된 시각에 일어나면 꼭 개운하다는
          보장도 없어요. 주기를 맞추려고 잠을 줄이기보다 충분히 잘 시간을 먼저 확보해 보세요.
        </p>
        <div className="stage-list">
          {SLEEP_STAGES.map((stage) => (
            <div className="stage-list__item" key={stage.name}>
              <p className="stage-list__name">{stage.name}</p>
              <p className="stage-list__desc">{stage.desc}</p>
            </div>
          ))}
        </div>
        <p className="info__source">
          <a href="https://www.nhlbi.nih.gov/health/sleep/stages-of-sleep" target="_blank" rel="noopener noreferrer">
            미국 국립심폐혈액연구소의 수면 단계 안내 (영문, 새 창)
          </a>
        </p>
      </div>

      <div className="info__block">
        <h2 className="info__heading">나이에 따라 필요한 수면 시간</h2>
        <p className="info__lead">하루 동안의 권장 수면 시간이에요. 영유아는 낮잠을 포함해요.</p>
        <div className="sleep-table">
          {AGE_GROUPS.map((row) => (
            <div className="sleep-table__row" key={row.label}>
              <span className="sleep-table__label">{row.label}</span>
              <span className="sleep-table__value">{row.hours}</span>
            </div>
          ))}
        </div>
        <p className="info__source">
          <a href="https://www.cdc.gov/sleep/about/index.html" target="_blank" rel="noopener noreferrer">
            미국 질병통제예방센터의 연령별 수면 권장량 (영문, 새 창)
          </a>
        </p>
      </div>

      <div className="info__block">
        <h2 className="info__heading">내 수면 습관 돌아보기</h2>
        <p className="info__text">
          아침에 기억나는 대로 잠든 시각과 일어난 시각, 수면의 질을 ‘수면 기록’에 남겨 보세요.
          일주일 동안 잘 잤다고 느낀 날과 그렇지 않은 날에 어떤 차이가 있었는지 살펴볼 수 있어요.
        </p>
        <p className="info__text">
          ‘수면 나이 테스트’는 여섯 가지 답변을 포근의 계산식으로 점수화해 나이처럼 보여줘요.
          실제 나이나 건강 상태를 측정하는 기능은 아니에요.
        </p>
      </div>

      <p className="info__disclaimer">
        포근의 계산 결과와 수면 점수는 생활 습관을 돌아보는 참고 자료예요.
        수면 문제가 계속되거나 낮에 너무 졸려 일상에 지장이 있다면 의료진과 상담하세요.
      </p>
    </section>
  )
}

export default SleepScienceInfo
