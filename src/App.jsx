import { useState, useEffect, useRef, useCallback, useMemo } from "react";

/* ═══════════════════════════════════════════════════════════
   한글 텍스트 상수 — 오타 방지를 위해 모두 한곳에서 관리
   ═══════════════════════════════════════════════════════════ */
const TEXT = {
  appTitle: "하나의 재료, 여러 개의 강성",
  phase0: {
    badge: "Geotechnical Engineering",
    question: "같은 흙인데,\n왜 강성이 다를까요?",
    desc: "동일한 실트질 점토 시료를 서로 다른 시험 조건에서 측정하면, 강성(Stiffness)은 최대 3배 이상 차이가 납니다.",
    cta: "직접 확인해 보기",
    specimenLabel: "실트질 점토 시료",
  },
  phase1: {
    title: "시험 조건을 선택하세요",
    desc: "같은 흙 시료를 아래 시험기에 넣습니다. 2개 이상 선택하여 비교해 보세요.",
    next: "시료 가압 체험하기",
    warn: "2개 이상 선택해 주세요",
  },
  phase2: {
    title: "시료를 눌러보세요",
    hint: "시료를 아래로 드래그하면 하중이 가해집니다",
    hintTouch: "시료를 아래로 끌어당기세요",
    stressLabel: "응력",
    strainLabel: "변형률",
    stiffnessLabel: "강성 (할선)",
    liveTag: "실시간",
    pressGuide: "누르세요",
    releaseGuide: "더 세게",
    maxGuide: "최대 변형",
    graphTitle: "응력-변형률 곡선",
    axisX: "변형률 ε (%)",
    axisY: "응력 σ (kPa)",
    compareBtn: "결과 비교 분석",
  },
  phase3: {
    title: "같은 시료, 다른 강성",
    badge: "핵심 발견",
    ratio: "배 차이",
    barTitle: "할선강성 비교",
    stiffDef: "강성 정의 방식",
    tableHead: { test: "시험", ei: "초기접선", es: "할선", et: "접선" },
    unit: "MPa",
    modeInitial: { label: "초기접선", sub: "Eᵢ", tip: "원점에서의 접선 기울기 (미소변형률)" },
    modeSecant: { label: "할선", sub: "Eₛ", tip: "원점과 측정점을 잇는 직선 기울기" },
    modeTangent: { label: "접선", sub: "Eₜ", tip: "해당 점에서의 순간 기울기" },
  },
  phase4: {
    title: "왜 이런 차이가 발생하는가?",
    reasons: [
      { title: "구속압 효과", desc: "구속압이 클수록 입자 간 접촉력이 증가하여 초기 강성과 극한 강도 모두 높아집니다." },
      { title: "변형 구속 효과", desc: "횡방향 변형이 구속되면 체적 변형이 제한되어 겉보기 강성이 크게 증가합니다." },
      { title: "응력 경로 차이", desc: "시험마다 응력 경로가 다르므로 동일 변형률에서도 응력 상태가 달라집니다." },
    ],
    insightTitle: "실무 시사점",
    insight: "지반 설계 시 강성값은 반드시 측정 조건(시험법, 구속압, 변형률 수준)과 함께 명시해야 합니다.",
    restart: "처음부터 다시 체험",
  },
};

/* ═══════════════════════════════════════════════════════════
   시험 조건 데이터
   ═══════════════════════════════════════════════════════════ */
const TESTS = [
  { id: "uniaxial", label: "일축압축시험", en: "Unconfined", desc: "구속압 없이 축 방향으로만 하중", cond: "σ₃ = 0", Ei: 45, sU: 180, color: "#1B41B9", confine: 0, iconId: "uni" },
  { id: "tri_low", label: "삼축시험 (σ₃=50kPa)", en: "Triaxial 50", desc: "낮은 수평 구속 + 축 방향 하중", cond: "σ₃ = 50 kPa", Ei: 80, sU: 320, color: "#3661EA", confine: 50, iconId: "tri" },
  { id: "tri_high", label: "삼축시험 (σ₃=200kPa)", en: "Triaxial 200", desc: "높은 수평 구속 + 축 방향 하중", cond: "σ₃ = 200 kPa", Ei: 140, sU: 550, color: "#29AFE6", confine: 200, iconId: "trih" },
  { id: "oedo", label: "압밀시험 (K₀ 조건)", en: "Oedometer", desc: "횡방향 변형을 완전히 구속", cond: "εᵣ = 0", Ei: 110, sU: 700, color: "#0D2E8A", confine: 999, iconId: "oed" },
];

/* ═══════════════════════════════════════════════════════════
   두아즈 디자인 컬러
   ═══════════════════════════════════════════════════════════ */
const C = {
  bg: "#FFFFFF", surface: "#F5F7FA", surfTint: "#E0E9FC",
  card: "#FFFFFF", border: "#CECDCD", borderL: "#EBEBEB",
  tx: "#333333", tx2: "#666666", tx3: "#999999",
  pri: "#1B41B9", priL: "#3661EA", info: "#29AFE6",
  infoL: "#82D4F6", infoBg: "#E0F5FD", accBg: "#E0E9FC",
};

const font = { fontFamily: "'Pretendard','Noto Sans KR',-apple-system,sans-serif" };

/* ═══════════════════════════════════════════════════════════
   수학
   ═══════════════════════════════════════════════════════════ */
const hyp = (e, Ei, sU) => (e <= 0 ? 0 : e / (1 / (Ei * 1000) + e / sU));

/* ═══════════════════════════════════════════════════════════
   시료 가압 체험 컴포넌트
   ═══════════════════════════════════════════════════════════ */
const SpecimenPress = ({ test, strain, onStrainChange, maxStrain = 0.12 }) => {
  const ref = useRef(null);
  const dragging = useRef(false);
  const startY = useRef(0);
  const startStrain = useRef(0);

  const specimenH = 140;
  const compression = strain * specimenH * 3;
  const lateralExp = test.confine < 999 ? strain * 30 * Math.max(0.1, 1 - test.confine * 0.003) : 0;

  const sig = hyp(strain, test.Ei, test.sU);

  const handleStart = (e) => {
    dragging.current = true;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;
    startY.current = clientY;
    startStrain.current = strain;
    e.preventDefault();
  };

  const handleMove = useCallback((e) => {
    if (!dragging.current) return;
    e.preventDefault();
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;
    const dy = clientY - startY.current;
    const ds = dy / 400;
    const newS = Math.max(0, Math.min(maxStrain, startStrain.current + ds));
    onStrainChange(newS);
  }, [maxStrain, onStrainChange]);

  const handleEnd = useCallback(() => { dragging.current = false; }, []);

  useEffect(() => {
    const opts = { passive: false };
    window.addEventListener("mousemove", handleMove, opts);
    window.addEventListener("mouseup", handleEnd);
    window.addEventListener("touchmove", handleMove, opts);
    window.addEventListener("touchend", handleEnd);
    return () => {
      window.removeEventListener("mousemove", handleMove);
      window.removeEventListener("mouseup", handleEnd);
      window.removeEventListener("touchmove", handleMove);
      window.removeEventListener("touchend", handleEnd);
    };
  }, [handleMove, handleEnd]);

  const particles = useMemo(() => {
    const arr = [];
    for (let r = 0; r < 5; r++) {
      for (let c = 0; c < 4; c++) {
        arr.push({
          id: r * 4 + c,
          bx: 0.25 + c * 0.18,
          by: 0.15 + r * 0.175,
          sz: 4 + Math.random() * 4,
          shade: Math.random(),
        });
      }
    }
    return arr;
  }, []);

  const pctStr = (strain * 100).toFixed(1);

  return (
    <div ref={ref} style={{ display: "flex", flexDirection: "column", alignItems: "center", userSelect: "none", WebkitUserSelect: "none" }}>
      {/* 상단: 응력/변형률 읽기 */}
      <div style={{ display: "flex", gap: 16, marginBottom: 12 }}>
        <div style={{ textAlign: "center" }}>
          <div style={{ fontSize: 10, color: C.tx3, fontWeight: 600 }}>{TEXT.phase2.stressLabel}</div>
          <div style={{ fontSize: 18, fontWeight: 800, color: test.color, fontVariantNumeric: "tabular-nums" }}>{sig.toFixed(0)}<span style={{ fontSize: 11, fontWeight: 500 }}> kPa</span></div>
        </div>
        <div style={{ width: 1, background: C.borderL }} />
        <div style={{ textAlign: "center" }}>
          <div style={{ fontSize: 10, color: C.tx3, fontWeight: 600 }}>{TEXT.phase2.strainLabel}</div>
          <div style={{ fontSize: 18, fontWeight: 800, color: C.tx, fontVariantNumeric: "tabular-nums" }}>{pctStr}<span style={{ fontSize: 11, fontWeight: 500 }}> %</span></div>
        </div>
        <div style={{ width: 1, background: C.borderL }} />
        <div style={{ textAlign: "center" }}>
          <div style={{ fontSize: 10, color: C.tx3, fontWeight: 600 }}>{TEXT.phase2.stiffnessLabel}</div>
          <div style={{ fontSize: 18, fontWeight: 800, color: C.pri, fontVariantNumeric: "tabular-nums" }}>{strain > 0.001 ? (sig / strain / 1000).toFixed(1) : test.Ei}<span style={{ fontSize: 11, fontWeight: 500 }}> MPa</span></div>
        </div>
      </div>

      {/* 시료 SVG */}
      <svg
        viewBox="0 0 200 240"
        style={{ width: "100%", maxWidth: 220, height: "auto", cursor: "ns-resize", touchAction: "none" }}
        onMouseDown={handleStart}
        onTouchStart={handleStart}
      >
        <defs>
          <linearGradient id={`soil_${test.id}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#B8A082" />
            <stop offset="100%" stopColor="#8B7355" />
          </linearGradient>
          <filter id="shadow"><feDropShadow dx="0" dy="2" stdDeviation="3" floodOpacity="0.12" /></filter>
        </defs>

        {/* 하중판 (위) */}
        <rect x={55 - lateralExp} y={50 + compression * 0.05} width={90 + lateralExp * 2} height={8} rx="2" fill="#888" filter="url(#shadow)" />
        {/* 하중 화살표 */}
        <line x1="100" y1="16" x2="100" y2={48 + compression * 0.05} stroke={test.color} strokeWidth="2.5" />
        <polygon points={`94,${42 + compression * 0.05} 106,${42 + compression * 0.05} 100,${50 + compression * 0.05}`} fill={test.color} />
        <text x="100" y="13" textAnchor="middle" fontSize="11" fontWeight="800" fill={test.color} style={font}>P</text>

        {/* 구속압 화살표 */}
        {test.confine > 0 && test.confine < 999 && (
          <>
            <line x1="16" y1="130" x2={50 - lateralExp} y2="130" stroke={C.info} strokeWidth="1.5" />
            <polygon points={`${50 - lateralExp},126 ${50 - lateralExp},134 ${56 - lateralExp},130`} fill={C.info} />
            <text x="12" y="126" fontSize="9" fill={C.info} fontWeight="600" style={font}>σ₃</text>
            <line x1="184" y1="130" x2={150 + lateralExp} y2="130" stroke={C.info} strokeWidth="1.5" />
            <polygon points={`${150 + lateralExp},126 ${150 + lateralExp},134 ${144 + lateralExp},130`} fill={C.info} />
            <text x="177" y="126" fontSize="9" fill={C.info} fontWeight="600" style={font}>σ₃</text>
          </>
        )}

        {/* 구속 벽 (압밀시험) */}
        {test.confine >= 999 && (
          <>
            <rect x="44" y="58" width="4" height={specimenH - compression * 0.3 + 8} fill="#777" rx="1" />
            <rect x="152" y="58" width="4" height={specimenH - compression * 0.3 + 8} fill="#777" rx="1" />
            {[0, 1, 2, 3, 4].map(i => (
              <g key={i}>
                <line x1="40" y1={62 + i * 25} x2="48" y2={68 + i * 25} stroke="#777" strokeWidth="1" />
                <line x1="152" y1={62 + i * 25} x2="160" y2={68 + i * 25} stroke="#777" strokeWidth="1" />
              </g>
            ))}
          </>
        )}

        {/* 시료 본체 */}
        <ellipse cx="100" cy={60 + compression * 0.08} rx={42 + lateralExp} ry="10" fill="#B8A082" opacity="0.8" />
        <rect
          x={58 - lateralExp}
          y={60 + compression * 0.08}
          width={84 + lateralExp * 2}
          height={Math.max(20, specimenH - compression * 0.3)}
          fill={`url(#soil_${test.id})`}
          style={{ transition: "none" }}
        />
        <ellipse
          cx="100"
          cy={60 + compression * 0.08 + Math.max(20, specimenH - compression * 0.3)}
          rx={42 + lateralExp}
          ry="10"
          fill="#7A6548"
        />
        <ellipse cx="100" cy={60 + compression * 0.08} rx={42 + lateralExp} ry="10" fill="#C4AD8C" opacity="0.5" />

        {/* 입자 */}
        {particles.map((p) => {
          const sH = Math.max(20, specimenH - compression * 0.3);
          const cx = 58 - lateralExp + p.bx * (84 + lateralExp * 2);
          const cy = 60 + compression * 0.08 + p.by * sH;
          const vertShift = -strain * 60 * (p.by - 0.5);
          const horizShift = lateralExp * (p.bx - 0.5) * 1.5;
          return (
            <circle
              key={p.id}
              cx={cx + horizShift}
              cy={cy + vertShift}
              r={p.sz / 2}
              fill={`hsl(32, ${35 + p.shade * 15}%, ${50 + p.shade * 15}%)`}
              opacity="0.4"
            />
          );
        })}

        {/* 하단판 */}
        <rect
          x={55 - lateralExp}
          y={60 + compression * 0.08 + Math.max(20, specimenH - compression * 0.3) + 6}
          width={90 + lateralExp * 2}
          height={8}
          rx="2"
          fill="#888"
        />

        {/* 드래그 힌트 */}
        {strain < 0.005 && (
          <g opacity="0.5">
            <text x="100" y="228" textAnchor="middle" fontSize="10" fill={C.tx3} style={font}>{TEXT.phase2.pressGuide}</text>
            <path d="M100,232 L96,237 L100,234 L104,237 Z" fill={C.tx3} />
          </g>
        )}
      </svg>

      {/* 시험 조건 뱃지 */}
      <div style={{
        marginTop: 8,
        fontSize: 11,
        fontWeight: 600,
        color: test.color,
        background: `${test.color}10`,
        padding: "4px 12px",
        borderRadius: 6,
        border: `1px solid ${test.color}30`,
      }}>
        {test.label} ({test.cond})
      </div>
    </div>
  );
};

/* ═══════════════════════════════════════════════════════════
   실시간 곡선 그래프 (SVG)
   ═══════════════════════════════════════════════════════════ */
const LiveGraph = ({ tests, strains, maxEps = 0.12, maxSig = 700 }) => {
  const w = 400, h = 240;
  const pad = { t: 16, r: 12, b: 36, l: 44 };
  const pW = w - pad.l - pad.r;
  const pH = h - pad.t - pad.b;
  const toX = (e) => pad.l + (e / maxEps) * pW;
  const toY = (s) => pad.t + pH - (s / maxSig) * pH;

  return (
    <svg viewBox={`0 0 ${w} ${h}`} style={{ width: "100%", height: "auto", display: "block" }}>
      <rect width={w} height={h} fill={C.surface} rx="8" />
      {/* 그리드 */}
      {[0, 3, 6, 9, 12].map(v => <line key={`gx${v}`} x1={toX(v / 100)} y1={pad.t} x2={toX(v / 100)} y2={pad.t + pH} stroke={C.borderL} strokeWidth="0.5" />)}
      {[0, 200, 400, 600].map(v => <line key={`gy${v}`} x1={pad.l} y1={toY(v)} x2={pad.l + pW} y2={toY(v)} stroke={C.borderL} strokeWidth="0.5" />)}
      {/* 축 */}
      <line x1={pad.l} y1={pad.t} x2={pad.l} y2={pad.t + pH} stroke={C.tx3} strokeWidth="0.8" />
      <line x1={pad.l} y1={pad.t + pH} x2={pad.l + pW} y2={pad.t + pH} stroke={C.tx3} strokeWidth="0.8" />
      {/* 축 라벨 */}
      {[0, 3, 6, 9, 12].map(v => <text key={`lx${v}`} x={toX(v / 100)} y={pad.t + pH + 13} textAnchor="middle" fill={C.tx3} fontSize="8" style={font}>{v}</text>)}
      {[0, 200, 400, 600].map(v => <text key={`ly${v}`} x={pad.l - 5} y={toY(v) + 3} textAnchor="end" fill={C.tx3} fontSize="8" style={font}>{v}</text>)}
      <text x={pad.l + pW / 2} y={h - 4} textAnchor="middle" fill={C.tx2} fontSize="9" fontWeight="600" style={font}>{TEXT.phase2.axisX}</text>
      <text x="8" y={pad.t + pH / 2} textAnchor="middle" fill={C.tx2} fontSize="9" fontWeight="600" style={font} transform={`rotate(-90,8,${pad.t + pH / 2})`}>{TEXT.phase2.axisY}</text>

      {/* 곡선 + 진행 점 */}
      {tests.map((test) => {
        const currentS = strains[test.id] || 0;
        let fullD = "";
        let liveD = "";
        for (let i = 0; i <= 200; i++) {
          const e = (i / 200) * maxEps;
          const s = hyp(e, test.Ei, test.sU);
          const x = toX(e); const y = toY(s);
          fullD += i === 0 ? `M${x},${y}` : `L${x},${y}`;
          if (e <= currentS) liveD += i === 0 ? `M${x},${y}` : `L${x},${y}`;
        }
        const sig = hyp(currentS, test.Ei, test.sU);
        const px = toX(currentS);
        const py = toY(sig);

        return (
          <g key={test.id}>
            <path d={fullD} fill="none" stroke={test.color} strokeWidth="1" opacity="0.15" />
            {currentS > 0.001 && <path d={liveD} fill="none" stroke={test.color} strokeWidth="2.5" strokeLinecap="round" />}
            {currentS > 0.001 && (
              <>
                <circle cx={px} cy={py} r="5" fill="#fff" stroke={test.color} strokeWidth="2" />
                <circle cx={px} cy={py} r="2" fill={test.color} />
              </>
            )}
          </g>
        );
      })}
    </svg>
  );
};

/* ═══════════════════════════════════════════════════════════
   비교 그래프 (Phase 3용, 터치 인터랙션 포함)
   ═══════════════════════════════════════════════════════════ */
const CompareGraph = ({ tests, strain, onStrainChange, stiffMode }) => {
  const ref = useRef(null);
  const dragging = useRef(false);
  const maxEps = 0.12, maxSig = 700;
  const w = 480, h = 280;
  const pad = { t: 20, r: 14, b: 40, l: 50 };
  const pW = w - pad.l - pad.r;
  const pH = h - pad.t - pad.b;
  const toX = (e) => pad.l + (e / maxEps) * pW;
  const toY = (s) => pad.t + pH - (s / maxSig) * pH;

  const getEps = useCallback((e) => {
    const svg = ref.current;
    if (!svg) return strain;
    const rect = svg.getBoundingClientRect();
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const x = clientX - rect.left;
    const ratio = (x / rect.width - pad.l / w) / (pW / w);
    return Math.max(0.002, Math.min(maxEps - 0.002, ratio * maxEps));
  }, [strain, w, pad.l, pW, maxEps]);

  const handleStart = (e) => { dragging.current = true; onStrainChange(getEps(e)); };
  const handleMove = (e) => { if (dragging.current) { e.preventDefault(); onStrainChange(getEps(e)); } };
  const handleEnd = () => { dragging.current = false; };

  return (
    <svg
      ref={ref}
      viewBox={`0 0 ${w} ${h}`}
      style={{ width: "100%", height: "auto", display: "block", cursor: "crosshair", touchAction: "none" }}
      onMouseDown={handleStart} onMouseMove={handleMove} onMouseUp={handleEnd} onMouseLeave={handleEnd}
      onTouchStart={handleStart} onTouchMove={handleMove} onTouchEnd={handleEnd}
    >
      <rect width={w} height={h} fill={C.surface} rx="8" />
      {[0, 3, 6, 9, 12].map(v => <line key={v} x1={toX(v / 100)} y1={pad.t} x2={toX(v / 100)} y2={pad.t + pH} stroke={C.borderL} strokeWidth="0.5" />)}
      {[0, 200, 400, 600].map(v => <line key={v} x1={pad.l} y1={toY(v)} x2={pad.l + pW} y2={toY(v)} stroke={C.borderL} strokeWidth="0.5" />)}
      <line x1={pad.l} y1={pad.t} x2={pad.l} y2={pad.t + pH} stroke={C.tx3} strokeWidth="0.8" />
      <line x1={pad.l} y1={pad.t + pH} x2={pad.l + pW} y2={pad.t + pH} stroke={C.tx3} strokeWidth="0.8" />
      {[0, 3, 6, 9, 12].map(v => <text key={v} x={toX(v / 100)} y={pad.t + pH + 14} textAnchor="middle" fill={C.tx3} fontSize="8" style={font}>{v}</text>)}
      {[0, 200, 400, 600].map(v => <text key={v} x={pad.l - 5} y={toY(v) + 3} textAnchor="end" fill={C.tx3} fontSize="8" style={font}>{v}</text>)}
      <text x={pad.l + pW / 2} y={h - 4} textAnchor="middle" fill={C.tx2} fontSize="9" fontWeight="600" style={font}>{TEXT.phase2.axisX}</text>
      <text x="8" y={pad.t + pH / 2} textAnchor="middle" fill={C.tx2} fontSize="9" fontWeight="600" style={font} transform={`rotate(-90,8,${pad.t + pH / 2})`}>{TEXT.phase2.axisY}</text>

      {/* 마커 라인 */}
      <line x1={toX(strain)} y1={pad.t} x2={toX(strain)} y2={pad.t + pH} stroke={C.pri} strokeWidth="1" strokeDasharray="4 3" opacity="0.35" />

      {tests.map((t) => {
        let d = "";
        for (let i = 0; i <= 200; i++) {
          const e = (i / 200) * maxEps;
          const s = hyp(e, t.Ei, t.sU);
          d += i === 0 ? `M${toX(e)},${toY(s)}` : `L${toX(e)},${toY(s)}`;
        }
        const sig = hyp(strain, t.Ei, t.sU);
        const px = toX(strain), py = toY(sig);
        let sLine = null;
        if (stiffMode === "secant") sLine = <line x1={toX(0)} y1={toY(0)} x2={px} y2={py} stroke={t.color} strokeWidth="1" strokeDasharray="5 3" opacity="0.5" />;
        else if (stiffMode === "tangent") {
          const ds = 0.0001;
          const sl = (hyp(strain + ds, t.Ei, t.sU) - hyp(strain - ds, t.Ei, t.sU)) / (2 * ds);
          const ext = 0.018;
          sLine = <line x1={toX(strain - ext)} y1={toY(sig - sl * ext)} x2={toX(strain + ext)} y2={toY(sig + sl * ext)} stroke={t.color} strokeWidth="1" strokeDasharray="5 3" opacity="0.5" />;
        } else {
          const sl = t.Ei * 1000; const ext = 0.022;
          sLine = <line x1={toX(0)} y1={toY(0)} x2={toX(ext)} y2={toY(sl * ext)} stroke={t.color} strokeWidth="1" strokeDasharray="5 3" opacity="0.5" />;
        }
        return (
          <g key={t.id}>
            <path d={d} fill="none" stroke={t.color} strokeWidth="2.5" strokeLinecap="round" />
            {sLine}
            <circle cx={px} cy={py} r="5" fill="#fff" stroke={t.color} strokeWidth="2.5" />
          </g>
        );
      })}
    </svg>
  );
};

/* ═══════════════════════════════════════════════════════════
   메인 앱
   ═══════════════════════════════════════════════════════════ */
export default function App() {
  const [phase, setPhase] = useState(0);
  const [sel, setSel] = useState([]);
  const [strains, setStrains] = useState({});
  const [activeIdx, setActiveIdx] = useState(0);
  const [cmpStrain, setCmpStrain] = useState(0.035);
  const [stiffMode, setStiffMode] = useState("secant");

  const activeTests = TESTS.filter(t => sel.includes(t.id));
  const currentTest = activeTests[activeIdx] || activeTests[0];

  const toggle = (id) => setSel(p => p.includes(id) ? p.filter(x => x !== id) : [...p, id]);

  const setTestStrain = useCallback((s) => {
    if (!currentTest) return;
    setStrains(p => ({ ...p, [currentTest.id]: s }));
  }, [currentTest]);

  const cmpData = useMemo(() => activeTests.map(t => {
    const sig = hyp(cmpStrain, t.Ei, t.sU);
    const sec = sig / cmpStrain / 1000;
    const ds = 0.0001;
    const tan = (hyp(cmpStrain + ds, t.Ei, t.sU) - hyp(cmpStrain - ds, t.Ei, t.sU)) / (2 * ds) / 1000;
    return { ...t, sig, sec, tan };
  }), [activeTests, cmpStrain]);

  const maxSec = cmpData.length > 0 ? Math.max(...cmpData.map(d => d.sec)) : 1;
  const minSec = cmpData.length > 0 ? Math.min(...cmpData.map(d => d.sec)) : 1;
  const ratio = minSec > 0 ? (maxSec / minSec).toFixed(1) : "-";

  const wrap = { ...font, maxWidth: 480, margin: "0 auto", background: C.bg, minHeight: "100vh", color: C.tx, WebkitFontSmoothing: "antialiased" };
  const btnP = { ...font, background: C.pri, color: "#fff", border: "none", borderRadius: 10, padding: "14px 32px", fontSize: 15, fontWeight: 700, cursor: "pointer", width: "100%", maxWidth: 320, display: "block", margin: "0 auto" };
  const progBar = (step) => (
    <div style={{ display: "flex", gap: 4, marginBottom: 20 }}>
      {[0, 1, 2, 3].map(i => <div key={i} style={{ flex: 1, height: 3, borderRadius: 2, background: i <= step ? C.pri : C.borderL }} />)}
    </div>
  );

  /* ─── Phase 0: 인트로 ─── */
  if (phase === 0) return (
    <div style={wrap}>
      <div style={{ padding: "56px 24px 40px", textAlign: "center" }}>
        <div style={{ fontSize: 11, fontWeight: 600, color: C.pri, letterSpacing: 3, marginBottom: 14 }}>{TEXT.phase0.badge}</div>
        <h1 style={{ fontSize: 26, fontWeight: 800, lineHeight: 1.4, margin: "0 0 14px", whiteSpace: "pre-line" }}>{TEXT.phase0.question}</h1>
        <p style={{ fontSize: 14, lineHeight: 1.75, color: C.tx2, margin: "0 auto 36px", maxWidth: 320 }}>{TEXT.phase0.desc}</p>
        <svg viewBox="0 0 120 160" width="100" height="133" style={{ margin: "0 auto 8px", display: "block" }}>
          <defs><linearGradient id="sg" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="#B8A082" /><stop offset="100%" stopColor="#8B7355" /></linearGradient></defs>
          <ellipse cx="60" cy="30" rx="38" ry="11" fill="#B8A082" opacity="0.7" />
          <rect x="22" y="30" width="76" height="100" fill="url(#sg)" />
          <ellipse cx="60" cy="130" rx="38" ry="11" fill="#7A6548" />
          <ellipse cx="60" cy="30" rx="38" ry="11" fill="#C4AD8C" opacity="0.5" />
        </svg>
        <div style={{ fontSize: 12, color: C.tx3, marginBottom: 32 }}>{TEXT.phase0.specimenLabel}</div>
        <button style={btnP} onClick={() => setPhase(1)}>{TEXT.phase0.cta}</button>
      </div>
    </div>
  );

  /* ─── Phase 1: 시험 선택 ─── */
  if (phase === 1) return (
    <div style={wrap}>
      <div style={{ padding: "28px 20px 24px" }}>
        {progBar(0)}
        <h2 style={{ fontSize: 19, fontWeight: 800, margin: "0 0 5px" }}>{TEXT.phase1.title}</h2>
        <p style={{ fontSize: 13, color: C.tx2, margin: "0 0 18px", lineHeight: 1.6 }}>{TEXT.phase1.desc}</p>
        <div style={{ display: "flex", flexDirection: "column", gap: 8, marginBottom: 20 }}>
          {TESTS.map(t => {
            const on = sel.includes(t.id);
            return (
              <button key={t.id} onClick={() => toggle(t.id)} style={{
                ...font, display: "flex", alignItems: "center", gap: 12, padding: "12px 14px",
                background: on ? `${t.color}08` : C.bg,
                border: `1.5px solid ${on ? t.color : C.borderL}`, borderRadius: 11, cursor: "pointer", textAlign: "left",
              }}>
                <div style={{ width: 22, height: 22, borderRadius: 6, border: `2px solid ${on ? t.color : C.border}`, background: on ? t.color : "transparent", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                  {on && <svg width="12" height="12" viewBox="0 0 12 12"><path d="M2 6L5 9L10 3" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" fill="none" /></svg>}
                </div>
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: 14, fontWeight: 700, color: on ? t.color : C.tx }}>{t.label}</div>
                  <div style={{ fontSize: 11, color: C.tx3, marginTop: 1 }}>{t.desc}</div>
                  <div style={{ display: "inline-block", fontSize: 10, fontWeight: 600, padding: "2px 8px", borderRadius: 4, background: on ? `${t.color}12` : C.surface, color: on ? t.color : C.tx3, marginTop: 3 }}>{t.cond}</div>
                </div>
              </button>
            );
          })}
        </div>
        <button style={{ ...btnP, opacity: sel.length >= 2 ? 1 : 0.4 }} disabled={sel.length < 2} onClick={() => { setStrains({}); setActiveIdx(0); setPhase(2); }}>
          {sel.length >= 2 ? TEXT.phase1.next : TEXT.phase1.warn}
        </button>
      </div>
    </div>
  );

  /* ─── Phase 2: 시료 가압 체험 ─── */
  if (phase === 2) {
    const curStrain = strains[currentTest?.id] || 0;
    const allTested = activeTests.every(t => (strains[t.id] || 0) > 0.01);

    return (
      <div style={wrap}>
        <div style={{ padding: "20px 16px 24px" }}>
          {progBar(1)}
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
            <h2 style={{ fontSize: 18, fontWeight: 800, margin: 0 }}>{TEXT.phase2.title}</h2>
            <div style={{ fontSize: 10, fontWeight: 700, color: "#fff", background: "#EF4444", padding: "3px 8px", borderRadius: 4, letterSpacing: 0.5 }}>{TEXT.phase2.liveTag}</div>
          </div>

          {/* 시험 탭 */}
          <div style={{ display: "flex", gap: 4, marginBottom: 14, overflowX: "auto" }}>
            {activeTests.map((t, i) => {
              const on = i === activeIdx;
              const tested = (strains[t.id] || 0) > 0.01;
              return (
                <button key={t.id} onClick={() => setActiveIdx(i)} style={{
                  ...font, padding: "8px 14px", borderRadius: 8, border: `1.5px solid ${on ? t.color : C.borderL}`,
                  background: on ? `${t.color}0C` : C.bg, cursor: "pointer", whiteSpace: "nowrap", minWidth: 0, flex: "0 0 auto",
                }}>
                  <div style={{ fontSize: 12, fontWeight: on ? 700 : 500, color: on ? t.color : C.tx2 }}>{t.label.split(" (")[0]}</div>
                  {tested && <div style={{ fontSize: 9, color: C.tx3, marginTop: 1 }}>체험 완료</div>}
                </button>
              );
            })}
          </div>

          {/* 시료 가압 체험 영역 */}
          <div style={{ background: C.surface, borderRadius: 14, border: `1px solid ${C.borderL}`, padding: "16px 12px 12px", marginBottom: 14 }}>
            {currentTest && (
              <SpecimenPress
                test={currentTest}
                strain={curStrain}
                onStrainChange={setTestStrain}
              />
            )}
          </div>

          {/* 실시간 곡선 */}
          <div style={{ marginBottom: 14 }}>
            <div style={{ fontSize: 12, fontWeight: 700, color: C.tx, marginBottom: 6 }}>{TEXT.phase2.graphTitle}</div>
            <div style={{ background: C.surface, borderRadius: 10, border: `1px solid ${C.borderL}`, overflow: "hidden" }}>
              <LiveGraph tests={activeTests} strains={strains} />
            </div>
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 6 }}>
              {activeTests.map(t => (
                <div key={t.id} style={{ display: "flex", alignItems: "center", gap: 4, fontSize: 10, color: C.tx2 }}>
                  <div style={{ width: 10, height: 3, borderRadius: 1, background: t.color }} />
                  {t.label.split(" (")[0]}
                </div>
              ))}
            </div>
          </div>

          <div style={{ fontSize: 12, color: C.tx3, textAlign: "center", marginBottom: 14, lineHeight: 1.5 }}>
            각 시험 탭을 선택하고 시료를 눌러 곡선을 그려보세요.
            <br />모든 시험을 체험하면 비교 분석으로 넘어갑니다.
          </div>

          <button style={{ ...btnP, opacity: allTested ? 1 : 0.35 }} disabled={!allTested} onClick={() => setPhase(3)}>
            {allTested ? TEXT.phase2.compareBtn : `${activeTests.filter(t => (strains[t.id] || 0) > 0.01).length} / ${activeTests.length} 시험 완료`}
          </button>
        </div>
      </div>
    );
  }

  /* ─── Phase 3: 결과 비교 ─── */
  if (phase === 3) {
    const sPct = (cmpStrain * 100).toFixed(1);
    const modes = [
      { key: "initial", ...TEXT.phase3.modeInitial },
      { key: "secant", ...TEXT.phase3.modeSecant },
      { key: "tangent", ...TEXT.phase3.modeTangent },
    ];
    return (
      <div style={wrap}>
        <div style={{ padding: "20px 16px 24px" }}>
          {progBar(2)}
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 14 }}>
            <div>
              <div style={{ fontSize: 10, fontWeight: 700, color: C.pri, background: C.accBg, display: "inline-block", padding: "3px 8px", borderRadius: 4, marginBottom: 4 }}>{TEXT.phase3.badge}</div>
              <h2 style={{ fontSize: 19, fontWeight: 800, margin: 0 }}>{TEXT.phase3.title}</h2>
            </div>
            <div style={{ fontSize: 28, fontWeight: 900, color: C.pri, lineHeight: 1 }}>
              ×{ratio}
              <div style={{ fontSize: 10, fontWeight: 500, color: C.tx3, textAlign: "right" }}>{TEXT.phase3.ratio}</div>
            </div>
          </div>

          {/* 범례 */}
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginBottom: 8 }}>
            {activeTests.map(t => (
              <div key={t.id} style={{ display: "flex", alignItems: "center", gap: 4, fontSize: 11, color: C.tx2 }}>
                <div style={{ width: 10, height: 3, borderRadius: 1, background: t.color }} />{t.label}
              </div>
            ))}
          </div>

          {/* 비교 그래프 */}
          <div style={{ background: C.surface, borderRadius: 10, border: `1px solid ${C.borderL}`, overflow: "hidden", marginBottom: 6 }}>
            <CompareGraph tests={activeTests} strain={cmpStrain} onStrainChange={setCmpStrain} stiffMode={stiffMode} />
          </div>
          <div style={{ textAlign: "center", fontSize: 10, color: C.tx3, marginBottom: 14 }}>↔ 그래프를 터치하여 변형률 위치를 변경하세요 (ε = {sPct}%)</div>

          {/* 강성 정의 전환 */}
          <div style={{ marginBottom: 14 }}>
            <div style={{ fontSize: 12, fontWeight: 600, color: C.tx2, marginBottom: 6 }}>{TEXT.phase3.stiffDef}</div>
            <div style={{ display: "flex", gap: 5 }}>
              {modes.map(m => {
                const on = stiffMode === m.key;
                return (
                  <button key={m.key} onClick={() => setStiffMode(m.key)} style={{
                    ...font, flex: 1, padding: "9px 4px", borderRadius: 8,
                    background: on ? C.accBg : C.bg, border: `1.5px solid ${on ? C.pri : C.borderL}`, cursor: "pointer",
                  }}>
                    <div style={{ fontSize: 13, fontWeight: on ? 700 : 500, color: on ? C.pri : C.tx2 }}>{m.label}</div>
                    <div style={{ fontSize: 10, color: on ? C.priL : C.tx3, marginTop: 1 }}>{m.sub}</div>
                  </button>
                );
              })}
            </div>
            <div style={{ fontSize: 11, color: C.tx3, textAlign: "center", marginTop: 5 }}>{modes.find(m => m.key === stiffMode)?.tip}</div>
          </div>

          {/* 테이블 */}
          <div style={{ background: C.surface, borderRadius: 10, border: `1px solid ${C.borderL}`, overflow: "hidden", marginBottom: 14 }}>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 56px 56px 56px", padding: "7px 12px", borderBottom: `1px solid ${C.borderL}`, fontSize: 10, fontWeight: 700, color: C.tx3 }}>
              <span>{TEXT.phase3.tableHead.test}</span>
              <span style={{ textAlign: "right" }}>{TEXT.phase3.tableHead.ei}</span>
              <span style={{ textAlign: "right" }}>{TEXT.phase3.tableHead.es}</span>
              <span style={{ textAlign: "right" }}>{TEXT.phase3.tableHead.et}</span>
            </div>
            {cmpData.map(d => {
              const hl = (m) => stiffMode === m;
              return (
                <div key={d.id} style={{ display: "grid", gridTemplateColumns: "1fr 56px 56px 56px", padding: "9px 12px", borderBottom: `1px solid ${C.borderL}`, fontSize: 12, alignItems: "center" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 5 }}>
                    <div style={{ width: 7, height: 7, borderRadius: "50%", background: d.color, flexShrink: 0 }} />
                    <span style={{ fontSize: 11, fontWeight: 600 }}>{d.label.split(" (")[0]}</span>
                  </div>
                  <span style={{ textAlign: "right", fontWeight: hl("initial") ? 800 : 400, color: hl("initial") ? C.pri : C.tx3, fontVariantNumeric: "tabular-nums" }}>{d.Ei}</span>
                  <span style={{ textAlign: "right", fontWeight: hl("secant") ? 800 : 400, color: hl("secant") ? C.pri : C.tx3, fontVariantNumeric: "tabular-nums" }}>{d.sec.toFixed(1)}</span>
                  <span style={{ textAlign: "right", fontWeight: hl("tangent") ? 800 : 400, color: hl("tangent") ? C.pri : C.tx3, fontVariantNumeric: "tabular-nums" }}>{d.tan.toFixed(1)}</span>
                </div>
              );
            })}
          </div>

          {/* 막대 비교 */}
          <div style={{ background: C.surface, borderRadius: 10, border: `1px solid ${C.borderL}`, padding: 14, marginBottom: 14 }}>
            <div style={{ fontSize: 12, fontWeight: 700, marginBottom: 10 }}>{TEXT.phase3.barTitle} (ε = {sPct}%)</div>
            {cmpData.map(d => (
              <div key={d.id} style={{ marginBottom: 8 }}>
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11, marginBottom: 3 }}>
                  <span style={{ color: C.tx2 }}>{d.label}</span>
                  <span style={{ fontWeight: 700, color: d.color }}>{d.sec.toFixed(1)} {TEXT.phase3.unit}</span>
                </div>
                <div style={{ height: 8, background: C.borderL, borderRadius: 4, overflow: "hidden" }}>
                  <div style={{ height: "100%", width: `${(d.sec / (maxSec * 1.1)) * 100}%`, background: d.color, borderRadius: 4, transition: "width 0.3s" }} />
                </div>
              </div>
            ))}
          </div>

          <button style={btnP} onClick={() => setPhase(4)}>결과 해석 보기</button>
        </div>
      </div>
    );
  }

  /* ─── Phase 4: 인사이트 ─── */
  return (
    <div style={wrap}>
      <div style={{ padding: "20px 20px 40px" }}>
        {progBar(3)}
        <div style={{ background: `linear-gradient(135deg, ${C.accBg}, ${C.infoBg})`, borderRadius: 14, padding: "22px 18px", textAlign: "center", marginBottom: 20 }}>
          <div style={{ fontSize: 12, color: C.tx2, marginBottom: 4 }}>동일 시료에서</div>
          <div style={{ fontSize: 44, fontWeight: 900, color: C.pri, lineHeight: 1.1 }}>×{ratio}</div>
          <div style={{ fontSize: 14, fontWeight: 700, color: C.tx, marginTop: 4 }}>강성 차이 발생</div>
          <div style={{ display: "flex", justifyContent: "center", gap: 6, marginTop: 12, flexWrap: "wrap" }}>
            {cmpData.map(d => (
              <div key={d.id} style={{ fontSize: 10, padding: "3px 10px", borderRadius: 5, background: "rgba(255,255,255,0.8)", color: d.color, fontWeight: 700 }}>
                {d.label.split(" (")[0]}: {d.sec.toFixed(1)} MPa
              </div>
            ))}
          </div>
        </div>

        <h3 style={{ fontSize: 16, fontWeight: 800, margin: "0 0 12px" }}>{TEXT.phase4.title}</h3>
        <div style={{ display: "flex", flexDirection: "column", gap: 8, marginBottom: 20 }}>
          {TEXT.phase4.reasons.map((r, i) => (
            <div key={i} style={{ display: "flex", gap: 12, padding: "13px 14px", background: C.surface, borderRadius: 10, border: `1px solid ${C.borderL}` }}>
              <div style={{ width: 26, height: 26, borderRadius: 7, background: C.accBg, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 13, fontWeight: 800, color: C.pri, flexShrink: 0 }}>{i + 1}</div>
              <div>
                <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 2 }}>{r.title}</div>
                <div style={{ fontSize: 12, color: C.tx2, lineHeight: 1.6 }}>{r.desc}</div>
              </div>
            </div>
          ))}
        </div>

        <div style={{ background: C.pri, borderRadius: 12, padding: "14px 16px", marginBottom: 20 }}>
          <div style={{ fontSize: 10, fontWeight: 700, color: "rgba(255,255,255,0.55)", marginBottom: 5, letterSpacing: 1 }}>{TEXT.phase4.insightTitle}</div>
          <div style={{ fontSize: 13, fontWeight: 600, color: "#fff", lineHeight: 1.7 }}>{TEXT.phase4.insight}</div>
        </div>

        <button style={{ ...btnP, background: C.bg, color: C.pri, border: `2px solid ${C.pri}` }} onClick={() => { setPhase(0); setSel([]); setStrains({}); setCmpStrain(0.035); setActiveIdx(0); }}>
          {TEXT.phase4.restart}
        </button>
      </div>
    </div>
  );
}
