export default function TermsScreen() {
  return (
    <div className="privacy-screen fade-in">
      <p className="privacy-screen__updated">포근 웹 개발 버전 · 서비스 이용 안내 초안</p>

      <section className="privacy-section">
        <h2 className="privacy-section__title">수면 계획과 실제 기록</h2>
        <p className="privacy-section__text">
          포근은 입력한 시각과 잠들기까지 걸릴 것으로 예상한 시간을 바탕으로 한 주기를 90분으로 가정해 취침·기상 시각을 계산해요.
          실제 수면 주기는 사람마다, 날마다 달라요. 포근은 잠든 순간이나 렘수면 등 수면 단계를 측정하지 않아요.
        </p>
        <p className="privacy-section__text">
          계획은 최근 한 개만 저장돼요. 일어난 뒤 <a href="#log">수면 기록</a>에서 실제로 잔 시간과 수면의 질을 직접 남겨 주세요.
          일어난 날을 기준으로 하루에 한 건씩 기록하고 나중에 수정할 수 있어요.
        </p>
      </section>

      <section className="privacy-section">
        <h2 className="privacy-section__title">기상 알람은 휴대폰 시계에서 설정해 주세요</h2>
        <p className="privacy-section__text">
          <strong>계획을 저장해도 기상 알람은 울리지 않아요.</strong> 취침 알림은 잠자리를 준비할 시간을 알려 주는 브라우저 알림이에요.
          알림을 허용하고 포근 페이지를 열어 둔 동안에만 작동해요. 절전 모드나 브라우저 설정에 따라 늦어지거나 오지 않을 수 있어요.
        </p>
      </section>

      <section className="privacy-section">
        <h2 className="privacy-section__title">수면 점수와 수면 나이</h2>
        <p className="privacy-section__text">
          수면 점수는 기록한 수면 시간과 직접 평가한 수면의 질로 계산해요. 수면 나이는 선택한 연령대와 수면 습관을 바탕으로 보여 드려요.
          두 결과 모두 생활 습관을 돌아보기 위한 참고용이에요. 질병을 진단하거나 치료하는 데 사용할 수 없어요.
        </p>
      </section>

      <section className="privacy-section">
        <h2 className="privacy-section__title">게스트와 회원 계정</h2>
        <p className="privacy-section__text">
          가입 없이도 이 브라우저에서 계획을 세우고 기록할 수 있어요.
          회원 기능이 제공되는 환경에서는 만 14세 이상이면 이메일로 가입할 수 있어요.
          가입이나 비밀번호 재설정 시 메일을 요청한 화면에 인증 번호를 입력하거나 같은 브라우저에서 메일의 버튼을 눌러 주세요.
          인증 번호와 링크는 누구에게도 알려 주지 마세요.
        </p>
        <p className="privacy-section__text">
          기기 간 동기화는 <strong>내 계정</strong>에서 별도로 동의하고 켤 수 있어요. 기존 기기 기록은 직접 가져올 때만 복사돼요.
          다른 기기에서 수정한 내용이 보이지 않으면 <strong>최신 기록 불러오기</strong>를 선택해 주세요.
          기록을 내려받거나 동의를 철회하는 방법은 <a href="#privacy">개인정보 처리방침</a>에서 확인할 수 있어요.
        </p>
      </section>

      <section className="privacy-section">
        <h2 className="privacy-section__title">포근 스토어와 쿠팡 파트너스</h2>
        <p className="privacy-section__text">
          포근은 쿠팡 파트너스 활동으로 제휴 링크를 통한 구매에 따라 일정액의 수수료를 받습니다.
          <strong> 쿠팡에서 보기</strong>를 누르면 쿠팡으로 이동해요. 상품의 가격과 판매 조건은 구매 전에 쿠팡에서 확인해 주세요.
          주문과 결제, 배송 및 반품도 쿠팡에서 진행해요.
        </p>
      </section>
    </div>
  )
}
