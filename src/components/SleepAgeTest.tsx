import { useEffect, useRef, useState, type FormEvent } from 'react'
import { toBlob } from 'html-to-image'
import SleepAgeShareCard from './SleepAgeShareCard'
import { calculateSleepAge, formatDuration, type SleepAnswers } from '../sleepAge'
import { trackCustom } from '../metaPixel'
import './SleepAgeTest.css'

const canNativeShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function'

const questions = [
  {
    key: 'ageRangeStart',
    topic: '연령대',
    title: '연령대가 어떻게 되세요?',
    help: '선택한 연령대를 기준으로 수면 나이를 비교해요.',
    options: [[20, '20대'], [30, '30대'], [40, '40대'], [50, '50대'], [60, '60대 이상']],
  },
  {
    key: 'bedTime',
    topic: '취침 시각',
    title: '평소 몇 시에 잠자리에 드시나요?',
    help: '잠을 자려고 침대에 눕는 시각을 골라 주세요.',
  },
  {
    key: 'wakeTime',
    topic: '기상 시각',
    title: '평소 몇 시에 일어나시나요?',
    help: '하루를 시작하려고 잠자리에서 나오는 시각이에요.',
  },
  {
    key: 'fallAsleepMinutes',
    topic: '잠드는 시간',
    title: '잠드는 데 보통 얼마나 걸리나요?',
    help: '누운 뒤 잠들기까지 가장 가까운 시간을 골라 주세요.',
    options: [[5, '5분'], [10, '10분'], [15, '15분'], [20, '20분'], [30, '30분'], [45, '45분'], [60, '60분 이상']],
  },
  {
    key: 'wakeCount',
    topic: '수면 중 깨어남',
    title: '밤중에 몇 번 정도 깨시나요?',
    help: '아침에 일어날 때는 빼고 생각해 주세요.',
    options: [[0, '0회'], [1, '1회'], [2, '2회'], [3, '3회'], [4, '4회 이상']],
  },
  {
    key: 'fatigue',
    topic: '낮의 컨디션',
    title: '낮 동안 피로는 어느 정도인가요?',
    help: '평소에 가장 자주 느끼는 상태를 골라 주세요.',
    options: [[1, '쌩쌩해요'], [2, '괜찮아요'], [3, '보통이에요'], [4, '피곤해요'], [5, '탈진 직전이에요']],
  },
] as const

const defaultAnswers: SleepAnswers = {
  ageRangeStart: 30,
  bedTime: '23:30',
  wakeTime: '07:00',
  fallAsleepMinutes: 15,
  wakeCount: 1,
  fatigue: 3,
}

function SleepAgeTest() {
  const [step, setStep] = useState(0)
  const [answers, setAnswers] = useState<SleepAnswers>(defaultAnswers)
  const [toast, setToast] = useState('')
  const headingRef = useRef<HTMLHeadingElement>(null)
  const shareCardRef = useRef<HTMLDivElement>(null)
  const question = questions[step]
  const complete = step === questions.length

  useEffect(() => {
    const heading = headingRef.current
    heading?.focus({ preventScroll: true })
    heading?.scrollIntoView({ block: 'nearest' })
  }, [step])

  useEffect(() => {
    if (!toast) return
    const timer = setTimeout(() => setToast(''), 3000)
    return () => clearTimeout(timer)
  }, [toast])

  function next(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (step === questions.length - 1) trackCustom('CompleteTest')
    setStep(step + 1)
  }

  function restart() {
    setAnswers(defaultAnswers)
    setToast('')
    setStep(0)
  }

  const result = calculateSleepAge(answers)
  const difference = result.ageDiff === 0
    ? '선택한 연령대의 기준과 같아요'
    : `기준 나이 ${result.actualAgeMidpoint}세보다 ${Math.abs(result.ageDiff)}살 ${result.ageDiff > 0 ? '낮아요' : '높아요'}`
  // 공유할 때 최초 방문 URL의 광고·클릭 식별자를 전달하지 않아요.
  const shareUrl = new URL('/#sleep-test', window.location.origin).href
  const shareText = `포근에서 알아본 나의 수면 나이는 ${result.age}세. 당신의 수면 습관도 알아보세요.`

  async function captureCard() {
    if (!shareCardRef.current) return null
    try {
      return await toBlob(shareCardRef.current, {
        pixelRatio: 2,
        skipFonts: true,
        backgroundColor: '#1c2033',
      })
    } catch {
      return null
    }
  }

  async function handleShare() {
    const image = await captureCard()
    const data: ShareData = { title: '포근 · 수면 나이 테스트', text: shareText, url: shareUrl }
    if (image && navigator.canShare) {
      const files = [new File([image], 'pogeun-sleep-age.png', { type: 'image/png' })]
      if (navigator.canShare({ files })) data.files = files
    }
    try {
      await navigator.share(data)
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') return
      setToast('공유창을 열지 못했어요. 이미지 저장을 이용해 주세요.')
    }
  }

  async function handleSaveImage() {
    const image = await captureCard()
    if (!image) {
      setToast('이미지를 만들지 못했어요. 다시 시도해 주세요.')
      return
    }
    const link = document.createElement('a')
    link.href = URL.createObjectURL(image)
    link.download = 'pogeun-sleep-age.png'
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href), 1000)
    setToast('이미지 다운로드를 시작했어요.')
  }

  function handleTwitterShare() {
    const intentUrl = new URL('https://twitter.com/intent/tweet')
    intentUrl.searchParams.set('text', shareText)
    intentUrl.searchParams.set('url', shareUrl)
    window.open(intentUrl, '_blank', 'noopener,noreferrer')
  }

  async function handleCopyLink() {
    try {
      await navigator.clipboard.writeText(shareUrl)
      setToast('테스트 링크를 복사했어요.')
    } catch {
      setToast('복사 권한을 확인해 주세요.')
    }
  }

  if (!complete) {
    const invalidTime = question.key === 'wakeTime' && answers.wakeTime === answers.bedTime
    return (
      <div className="age-test">
        <form className="age-test__panel" onSubmit={next}>
          <div className="age-test__step">
            <span>{question.topic}</span>
            <span><strong>{step + 1}</strong> / {questions.length}</span>
          </div>
          <div
            className="age-test__progress"
            role="progressbar"
            aria-label="테스트 진행"
            aria-valuemin={0}
            aria-valuemax={questions.length}
            aria-valuenow={step + 1}
          >
            {questions.map(({ key }, i) => <span key={key} data-filled={i <= step} />)}
          </div>
          <h2 className="age-test__title" id="age-question" ref={headingRef} tabIndex={-1}>{question.title}</h2>
          <p id="age-help" className="age-test__help">{question.help}</p>
          {'options' in question ? (
            <div
              key={question.key}
              className="age-test__choices"
              data-question={question.key}
              role="radiogroup"
              aria-labelledby="age-question"
              aria-describedby="age-help"
            >
              {question.options.map(([value, label]) => (
                <label key={value}>
                  <input
                    type="radio"
                    name={question.key}
                    checked={answers[question.key] === value}
                    onChange={() => setAnswers({ ...answers, [question.key]: value })}
                  />
                  <span>{label}</span>
                </label>
              ))}
            </div>
          ) : (
            <div className="age-test__time" key={question.key}>
              <input
                type="time"
                required
                aria-labelledby="age-question"
                aria-describedby={invalidTime ? 'age-error' : 'age-help'}
                aria-invalid={invalidTime}
                value={answers[question.key]}
                onChange={(event) => setAnswers({ ...answers, [question.key]: event.target.value })}
              />
              {invalidTime && <p id="age-error" role="alert">잠자리에 드는 시각과 일어나는 시각을 다르게 선택해 주세요.</p>}
            </div>
          )}
          <div className="age-test__actions">
            {step > 0 && <button type="button" onClick={() => setStep(step - 1)}>이전</button>}
            <button type="submit" className="age-test__primary" disabled={invalidTime}>
              {step === questions.length - 1 ? '결과 보기' : '다음'}
              <svg width="18" height="18" viewBox="0 0 20 20" fill="none" aria-hidden="true">
                <path d="M3 10h14m-6-6 6 6-6 6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
          </div>
        </form>
        <p className="age-test__note">평소 수면 습관을 돌아보는 간단한 테스트예요.</p>
      </div>
    )
  }

  return (
    <div className="age-test">
      {/* 캡처 대상 자체를 화면 밖으로 옮기면 빈 이미지가 생성될 수 있어요. */}
      <div aria-hidden="true" className="age-test__capture">
        <SleepAgeShareCard ref={shareCardRef} age={result.age} comparisonLabel={difference} />
      </div>
      <section className="age-test__panel age-test__result">
        <h2 className="age-test__title" ref={headingRef} tabIndex={-1}>
          나의 수면 나이
          <span className="age-test__number"><strong>{result.age}</strong>세</span>
        </h2>
        <p className="age-test__difference">{difference}</p>
        <p className="age-test__help">선택한 연령대와 수면 습관을 바탕으로 계산한 참고용 결과예요. 의학적 진단에는 사용할 수 없어요.</p>
        <dl className="age-test__summary">
          <div><dt>잠자리에 있는 시간</dt><dd>{formatDuration(result.durationMinutes)}</dd></div>
          <div><dt>잠드는 데 걸리는 시간</dt><dd>{answers.fallAsleepMinutes}분{answers.fallAsleepMinutes === 60 && ' 이상'}</dd></div>
        </dl>
        <div className="age-test__actions">
          <button className="age-test__primary" type="button" onClick={canNativeShare ? handleShare : handleTwitterShare}>
            {canNativeShare ? '결과 공유' : 'X 공유'}
          </button>
          <button type="button" onClick={handleSaveImage}>이미지 저장</button>
        </div>
        {!canNativeShare && <button className="age-test__text" type="button" onClick={handleCopyLink}>테스트 링크 복사</button>}
        <p className="age-test__status" role="status">{toast}</p>
      </section>
      <section className="age-test__coaching">
        <h2>오늘 밤을 위한 제안</h2>
        <ul>
          {result.tips.map(tip => <li key={tip}>{tip}</li>)}
        </ul>
      </section>
      <footer className="age-test__footer">
        <button className="age-test__text" type="button" onClick={restart}>다시 테스트하기</button>
        <p className="age-test__note">포근 앱 출시 알림은 준비 중이에요. 회원가입과 출시 알림 신청은 별개예요.</p>
      </footer>
    </div>
  )
}

export default SleepAgeTest
