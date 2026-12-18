# 포근 회원 인증 메일 운영 전 점검

2026년 12월 18일 기준 공개 DNS와 공식 문서만 확인했다. **운영 계정 설정과 실제 수신은 아직 검증하지 않았다.** 아래 절차는 [회원 기능 운영 연결 3~4단계](accounts.md#운영-연결)에 해당한다.

## 현재 도메인과 무료 한도

- 공개 [NS](https://dns.google/resolve?name=pogeun.cloud&type=NS)는 Cloudflare의 `adele.ns.cloudflare.com`, `igor.ns.cloudflare.com`이다. `pogeun.cloud`의 [MX](https://dns.google/resolve?name=pogeun.cloud&type=MX)와 [TXT](https://dns.google/resolve?name=pogeun.cloud&type=TXT)는 응답 레코드가 없었고, [루트 DMARC](https://dns.google/resolve?name=_dmarc.pogeun.cloud&type=TXT)는 이름이 없었다. 다른 하위 도메인, DKIM 선택자, 기존 메일 서비스 사용 여부는 이 결과만으로 판단할 수 없다.
- [Resend Free](https://resend.com/pricing)는 거래성 메일 하루 100통·월 3,000통이다. 가입·재전송·복구가 모두 한도를 사용한다. [Supabase Free도 맞춤 SMTP를 지원한다](https://supabase.com/docs/guides/auth/auth-smtp). 기본 발송은 프로젝트 팀 주소에 시간당 2통으로 제한되며 대시보드에서 맞춤 SMTP를 켜면 초기 한도는 시간당 30통이다. 양쪽의 현재 한도를 확인하고 복구 메일 여유분을 남긴다.

## 연결 순서

1. **복구 기준 확보.** 기존 DNS와 Supabase 발신 설정·템플릿·허용 주소·전송 한도를 확인한다. 이전 SMTP 자격 증명은 비밀 저장소에서 복구 가능한지 확인한다. 신규 회원 공개는 수신 시험이 끝날 때까지 보류한다.
2. **발신 도메인 검증.** 포근 소유 Resend 계정의 Domains에서 기존 서비스와 겹치지 않는 발신 전용 하위 도메인을 정한다. `auth.pogeun.cloud`와 `no-reply@auth.pogeun.cloud`는 미확정 예시다. [Cloudflare 수동 설정 안내](https://resend.com/docs/guides/dns/cloudflare)에 따라 Resend가 해당 도메인에 제시한 **발송용 MX, SPF TXT, DKIM TXT**의 이름·값·우선순위를 그대로 대조해 추가한다. 루트 MX와 웹 레코드는 유지하고, 같은 이름의 SPF를 중복 추가하지 않는다. 수신 기능은 끈 채 Verify DNS Records에서 발송 검증 완료를 확인한다.
3. **인증 링크 보호.** [Resend 권장 설정](https://resend.com/docs/knowledge-base/how-do-i-maximize-deliverability-for-supabase-auth-emails)에 따라 발신 도메인의 클릭·열람 추적을 끈다. DMARC는 발신 도메인에 적용할 정책과 기존 발신자 영향을 확인한 뒤 설정한다. [API Keys](https://resend.com/docs/dashboard/api-keys/permissions)에서 해당 도메인에 한정된 Sending access 키를 발급한다. 키를 채팅·Git·브라우저·Cloudflare Pages의 `VITE_*` 값에 넣지 않는다.
4. **[Supabase SMTP 설정](https://resend.com/docs/send-with-supabase-smtp).** 운영 프로젝트의 Authentication → Notifications → Email → SMTP Settings에서 Custom SMTP를 켠다. Sender email은 검증한 도메인의 발신 주소, Sender name은 `포근`, Host는 `smtp.resend.com`, Port는 `465`(TLS), Username은 `resend`, Password는 위 전용 키로 저장한다. [Rate Limits](https://supabase.com/docs/guides/auth/rate-limits)에서 시간당 한도와 재요청 간격을 다시 확인한다.
5. **포근 화면 연결.** 이메일 가입과 이메일 확인을 켜고 OTP는 8자리·900초로 맞춘다. [Site URL](https://supabase.com/docs/guides/auth/redirect-urls)은 `https://pogeun.cloud/`, 허용할 운영 복귀 주소는 `https://pogeun.cloud/?auth=confirm`과 `https://pogeun.cloud/?auth=reset`이다. [가입](../supabase/templates/confirmation.html)과 [복구](../supabase/templates/recovery.html) HTML을 각각 Confirm signup과 Reset password에 적용하고 [템플릿 변수](https://supabase.com/docs/guides/auth/auth-email-templates) `{{ .ConfirmationURL }}`, `{{ .Token }}`을 유지한다.

## 실메일 점검표

운영자가 관리하는 서로 다른 메일함 두 개로 시험한다. 링크는 [PKCE](https://supabase.com/docs/guides/auth/sessions/pkce-flow) 요청을 시작한 기기와 브라우저에서 연다. 메일 앱이 다른 브라우저를 연다면 링크를 누르기 전에 포근 요청 화면에 번호를 입력한다. 링크와 번호는 별도 요청으로 한 가지씩 시험한다.

- [ ] **가입** — 첫 주소로 가입하고 인증 전 로그인 제한을 확인한다. 받은 링크로 돌아와 내 계정이 열리고 로그인되는지 확인한다.
- [ ] **재전송** — 두 번째 주소로 가입한 뒤 미인증 상태에서 재요청 간격을 기다린다. 한 번 재전송하고 최신 메일의 8자리 번호로 가입을 마친다. 사용한 번호는 재사용할 수 없어야 한다.
- [ ] **비밀번호 찾기** — 로그아웃하고 복구를 요청한다. 재설정 화면에서 변경한 뒤 이전 비밀번호로는 실패하고 새 비밀번호로만 로그인되는지 확인한다. 다른 요청으로 번호 입력 경로와 만료 후 거부도 점검한다.
- [ ] **수신 품질** — 각 메일의 도착 시간·스팸함·발신자·한국어 표시·SPF/DKIM 결과와 적용한 DMARC 결과를 확인한다. Supabase Auth 로그와 Resend 발송 상태를 대조한다. 점검 기록에는 시각·경로·성공 여부·오류 유형만 남기고 주소·인증 번호·전체 링크는 복사하지 않는다. 시험 계정은 정리한다.

## 실패 시 복구

신규 가입을 일시 중지하고 기존 로그인과 게스트 사용은 유지한다. 이전에 검증한 SMTP가 있으면 발신자·한도·템플릿·복귀 주소와 함께 복원하고 복구 메일을 먼저 재시험한다. 이전 발송 수단이 없으면 공개 가입을 보류하고 복구 지연을 안내한다. Supabase 기본 발송은 팀 내부 점검에만 쓴다. 이메일 인증을 해제하거나 회원 데이터를 지우지 않는다. 전환이 끝나면 사용하지 않는 키를 폐기하고, 이번에 추가한 DNS 중 다른 용도가 없는 항목만 정리한다. 키 유출이 의심되면 즉시 폐기한다.
