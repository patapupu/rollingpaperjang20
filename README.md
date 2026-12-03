# 장성일 본부장님 20년 근속 롤링페이퍼

링크만 있으면 로그인이나 권한 없이 누구나 메시지를 남길 수 있는 롤링페이퍼예요.

```
public/index.html   화면 (봉투 열기 인터랙션 + 메모 벽)
api/notes.js        메시지 저장 API (Upstash Redis)
```

## 배포하기 (약 5분)

1. **Vercel에 올리기**
   이 폴더에서 터미널을 열고 실행하세요.
   ```
   npx vercel
   ```
   로그인하고 질문에는 모두 Enter를 누르면 돼요. 프레임워크는 "Other"로 잡혀요.

2. **데이터베이스 연결**
   vercel.com에서 방금 만든 프로젝트를 열고
   **Storage → Create Database → Upstash for Redis**(무료 플랜)를 만든 뒤 이 프로젝트에 연결하세요.
   `KV_REST_API_URL`, `KV_REST_API_TOKEN` 환경 변수가 자동으로 추가돼요.

3. **관리자 키 정하기 (선택)**
   **Settings → Environment Variables**에서 `ADMIN_KEY`에 아무도 모를 긴 문자열을 넣으세요.

4. **다시 배포**
   ```
   npx vercel --prod
   ```
   환경 변수는 다시 배포해야 적용돼요.

## 사용법

- 팀원에게는 `https://<프로젝트>.vercel.app` 링크만 보내면 돼요.
- 각자 쓴 메시지는 **처음 쓴 기기·브라우저에서만** 고치거나 지울 수 있어요.
- 관리자 모드: `https://<프로젝트>.vercel.app/?admin=<ADMIN_KEY>` 로 열면 모든 메모를 지울 수 있어요. 이 주소는 공유하지 마세요.
- 다른 브라우저에서 쓴 글도 8초마다 자동으로 새로 불러와요.
