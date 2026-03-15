// ═══════════════════════════════════════════════════════════════
// TabRatingPreview.jsx
// App.jsx의 TABS 배열에 추가:
//   { id: "rating", l: "레이팅 변동" }
// App.jsx의 탭 렌더링 부분에 추가:
//   {activeTab === "rating" && <TabRatingPreview data={processed} match={match} />}
// ═══════════════════════════════════════════════════════════════

// ── 상수 ──────────────────────────────────────────────────────

const RANK_TIERS = [
  { rank:"IRON",        min:    0, max:  399, div:4 },
  { rank:"BRONZE",      min:  400, max:  799, div:4 },
  { rank:"SILVER",      min:  800, max: 1199, div:4 },
  { rank:"GOLD",        min: 1200, max: 1599, div:4 },
  { rank:"PLATINUM",    min: 1600, max: 1999, div:4 },
  { rank:"EMERALD",     min: 2000, max: 2399, div:4 },
  { rank:"DIAMOND",     min: 2400, max: 2799, div:4 },
  { rank:"MASTER",      min: 2800, max: 2999, div:1 },
  { rank:"GRANDMASTER", min: 3000, max: 3199, div:1 },
  { rank:"CHALLENGER",  min: 3200, max: 9999, div:1 },
];

const TIER_TO_BASE_MMR = {
  IRON:875, BRONZE:1025, SILVER:1175, GOLD:1325,
  PLATINUM:1475, EMERALD:1625, DIAMOND:1800,
  MASTER:2000, GRANDMASTER:2200, CHALLENGER:2400,
};

const RANK_COLORS = {
  CHALLENGER:"#F4C874", GRANDMASTER:"#CD4545", MASTER:"#9D48E0",
  DIAMOND:"#B9F2FF",    EMERALD:"#00E5B4",     PLATINUM:"#00BFFF",
  GOLD:"#FFD700",       SILVER:"#C0C0C0",      BRONZE:"#CD7F32",
  IRON:"#8B7355",
};

const DIV_NAMES = ["IV","III","II","I"];

// ── ELO 엔진 ──────────────────────────────────────────────────

function mmrToRankInfo(mmr) {
  const m   = Math.max(0, mmr);
  const tier = RANK_TIERS.find(t => m >= t.min && m <= t.max) ?? RANK_TIERS[0];
  if (tier.div === 1) {
    return { rank:tier.rank, division:"", lp: m - tier.min,
             display:`${tier.rank}`, mmr:m };
  }
  const rel  = m - tier.min;
  const dIdx = Math.min(3, Math.floor(rel / 100));
  const lp   = rel % 100;
  return {
    rank:    tier.rank,
    division: DIV_NAMES[dIdx],
    lp,
    display: `${tier.rank} ${DIV_NAMES[dIdx]}`,
    mmr:     m,
  };
}

function getKFactor(gamesPlayed) {
  if (gamesPlayed <  10) return 50;
  if (gamesPlayed <  30) return 35;
  if (gamesPlayed < 100) return 25;
  return 20;
}

function getPerformanceMod(score, isWin) {
  if (isWin) {
    if (score >= 800) return  0.50;
    if (score >= 700) return  0.30;
    if (score >= 600) return  0.20;
    if (score >= 500) return  0.10;
    if (score >= 400) return  0.00;
    return                   -0.20;
  } else {
    if (score >= 700) return  0.30;
    if (score >= 600) return  0.15;
    if (score >= 500) return  0.00;
    if (score >= 400) return -0.15;
    return                   -0.30;
  }
}

function calcElo({ myMMR, oppAvgMMR, isWin, gameScore, gamesPlayed }) {
  const K        = getKFactor(gamesPlayed);
  const expected = 1 / (1 + Math.pow(10, (oppAvgMMR - myMMR) / 400));
  const base     = isWin ? 1 : 0;
  const perfMod  = getPerformanceMod(gameScore, isWin);
  const adjResult = Math.max(0, Math.min(1,
    base + perfMod * (1 - Math.abs(base - expected))
  ));
  const raw   = K * (adjResult - expected);
  const delta = Math.round(Math.max(isWin ? 5 : -45, Math.min(isWin ? 45 : -5, raw)));

  return { delta, K, expected, perfMod, adjResult };
}

// ── 서브 컴포넌트 ──────────────────────────────────────────────

function LPBar({ before, after, color }) {
  const pct = (v) => `${Math.max(0, Math.min(100, v))}%`;
  return (
    <div style={{ position:"relative", height:8, background:"#0A1628",
                  borderRadius:4, overflow:"hidden" }}>
      {/* 이전 LP */}
      <div style={{ position:"absolute", left:0, top:0, bottom:0,
                    width:pct(before), background:"#1E3A5F", borderRadius:4 }} />
      {/* 이후 LP */}
      <div style={{ position:"absolute", left:0, top:0, bottom:0,
                    width:pct(after),  background:color,
                    borderRadius:4, opacity:0.85,
                    transition:"width 0.6s cubic-bezier(0.4,0,0.2,1)" }} />
    </div>
  );
}

function DetailChip({ label, value, color }) {
  return (
    <div style={{ background:"#07090F", border:"1px solid #182040",
                  borderRadius:6, padding:"6px 10px", textAlign:"center",
                  minWidth:72 }}>
      <div style={{ fontSize:9, color:"#4A6080", marginBottom:3,
                    letterSpacing:1 }}>{label}</div>
      <div style={{ fontSize:13, fontWeight:700, color: color ?? "#C8D8F0" }}>
        {value}
      </div>
    </div>
  );
}

// ── 메인 탭 컴포넌트 ──────────────────────────────────────────

function TabRatingPreview({ data, match }) {
  const { results } = data;
  const [gamesInput, setGamesInput] = useState(50);

  const blueWin = match.win_team?.toLowerCase() === "blue";

  // 팀별 평균 MMR
  const getTeamAvgMMR = (side) => {
    const team = results.filter(r =>
      (r.ps.team_side ?? "").toLowerCase() === side
    );
    const sum = team.reduce((s, r) => {
      const tk = parseTierKey(r.playerInfo?.current_tier);
      return s + (TIER_TO_BASE_MMR[tk] ?? 1325);
    }, 0);
    return sum / Math.max(1, team.length);
  };
  const blueAvg = getTeamAvgMMR("blue");
  const redAvg  = getTeamAvgMMR("red");

  // 각 플레이어 계산
  const playerElos = results.map(({ ps, playerInfo, score }) => {
    const isBlue  = (ps.team_side ?? "").toLowerCase() === "blue";
    const isWin   = isBlue === blueWin;
    const myTier  = parseTierKey(playerInfo?.current_tier);
    const myMMR   = TIER_TO_BASE_MMR[myTier] ?? 1325;
    const oppAvg  = isBlue ? redAvg : blueAvg;

    const elo = calcElo({
      myMMR,
      oppAvgMMR: oppAvg,
      isWin,
      gameScore:   score.total_adj,
      gamesPlayed: gamesInput,
    });

    const before = mmrToRankInfo(myMMR);
    const after  = mmrToRankInfo(myMMR + elo.delta);

    return { ps, playerInfo, score, isWin, myMMR, oppAvg, elo, before, after };
  });

  // 팀별 분리
  const blueTeam = playerElos.filter(p => (p.ps.team_side ?? "").toLowerCase() === "blue");
  const redTeam  = playerElos.filter(p => (p.ps.team_side ?? "").toLowerCase() === "red");

  return (
    <div>
      {/* 게임 수 설정 */}
      <div style={{ background:"#0C1020", border:"1px solid #182040",
                    borderRadius:8, padding:"14px 18px", marginBottom:18,
                    display:"flex", alignItems:"center", gap:20, flexWrap:"wrap" }}>
        <div style={{ fontSize:10, color:"#4A6080", letterSpacing:2 }}>
          ▶ 시뮬레이션 설정
        </div>
        <div style={{ display:"flex", alignItems:"center", gap:10 }}>
          <span style={{ fontSize:11, color:"#C8D8F0" }}>누적 게임 수</span>
          <input
            type="range" min={0} max={200} value={gamesInput}
            onChange={e => setGamesInput(Number(e.target.value))}
            style={{ width:120, accentColor:"#00C8FF" }}
          />
          <span style={{ fontSize:13, fontWeight:700, color:"#00C8FF",
                         minWidth:32, textAlign:"right" }}>
            {gamesInput}
          </span>
        </div>
        <div style={{ display:"flex", gap:16, fontSize:10, color:"#4A6080" }}>
          <span>K-Factor:
            <span style={{ color:"#C8D8F0", marginLeft:6, fontWeight:700 }}>
              {getKFactor(gamesInput)}
            </span>
          </span>
          <span>블루 평균:
            <span style={{ color:"#6AB4FF", marginLeft:6, fontWeight:700 }}>
              {Math.round(blueAvg)}
            </span>
          </span>
          <span>레드 평균:
            <span style={{ color:"#FF7070", marginLeft:6, fontWeight:700 }}>
              {Math.round(redAvg)}
            </span>
          </span>
        </div>
      </div>

      {/* 팀별 카드 */}
      {[
        { side:"blue", team:blueTeam, win:blueWin,  label:"🔵 블루팀", accent:"#1E6AFF" },
        { side:"red",  team:redTeam,  win:!blueWin, label:"🔴 레드팀", accent:"#FF3A3A" },
      ].map(({ side, team, win, label, accent }) => (
        <div key={side} style={{ marginBottom:20 }}>

          {/* 팀 헤더 */}
          <div style={{ display:"flex", alignItems:"center", gap:10,
                        marginBottom:10 }}>
            <span style={{ fontSize:11, color: side==="blue" ? "#6AB4FF" : "#FF7070",
                           letterSpacing:2 }}>{label}</span>
            <span style={{ fontSize:10, padding:"2px 8px", borderRadius:3,
                           background: win ? "#6BCB7722" : "#FF6B6B22",
                           color:      win ? "#6BCB77"   : "#FF6B6B",
                           border:`1px solid ${win ? "#6BCB7744":"#FF6B6B44"}` }}>
              {win ? "승리" : "패배"}
            </span>
          </div>

          <div style={{ display:"flex", flexDirection:"column", gap:10 }}>
            {team.map(({ ps, playerInfo, score, isWin, elo, before, after }) => {
              const delta     = elo.delta;
              const deltaColor = delta >= 0 ? "#6BCB77" : "#FF6B6B";
              const rankColor  = RANK_COLORS[after.rank] ?? "#C8D8F0";
              const promoted   = before.rank !== after.rank &&
                RANK_TIERS.findIndex(t => t.rank === after.rank) >
                RANK_TIERS.findIndex(t => t.rank === before.rank);
              const demoted    = before.rank !== after.rank &&
                RANK_TIERS.findIndex(t => t.rank === after.rank) <
                RANK_TIERS.findIndex(t => t.rank === before.rank);

              return (
                <div key={ps.player_id} style={{
                  background:"#0C1020",
                  border:`1px solid ${promoted?"#FFD70055":demoted?"#FF6B6B55":"#182040"}`,
                  borderLeft:`3px solid ${accent}`,
                  borderRadius:8, padding:"14px 16px",
                }}>
                  {/* 상단: 플레이어 정보 + 변동 */}
                  <div style={{ display:"flex", alignItems:"flex-start",
                                justifyContent:"space-between", flexWrap:"wrap", gap:10,
                                marginBottom:12 }}>
                    <div style={{ display:"flex", alignItems:"center", gap:10 }}>
                      <span style={{ fontSize:18 }}>{POS_ICON[ps.position]}</span>
                      <div>
                        <div style={{ fontSize:13, fontWeight:700, color:"#C8D8F0" }}>
                          {playerInfo?.game_name ?? `#${ps.player_id}`}
                        </div>
                        <div style={{ fontSize:10, marginTop:2 }}>
                          <span style={{ color: RANK_COLORS[before.rank] ?? "#C8D8F0" }}>
                            {before.display} {before.lp}LP
                          </span>
                          <span style={{ color:"#1E3A5F", margin:"0 6px" }}>→</span>
                          <span style={{ color: rankColor, fontWeight:700 }}>
                            {after.display} {after.lp}LP
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* MMR 변동 */}
                    <div style={{ textAlign:"right" }}>
                      <div style={{ fontSize:28, fontWeight:700,
                                    color:deltaColor, lineHeight:1 }}>
                        {delta >= 0 ? "+" : ""}{delta}
                      </div>
                      <div style={{ fontSize:9, color:"#4A6080", marginTop:3 }}>
                        MMR {before.mmr} → {before.mmr + delta}
                      </div>
                    </div>
                  </div>

                  {/* LP 바 */}
                  <div style={{ marginBottom:12 }}>
                    <div style={{ display:"flex", justifyContent:"space-between",
                                  fontSize:9, color:"#4A6080", marginBottom:4 }}>
                      <span>이전 {before.lp}LP</span>
                      <span>이후 {after.lp}LP</span>
                    </div>
                    <LPBar before={before.lp} after={after.lp} color={deltaColor} />
                  </div>

                  {/* 상세 보정값 */}
                  <div style={{ display:"flex", gap:6, flexWrap:"wrap" }}>
                    <DetailChip label="게임 점수"
                      value={`${score.total_adj}pt`} color={score.gradeColor} />
                    <DetailChip label="등급"
                      value={score.grade} color={score.gradeColor} />
                    <DetailChip label="기대 승률"
                      value={`${(elo.expected*100).toFixed(1)}%`}
                      color={elo.expected < 0.4 ? "#6BCB77"
                           : elo.expected > 0.6 ? "#FF8C42" : "#C8D8F0"} />
                    <DetailChip label="퍼포먼스"
                      value={`${elo.perfMod>=0?"+":""}${elo.perfMod}`}
                      color={elo.perfMod > 0 ? "#6BCB77"
                           : elo.perfMod < 0 ? "#FF6B6B" : "#4A6080"} />
                    <DetailChip label="K-Factor"
                      value={elo.K} />
                    <DetailChip label="결과"
                      value={isWin ? "✅ WIN" : "❌ LOSS"}
                      color={isWin ? "#6BCB77" : "#FF6B6B"} />
                  </div>

                  {/* 승급/강등 배너 */}
                  {promoted && (
                    <div style={{ marginTop:10, padding:"7px 12px",
                      background:"#FFD70011", border:"1px solid #FFD70044",
                      borderRadius:6, fontSize:11, color:"#FFD700", textAlign:"center" }}>
                      🎉 승급 &nbsp;
                      <span style={{ color: RANK_COLORS[before.rank] }}>
                        {before.display}
                      </span>
                      &nbsp;→&nbsp;
                      <span style={{ color: RANK_COLORS[after.rank], fontWeight:700 }}>
                        {after.display}
                      </span>
                    </div>
                  )}
                  {demoted && (
                    <div style={{ marginTop:10, padding:"7px 12px",
                      background:"#FF6B6B11", border:"1px solid #FF6B6B44",
                      borderRadius:6, fontSize:11, color:"#FF6B6B", textAlign:"center" }}>
                      ⬇ 강등 &nbsp;
                      <span style={{ color: RANK_COLORS[before.rank] }}>
                        {before.display}
                      </span>
                      &nbsp;→&nbsp;
                      <span style={{ color: RANK_COLORS[after.rank], fontWeight:700 }}>
                        {after.display}
                      </span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      ))}

      {/* 하단 요약 테이블 */}
      <div style={{ background:"#0C1020", border:"1px solid #182040",
                    borderRadius:8, overflow:"hidden" }}>
        <div style={{ padding:"9px 14px", fontSize:10, color:"#4A6080",
                      letterSpacing:2, borderBottom:"1px solid #182040" }}>
          ▶ 전체 요약
        </div>
        <div style={{ overflowX:"auto" }}>
          <table style={{ width:"100%", borderCollapse:"collapse", fontSize:11 }}>
            <thead>
              <tr style={{ background:"#07090F" }}>
                {["팀","포지션","소환사","현재 티어","게임 점수",
                  "기대 승률","퍼포먼스","MMR 변동"].map(h => (
                  <th key={h} style={{ padding:"7px 12px", color:"#4A6080",
                    textAlign:"left", fontWeight:400, fontSize:9,
                    letterSpacing:1, whiteSpace:"nowrap" }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {playerElos.map(({ ps, playerInfo, score, elo, before, after }) => {
                const delta = elo.delta;
                const dc    = delta >= 0 ? "#6BCB77" : "#FF6B6B";
                const side  = (ps.team_side ?? "").toLowerCase();
                return (
                  <tr key={ps.player_id}
                      style={{ borderTop:"1px solid #182040" }}>
                    <td style={{ padding:"7px 12px" }}>
                      <span style={{ fontSize:9, padding:"2px 6px", borderRadius:3,
                        background: side==="blue" ? "#1E6AFF22" : "#FF3A3A22",
                        color:      side==="blue" ? "#6AB4FF"   : "#FF7070",
                        border:`1px solid ${side==="blue"?"#1E6AFF44":"#FF3A3A44"}` }}>
                        {side==="blue" ? "블루" : "레드"}
                      </span>
                    </td>
                    <td style={{ padding:"7px 12px" }}>{POS_ICON[ps.position]}</td>
                    <td style={{ padding:"7px 12px", color:"#00C8FF",
                                 whiteSpace:"nowrap" }}>
                      {playerInfo?.game_name ?? `#${ps.player_id}`}
                    </td>
                    <td style={{ padding:"7px 12px",
                                 color: RANK_COLORS[before.rank] ?? "#C8D8F0",
                                 whiteSpace:"nowrap" }}>
                      {before.display} {before.lp}LP
                    </td>
                    <td style={{ padding:"7px 12px", color:score.gradeColor }}>
                      {score.total_adj}pt ({score.grade})
                    </td>
                    <td style={{ padding:"7px 12px",
                                 color: elo.expected < 0.4 ? "#6BCB77"
                                      : elo.expected > 0.6 ? "#FF8C42" : "#C8D8F0" }}>
                      {(elo.expected*100).toFixed(1)}%
                    </td>
                    <td style={{ padding:"7px 12px",
                                 color: elo.perfMod > 0 ? "#6BCB77"
                                      : elo.perfMod < 0 ? "#FF6B6B" : "#4A6080" }}>
                      {elo.perfMod >= 0 ? "+" : ""}{elo.perfMod}
                    </td>
                    <td style={{ padding:"7px 12px", fontWeight:700, color:dc }}>
                      {delta >= 0 ? "+" : ""}{delta}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
