function PrivacyScreen() {
  return (
    <div className="privacy-screen fade-in">
      <p className="privacy-screen__updated">포근 웹 개발 버전 · 개인정보 처리방침 초안</p>

      <section className="privacy-section">
        <h2 className="privacy-section__title">수면 기록은 어디에 저장되나요?</h2>
        <p className="privacy-section__text">
          <strong>게스트로 이용하거나 동기화를 켜지 않은 경우</strong> 수면 기록과 최근 수면 계획을 이 기기의 브라우저에만 저장해요.
          로그인해도 동기화에 따로 동의하기 전까지는 기기에 저장된 기록을 이용해요.
        </p>
        <p className="privacy-section__text">
          <strong>동기화를 켠 경우</strong> 회원 기록과 계획을 계정에 연결해 서버에 저장해요.
          화면에 보여주기 위해 불러온 회원 기록은 메모리에서만 사용하며 브라우저에 게스트 기록으로 저장하지 않아요.
          로그아웃하면 이 기기의 게스트 기록으로 돌아가요.
        </p>
      </section>

      <section className="privacy-section">
        <h2 className="privacy-section__title">회원가입과 로그인</h2>
        <p className="privacy-section__text">
          만 14세 이상이면 회원가입을 할 수 있어요. 계정 생성과 본인 인증을 위해 이메일과 인증 정보를
          회원 탈퇴 시까지 보관해요. 수집·이용에 동의하지 않으면 회원가입은 할 수 없지만 게스트로 이용할 수 있어요.
        </p>
        <p className="privacy-section__text">
          포근은 계정 인증과 동기화한 데이터의 저장·처리를 Supabase에 위탁해요.
          이메일과 비밀번호로 인증하며, 포근 앱은 비밀번호 원문을 저장하지 않아요.
          로그인 상태를 유지할 수 있도록 브라우저에 세션 정보를 저장해요. 공용 기기에서는 사용 후 로그아웃해 주세요.
        </p>
      </section>

      <section className="privacy-section">
        <h2 className="privacy-section__title">수면 정보 동기화는 선택 사항이에요</h2>
        <p className="privacy-section__text">
          <strong>내 계정</strong>에서 수면 정보 처리에 별도로 동의하고 ‘동기화 켜기’를 선택하면
          여러 기기에서 같은 기록과 계획을 확인할 수 있어요. 동기화에 동의하지 않아도 기기에 기록을 남길 수 있어요.
        </p>
        <p className="privacy-section__text">
          동기화 대상은 수면 기록(날짜, 잠든 시각, 기상 시각, 수면의 질, 수면 시간, 점수)과
          최근 계획(잠자리에 들 시각, 잠드는 데 걸리는 시간, 수면 주기 수)이에요.
          동의한 시점과 동의 문구의 버전, 마지막 변경 정보도 함께 보관해요.
        </p>
        <p className="privacy-section__text">
          이 기기의 게스트 기록은 <strong>‘이 기기 기록 가져오기’</strong>를 따로 선택할 때만 회원 계정에 복사해요.
          서버에 이미 같은 날짜의 기록이나 수면 계획이 있으면 해당 항목은 덮어쓰지 않아요.
          기기의 원본은 그대로 남아요.
        </p>
      </section>

      <section className="privacy-section">
        <h2 className="privacy-section__title">동의 철회와 회원 탈퇴</h2>
        <p className="privacy-section__text">
          <strong>내 계정 → 동기화 끄고 서버 기록 삭제</strong>를 선택하면 수면 정보 동기화 동의를 철회하고
          서버의 수면 기록과 계획을 삭제할 수 있어요. 계정은 유지돼요.
        </p>
        <p className="privacy-section__text">
          <strong>내 계정 → 회원 탈퇴</strong>에서 현재 비밀번호를 입력하고 삭제를 확인하면 계정과 서버의 회원 기록을 삭제해요.
          동기화를 끄거나 탈퇴해도 이 기기의 게스트 기록은 삭제되지 않아요.
          반대로 로그아웃하거나 브라우저의 사이트 데이터를 지워도 서버에 저장한 기록은 남아 있어요.
        </p>
      </section>

      <section className="privacy-section">
        <h2 className="privacy-section__title">기기 기록과 취침 알림 관리</h2>
        <p className="privacy-section__text">
          게스트 기록을 지우려면 게스트로 이용 중이거나 동기화가 꺼진 상태에서
          ‘수면 기록 → 지난 기록’의 해당 날짜에서 ‘삭제’를 누르고 ‘삭제 확인’을 선택하세요.
          최근 계획은 ‘홈 → 저장한 계획 → 계획 삭제’에서 지울 수 있어요.
        </p>
        <p className="privacy-section__text">
          취침 알림 설정은 동기화 여부와 관계없이 이 브라우저에만 저장해요.
          ‘취침 알림 끄기’를 누르면 알림은 멈추지만 설정한 시각은 남아요.
          브라우저의 사이트 설정에서 알림 권한을 바꿀 수 있어요.
        </p>
        <p className="privacy-section__text">
          포근의 사이트 데이터를 지우면 이 브라우저에 저장한 게스트 기록과 수면 계획, 취침 알림 설정, 로그인 세션이 사라져요.
          같은 브라우저를 사용하는 다른 사람도 기기에 남은 기록을 볼 수 있어요.
        </p>
      </section>

      <section className="privacy-section">
        <h2 className="privacy-section__title">수면 나이 테스트와 광고</h2>
        <p className="privacy-section__text">
          수면 나이는 브라우저에서 계산해요. 테스트 답변과 결과는 회원 기록에 저장하지 않아요.
          직접 공유하면 선택한 서비스나 상대방에게 결과가 전달될 수 있어요.
          저장한 결과 이미지는 기기에서 직접 삭제해 주세요.
        </p>
        <p className="privacy-section__text">
          이 버전에서는 Meta 픽셀을 사용하지 않아요. 포근은 수면 기록과 테스트 결과를 광고 타기팅에 사용하지 않아요.
        </p>
      </section>

      <section className="privacy-section">
        <h2 className="privacy-section__title">상품 이미지와 외부 링크</h2>
        <p className="privacy-section__text">
          <strong>상품 이미지</strong>를 표시할 때 브라우저는 쿠팡의 이미지 전송 서버(CDN)에 파일을 요청해요.
          상품을 클릭하지 않아도 이 과정에서 IP 주소, 브라우저 정보, 요청한 이미지 주소가 해당 서버에 전달될 수 있어요.
        </p>
        <p className="privacy-section__text">
          <strong>쿠팡 파트너스 제휴 링크</strong>를 누르면 쿠팡으로 이동해요.
          포근은 쿠팡 파트너스 활동으로 제휴 링크를 통한 구매에 따라 일정액의 수수료를 받습니다.
          외부 사이트에서의 정보 처리는 해당 서비스의 개인정보 처리방침을 따라요.
        </p>
      </section>

      <p className="privacy-section__text">
        이 안내는 개발 중인 기능을 기준으로 작성한 초안이에요.
        정식 운영 주체와 문의처, 실제 서비스의 위탁·보관 및 이전 조건은 아직 확정되지 않았어요.
      </p>
    </div>
  )
}

export default PrivacyScreen
