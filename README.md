# SoilElastics

## 하나의 재료, 여러 개의 강성

지반공학 인터랙티브 교육 콘텐츠 — 같은 흙이 시험 조건에 따라 완전히 다른 강성을 보이는 이유를 체험합니다.

### 주요 기능

- **시료 가압 체험**: 흙 시료를 직접 드래그하여 하중을 가하고, 실시간으로 응력-변형률 곡선이 그려지는 과정을 체험
- **시험법별 비교**: 일축압축, 삼축시험(저/고 구속압), 압밀시험 4가지 조건의 강성 차이를 시각적으로 비교
- **강성 정의 전환**: 초기접선탄성계수(Eᵢ), 할선탄성계수(Eₛ), 접선탄성계수(Eₜ) 간 전환 체험
- **모바일 대응**: 터치 기반 인터랙션, 모바일 퍼스트 반응형 설계

### 기술 스택

- React 18 + Vite 6
- SVG 기반 인터랙티브 그래프
- Pretendard 타이포그래피
- Doaz Design System 컬러

### 실행

```bash
npm install
npm run dev
```

### 배포

Vercel에 GitHub 연동하여 자동 배포됩니다.

- Framework: Vite
- Build Command: `npm run build`
- Output Directory: `dist`

---

**Doaz Inc.** | Industrial Knowledge to Actionable AI
