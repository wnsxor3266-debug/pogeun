function PrivacyScreen() {
  return (
    <div className="privacy-screen fade-in">
      <p className="privacy-screen__updated">포근 웹 개발 버전 · 2026년 12월 18일 기준</p>

      <section className="privacy-section">
        <h2 className="privacy-section__title">이 브라우저에 저장되는 정보</h2>
        <p className="privacy-section__text">
          회원가입 없이 이용할 수 있어요. 현재 앱 출시 알림은 준비 중이며 이메일 주소를 받지 않아요.
        </p>
        <p className="privacy-section__text">
          포근은 직접 저장한 수면 기록과 최근 수면 계획, 취침 알림 설정을 이 기기의 브라우저에 보관해요.
          수면 기록에는 날짜, 잠든 시각, 기상 시각, 수면의 질, 수면 시간과 점수가 포함돼요.
          기록은 지난 수면을 돌아보고 주간 요약을 보여주는 데 사용해요.
        </p>
        <p className="privacy-section__text">
          이 정보는 다른 기기로 자동 동기화되지 않아요. 같은 브라우저를 쓰는 사람에게 보일 수 있으니
          공용 기기에서는 이용 후 저장한 정보를 지워 주세요.
        </p>
      </section>

      <section className="privacy-section">
        <h2 className="privacy-section__title">기록 삭제와 알림 끄기</h2>
        <p className="privacy-section__text">
          <strong>수면 기록</strong>에서 ‘지난 기록’을 열고 해당 날짜의 ‘삭제’를 누른 뒤 ‘삭제 확인’을 선택하세요.
        </p>
        <p className="privacy-section__text">
          <strong>홈의 수면 계산기</strong>에서 ‘저장한 계획’을 열고 ‘계획 삭제’를 선택하면 최근 수면 계획을 지울 수 있어요.
        </p>
        <p className="privacy-section__text">
          <strong>취침 알림</strong>에서 ‘취침 알림 끄기’를 선택하면 알림이 멈춰요. 설정한 시각은 남아 있어요.
          알림 권한은 브라우저의 사이트 설정에서 변경할 수 있어요.
        </p>
        <p className="privacy-section__text">
          브라우저에서 포근의 사이트 데이터를 지우면 저장된 기록과 계획, 알림 설정이 모두 사라져요.
          삭제한 정보는 포근에서 복구할 수 없어요.
        </p>
      </section>

      <section className="privacy-section">
        <h2 className="privacy-section__title">수면 나이 테스트와 공유</h2>
        <p className="privacy-section__text">
          테스트 답변과 수면 나이는 이 화면에서 계산하며 수면 기록에 따로 저장하지 않아요.
          결과를 공유하면 선택한 서비스나 상대방에게 수면 나이가 전달될 수 있어요.
          이미지로 저장한 결과는 기기에서 직접 삭제해 주세요.
        </p>
      </section>

      <section className="privacy-section">
        <h2 className="privacy-section__title">방문 및 이용 분석</h2>
        <p className="privacy-section__text">
          운영 사이트에서는 방문 경로와 광고 효과를 확인하기 위해 Meta 픽셀을 사용해요.
          페이지 방문, 계산기 이용, 테스트 완료, 상품 링크 클릭 등의 정보가 Meta에 전송될 수 있어요.
          포근은 수면 시각이나 기록, 테스트 답변과 결과 수치를 광고 이벤트에 넣지 않아요.
        </p>
        <p className="privacy-section__text">
          Meta는 쿠키 등으로 브라우저를 구분할 수 있어요. 브라우저 설정에서 쿠키를 관리할 수 있지만
          쿠키를 차단해도 모든 통신이 중단되지는 않아요.
        </p>
      </section>

      <section className="privacy-section">
        <h2 className="privacy-section__title">쿠팡 파트너스 제휴 링크</h2>
        <p className="privacy-section__text">
          포근은 쿠팡 파트너스 활동으로 제휴 링크를 통한 구매에 따라 일정액의 수수료를 받습니다.
          상품 링크를 누르면 쿠팡으로 이동하며, 이후 정보 처리는 쿠팡의 개인정보 처리방침을 따라요.
        </p>
      </section>
    </div>
  )
}

export default PrivacyScreen
