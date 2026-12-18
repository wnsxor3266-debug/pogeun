export default function PrivacyScreen() {
  return (
    <div className="privacy-screen fade-in">
      <p className="privacy-screen__updated">포근 웹 개발 버전 · 개인정보 처리방침 초안</p>

      <section className="privacy-section">
        <h2 className="privacy-section__title">내 기록은 어디에 저장되나요?</h2>
        <p className="privacy-section__text">
          <strong>게스트로 이용하거나 계정 동기화가 꺼져 있으면</strong> 수면 기록과 최근 계획 한 개를 현재 브라우저에만 저장해요.
          같은 브라우저를 쓰는 사람도 볼 수 있어요. 기록을 직접 삭제하거나 사이트 데이터를 지우면 사라져요.
        </p>
        <p className="privacy-section__text">
          <strong>동기화를 켜면</strong> 새 기록과 계획은 회원 계정에 연결해 서버에 저장해요.
          포근은 불러온 회원 기록을 화면에 표시하기 위해 메모리에서만 사용해요. 로그아웃하면 기기에 남아 있는 게스트 기록이 다시 보여요.
        </p>
      </section>

      <section className="privacy-section">
        <h2 className="privacy-section__title">회원가입과 이메일 인증</h2>
        <p className="privacy-section__text">
          계정 생성, 로그인과 비밀번호 재설정을 위해 이메일 주소, 계정 식별자, 인증 정보와 만 14세 이상 확인 여부,
          가입 동의 시각과 안내 문구 버전을 탈퇴할 때까지 보관해요. 수집·이용에 동의하지 않으면 가입할 수 없지만 게스트로 이용할 수 있어요.
        </p>
        <p className="privacy-section__text">
          포근 웹앱은 비밀번호 원문을 저장하지 않아요. 로그인을 유지하기 위해 브라우저에 세션 정보를 저장하고,
          비밀번호를 재설정할 때는 현재 탭에 인증 세션의 식별자를 임시로 보관해요. 공용 기기에서는 사용 후 로그아웃해 주세요.
        </p>
      </section>

      <section className="privacy-section">
        <h2 className="privacy-section__title">민감한 수면 정보는 따로 동의를 받아요</h2>
        <p className="privacy-section__text">
          여러 기기에서 기록을 보려면 <strong>내 계정</strong>에서 수면 정보(민감정보)의 수집·이용에 별도로 동의한 뒤
          <strong> 동기화 켜기</strong>를 선택해 주세요. 동의하지 않아도 이 브라우저에서 계산하고 기록할 수 있어요.
        </p>
        <p className="privacy-section__text">
          <strong>수면 기록</strong>에는 날짜, 잠든 시각, 일어난 시각, 직접 평가한 수면의 질, 수면 시간과 점수가 포함돼요.
          <strong> 최근 계획</strong>에는 잠자리에 들 시각, 잠들기까지 걸릴 것으로 예상한 시간과 수면 주기 수를 저장해요.
          동기화 동의 시각과 문구 버전, 마지막 수정 시각과 변경 번호도 함께 보관해요.
        </p>
        <p className="privacy-section__text">
          기존 게스트 기록은 <strong>이 기기 기록 가져오기</strong>를 선택하고 확인해야 계정에 복사돼요.
          계정에 이미 있는 날짜의 기록과 저장한 계획은 덮어쓰지 않아요. 기기의 원본은 그대로 남아요.
        </p>
      </section>

      <section className="privacy-section">
        <h2 className="privacy-section__title">기록 확인과 내려받기</h2>
        <p className="privacy-section__text">
          <a href="#log">수면 기록</a>에서 지난 기록을 날짜별로 확인하고 수정하거나 삭제할 수 있어요.
          최근 계획은 <strong>홈 → 저장한 계획 → 계획 삭제</strong>에서 지울 수 있어요.
        </p>
        <p className="privacy-section__text">
          <strong>수면 기록 → 내 기록 내려받기</strong>에서 현재 선택한 저장 위치의 수면 기록과 저장한 계획을 파일로 받을 수 있어요.
          내려받은 파일은 포근에서 기록을 삭제하거나 탈퇴해도 남으니 안전하게 보관하거나 기기에서 직접 삭제해 주세요.
        </p>
      </section>

      <section className="privacy-section">
        <h2 className="privacy-section__title">동의 철회와 회원 탈퇴</h2>
        <p className="privacy-section__text">
          회원 기록과 계획은 직접 삭제할 수 있어요. 남은 기록과 계획은 동기화를 끄거나 탈퇴할 때까지 서버에 보관해요.
          <strong> 내 계정 → 동기화 끄고 서버 기록 삭제</strong>에서 확인하면 동의를 철회하고 서버의 수면 기록과 계획,
          동기화 동의 내역을 삭제해요. 계정은 유지돼요.
        </p>
        <p className="privacy-section__text">
          <strong>내 계정 → 회원 탈퇴</strong>에서 현재 비밀번호를 입력하고 삭제를 확인하면 계정과 서버의 회원 기록을 삭제해요.
          동기화를 끄거나 탈퇴해도 게스트 기록은 남아요. 로그아웃하거나 브라우저의 사이트 데이터를 지워도 서버의 회원 기록은 남아요.
        </p>
      </section>

      <section className="privacy-section">
        <h2 className="privacy-section__title">취침 알림과 수면 나이 테스트</h2>
        <p className="privacy-section__text">
          취침 알림의 사용 여부와 시각은 현재 브라우저에만 저장해요. 알림을 꺼도 시각은 남아요.
          알림 권한은 브라우저 설정에서 바꿀 수 있어요. 포근의 사이트 데이터를 지우면 알림 설정과 함께 기기 기록, 계획, 로그인 정보도 사라져요.
        </p>
        <p className="privacy-section__text">
          수면 나이는 브라우저에서 계산하고 답변과 결과를 계정에 저장하지 않아요.
          직접 공유하면 선택한 서비스나 상대방에게 결과가 전달될 수 있어요. 저장한 결과 이미지는 기기에서 직접 삭제해 주세요.
        </p>
      </section>

      <section className="privacy-section">
        <h2 className="privacy-section__title">광고와 쿠팡 제휴 링크</h2>
        <p className="privacy-section__text">
          이 개발 버전은 Meta 픽셀을 불러오지 않아요. 수면 기록과 테스트 결과를 맞춤 광고에 사용하지 않아요.
          상품을 누르지 않아도 이미지를 불러올 때 쿠팡의 이미지 서버에 IP 주소, 브라우저 정보와 이미지 주소가 전달될 수 있어요.
        </p>
        <p className="privacy-section__text">
          쿠팡 파트너스 제휴 링크를 누르면 쿠팡으로 이동해요. 제휴 링크를 통한 구매에 따라 포근은 일정액의 수수료를 받습니다.
          이동한 뒤에는 해당 서비스의 개인정보 처리방침이 적용돼요.
        </p>
      </section>

      <section className="privacy-section">
        <h2 className="privacy-section__title">정식 운영 전에 확인할 사항</h2>
        <p className="privacy-section__text">
          이 초안은 개발 중인 웹앱을 기준으로 작성했어요. 회원 기능이 연결된 환경에서는 Supabase로 계정 인증과 동기화 데이터를 처리해요.
          정식 운영 주체, 개인정보 보호 담당자와 열람·정정·삭제·처리정지 요청을 받을 연락처는 아직 확정되지 않았어요.
        </p>
        <p className="privacy-section__text">
          인증 메일 발송과 서버 운영을 맡을 수탁자 및 업무 범위, 개인정보의 국외 이전 여부와 조건,
          접속 기록과 백업 사본의 보관 기간 및 삭제 시점도 아직 확정되지 않았어요.
        </p>
      </section>
    </div>
  )
}
