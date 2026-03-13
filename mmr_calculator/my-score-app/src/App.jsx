// ═══════════════════════════════════════════════════════════════
// src/App.jsx  ─  SCORE ENGINE v2.0
// 수정 내용: 신규 지표 전면 반영
//   A4 bounty / B3 dpg / C4 CS리드 / C5 레벨리드 / C6~C8
//   D3 카정분리 / D5 로밍 / E1~E3 / F2 mitigated / F3 구조물
//   DEAD_PENALTY / SURVIVAL_BONUS
// ═══════════════════════════════════════════════════════════════
import { useState, useEffect, Component } from "react";
import { SUPABASE_URL, SUPABASE_KEY } from "./config.js";

// ═══════════════════════════════════════════════════════════════
// CONSTANTS
// ═══════════════════════════════════════════════════════════════
const TIER_MMR = {
  IRON: 0,
  BRONZE: 400,
  SILVER: 800,
  GOLD: 1200,
  PLATINUM: 1600,
  EMERALD: 2000,
  DIAMOND: 2400,
  MASTER: 2800,
  GRANDMASTER: 3200,
  CHALLENGER: 3600,
};
const TIER_COLORS = {
  CHALLENGER: "#F4C874",
  GRANDMASTER: "#CD4545",
  MASTER: "#9D48E0",
  DIAMOND: "#B9F2FF",
  EMERALD: "#00E5B4",
  PLATINUM: "#00BFFF",
  GOLD: "#FFD700",
  SILVER: "#C0C0C0",
  BRONZE: "#CD7F32",
  IRON: "#8B7355",
};
const ROLE_TARGETS = {
  TOP: {
    kp: 0.55,
    dmg: 0.22,
    gpm: 400,
    cc: 20,
    absorb: 0.3,
    cw: 1.0,
    vs: 1.2,
    wk: 0.8,
    dpg: 1.2,
    dead: 0.1,
    dpm: null,
    life: null,
    ds: 0.22,
    ddRatio: 8000,
    csRatio: 0.55,
    objRate: 0.7,
    wPer5: 0.8,
    cwPer10: 0.8,
  },
  JUG: {
    kp: 0.7,
    dmg: 0.18,
    gpm: 370,
    cc: 15,
    absorb: 0.2,
    cw: 1.0,
    vs: 1.5,
    wk: 1.2,
    dpg: 1.0,
    dead: 0.07,
    dpm: null,
    life: null,
    ds: 0.15,
    ddRatio: 7000,
    csRatio: 0.4,
    objRate: 0.9,
    wPer5: 1.2,
    cwPer10: 0.8,
  },
  MID: {
    kp: 0.55,
    dmg: 0.28,
    gpm: 410,
    cc: 8,
    absorb: 0.15,
    cw: 1.0,
    vs: 1.0,
    wk: 0.8,
    dpg: 1.8,
    dead: 0.08,
    dpm: 500,
    life: 0.5,
    ds: 0.18,
    ddRatio: 10000,
    csRatio: 0.5,
    objRate: 0.75,
    wPer5: 0.8,
    cwPer10: 0.8,
  },
  ADC: {
    kp: 0.55,
    dmg: 0.28,
    gpm: 460,
    cc: 8,
    absorb: 0.15,
    cw: 1.0,
    vs: 1.0,
    wk: 0.8,
    dpg: 1.8,
    dead: 0.08,
    dpm: 600,
    life: 0.5,
    ds: 0.18,
    ddRatio: 12000,
    csRatio: 0.62,
    objRate: 0.7,
    wPer5: 0.8,
    cwPer10: 0.8,
  },
  SUP: {
    kp: 0.7,
    dmg: 0.1,
    gpm: 260,
    cc: 30,
    absorb: 0.2,
    cw: 2.0,
    vs: 3.5,
    wk: 1.5,
    dpg: 0.5,
    dead: 0.14,
    dpm: 200,
    life: 0.4,
    ds: 0.3,
    ddRatio: 4000,
    csRatio: 0.12,
    objRate: 0.8,
    wPer5: 2.5,
    cwPer10: 2.0,
  },
};

// 리스폰 대기시간 BRW 테이블 (레벨 1~9, 초 단위)
const BRW_TABLE = [10, 10, 12, 12, 14, 16, 20, 25, 28];

// 페이즈별 사망 가중치 (역할 × 페이즈)
const DEAD_PHASE_WEIGHT = {
  TOP: { early: 2.0, mid: 1.5, late: 1.0 },
  JUG: { early: 3.0, mid: 2.0, late: 1.0 },
  MID: { early: 2.5, mid: 1.5, late: 1.0 },
  ADC: { early: 2.5, mid: 1.5, late: 1.0 },
  SUP: { early: 1.5, mid: 1.2, late: 1.0 },
};
const CAT_C = {
  A: "#FF6B6B",
  B: "#FFD93D",
  C: "#6BCB77",
  D: "#4D96FF",
  E: "#C77DFF",
  F: "#FF9F43",
};
const CAT_L = {
  A: "전투 기여",
  B: "경제 효율",
  C: "라인전",
  D: "동선/정글",
  E: "비전",
  F: "팀 지원",
};
const CAT_M = { A: 250, B: 180, C: 220, D: 100, E: 120, F: 150 };
const POS_ICON = { TOP: "⬆", JUG: "🌿", MID: "⚡", ADC: "🎯", SUP: "🛡" };
const GRADE_C = {
  "S+": "#FFD700",
  S: "#E0E8FF",
  "A+": "#00E5FF",
  A: "#64B5F6",
  B: "#81C784",
  C: "#EF5350",
};
const S = {
  bg: "#07090F",
  panel: "#0C1020",
  border: "#182040",
  accent: "#00C8FF",
  dim: "#1E3A5F",
  text: "#C8D8F0",
  muted: "#4A6080",
  font: "'Courier New','Lucida Console',monospace",
};

// ═══════════════════════════════════════════════════════════════
// ELO 시스템 상수
// ═══════════════════════════════════════════════════════════════
const RANK_TIERS = [
  { rank: "IRON", min: 0, max: 399, div: 4 },
  { rank: "BRONZE", min: 400, max: 799, div: 4 },
  { rank: "SILVER", min: 800, max: 1199, div: 4 },
  { rank: "GOLD", min: 1200, max: 1599, div: 4 },
  { rank: "PLATINUM", min: 1600, max: 1999, div: 4 },
  { rank: "EMERALD", min: 2000, max: 2399, div: 4 },
  { rank: "DIAMOND", min: 2400, max: 2799, div: 4 },
  { rank: "MASTER", min: 2800, max: 2999, div: 1 },
  { rank: "GRANDMASTER", min: 3000, max: 3199, div: 1 },
  { rank: "CHALLENGER", min: 3200, max: 9999, div: 1 },
];
const DIV_NAMES = ["IV", "III", "II", "I"];

// ═══════════════════════════════════════════════════════════════
// TIMELINE ENGINE
// ═══════════════════════════════════════════════════════════════
const POS_IDX = { TOP: 0, JUG: 1, MID: 2, ADC: 3, SUP: 4 };

function getParticipantIdx(teamSide, position) {
  // ✅ FIX: toLowerCase() 후 소문자로 비교
  const base = (teamSide || "").toLowerCase() === "blue" ? 1 : 6;
  return base + (POS_IDX[(position || "TOP").toUpperCase()] ?? 0);
}

function getFrameAt(timeline, targetMs) {
  if (!Array.isArray(timeline) || timeline.length === 0) return null;
  return timeline.reduce((best, f) => {
    const diff = Math.abs((f.timestamp ?? 0) - targetMs);
    const bdiff = Math.abs((best.timestamp ?? 0) - targetMs);
    return diff < bdiff ? f : best;
  }, timeline[0]);
}

function getAt15(timeline, participantIdx) {
  const frame = getFrameAt(timeline, 900000);
  if (!frame)
    return { xp: null, gold: null, damage: null, pos: null, cs: null };
  const p = frame[String(participantIdx)];
  if (!p) return { xp: null, gold: null, damage: null, pos: null, cs: null };
  return {
    xp: p.xp ?? null,
    gold: p.gold ?? null,
    damage: p.damage ?? null,
    pos: p.pos ?? null,
    cs: (p.minionsKilled ?? 0) + (p.jungleMinionsKilled ?? 0),
  };
}

const BLUE_ENEMY_BASE = { x: 14000, y: 14000 };
const RED_ENEMY_BASE = { x: 500, y: 500 };

// ═══════════════════════════════════════════════════════════════
// 맵 홈 영역 판정 — Python 시각화 코드와 동일한 좌표계
//   grid_size  = 14820
//   BASE_RADIUS = 5500   (본진 우물 반경)
//   LANE_WIDTH  = 2500   (라인 두께)
//   CORNER_SIZE = 5000   (코너 분기점)
//   MID_WIDTH   = 2000   (미드 대각선 반폭)
//   inner_r     = 2500   (CORNER_SIZE - LANE_WIDTH)
// ═══════════════════════════════════════════════════════════════
const MAP_G = 14820;
const MAP_BR = 5500; // BASE_RADIUS
const MAP_LW = 2500; // LANE_WIDTH
const MAP_CS = 5000; // CORNER_SIZE
const MAP_MW = 2000; // MID_WIDTH
const MAP_IR = 2500; // inner_r = CORNER_SIZE - LANE_WIDTH

/** 좌하단(블루) 본진 또는 우상단(레드) 본진 영역 판정 */
function isBaseZone(x, y) {
  return (
    x * x + y * y < MAP_BR * MAP_BR ||
    (MAP_G - x) * (MAP_G - x) + (MAP_G - y) * (MAP_G - y) < MAP_BR * MAP_BR
  );
}

/** TOP 홈 영역 판정 (수직 구간 + 수평 구간 + 좌상단 곡선 코너) */
function isTopHome(x, y) {
  if (isBaseZone(x, y)) return false;
  // 수직 구간: 좌측 벽
  if (x < MAP_LW && y >= MAP_BR && y <= MAP_G - MAP_CS) return true;
  // 수평 구간: 상단 벽
  if (y > MAP_G - MAP_LW && x >= MAP_CS && x <= MAP_G - MAP_BR) return true;
  // 좌상단 곡선 코너
  if (x < MAP_CS && y > MAP_G - MAP_CS) {
    const dx = x - MAP_CS,
      dy = y - (MAP_G - MAP_CS);
    if (dx * dx + dy * dy > MAP_IR * MAP_IR) return true;
  }
  return false;
}

/** BOT/SUP 홈 영역 판정 (수직 구간 + 수평 구간 + 우하단 곡선 코너) */
function isBotHome(x, y) {
  if (isBaseZone(x, y)) return false;
  // 수직 구간: 우측 벽
  if (x > MAP_G - MAP_LW && y >= MAP_CS && y <= MAP_G - MAP_BR) return true;
  // 수평 구간: 하단 벽
  if (y < MAP_LW && x >= MAP_BR && x <= MAP_G - MAP_CS) return true;
  // 우하단 곡선 코너
  if (x > MAP_G - MAP_CS && y < MAP_CS) {
    const dx = x - (MAP_G - MAP_CS),
      dy = y - MAP_CS;
    if (dx * dx + dy * dy > MAP_IR * MAP_IR) return true;
  }
  return false;
}

/** MID 홈 영역 판정 (대각선 ±MID_WIDTH) */
function isMidHome(x, y) {
  if (isBaseZone(x, y)) return false;
  return Math.abs(x - y) < MAP_MW;
}

/**
 * 역할별 홈 영역 판정
 * JUG는 홈 영역 개념 없음 → 항상 false (모든 위치가 유효 개입 대상)
 */
function isHomeZone(role, x, y) {
  switch (role) {
    case "TOP":
      return isTopHome(x, y);
    case "ADC":
    case "BOT":
    case "SUP":
      return isBotHome(x, y);
    case "MID":
      return isMidHome(x, y);
    default:
      return false; // JUG
  }
}

/**
 * kill_timeline 이벤트에서 플레이어의 타라인 개입 횟수 계산
 * @param {Array}  killTimeline  - match.kill_timeline 파싱 결과
 * @param {number} participantId - 내 participant_id (1~10)
 * @param {string} role          - 역할 (TOP/JUG/MID/BOT/SUP)
 * @param {number} tsFrom        - 시작 timestamp (ms)
 * @param {number} tsTo          - 종료 timestamp (ms), -1이면 끝까지
 * @returns {{ kills: number, assists: number, total: number }}
 */
function countAwayKillEvents(killTimeline, participantId, role, tsFrom, tsTo) {
  if (!Array.isArray(killTimeline) || killTimeline.length === 0) {
    return { kills: 0, assists: 0, total: 0 };
  }
  let kills = 0,
    assists = 0;
  for (const ev of killTimeline) {
    const ts = ev.timestamp ?? ev.ts ?? 0;
    if (ts < tsFrom) continue;
    if (tsTo !== -1 && ts > tsTo) continue;
    const pos = ev.position ?? ev.pos ?? null;
    if (!pos) continue;
    const { x, y } = pos;
    // 홈 영역이거나 본진이면 제외 (타라인이 아님)
    if (isBaseZone(x, y)) continue;
    if (isHomeZone(role, x, y)) continue;
    // 킬러 또는 어시스트 여부 확인
    const isKiller = (ev.killerId ?? ev.killer_id ?? ev.kill) === participantId;
    const assistArr =
      ev.assistingParticipantIds ?? ev.assist_ids ?? ev.assist ?? [];
    const isAssist =
      Array.isArray(assistArr) && assistArr.includes(participantId);
    if (isKiller) kills++;
    if (isAssist) assists++;
  }
  return { kills, assists, total: kills + assists };
}

function calcMoveEfficiency(timeline, participantIdx, teamSide) {
  if (!Array.isArray(timeline) || timeline.length < 3) return 0.6;
  const frames = timeline
    .filter((f) => f[String(participantIdx)]?.pos)
    .map((f) => ({
      ts: f.timestamp,
      ...f[String(participantIdx)].pos,
      dmg: f[String(participantIdx)].damage ?? 0,
    }));
  if (frames.length < 2) return 0.6;
  let totalDist = 0,
    effectiveDist = 0;
  // ✅ FIX: toLowerCase() 후 소문자로 비교
  const enemyBase =
    (teamSide || "").toLowerCase() === "blue"
      ? BLUE_ENEMY_BASE
      : RED_ENEMY_BASE;
  for (let i = 1; i < frames.length; i++) {
    const dx = frames[i].x - frames[i - 1].x,
      dy = frames[i].y - frames[i - 1].y;
    const dist = Math.sqrt(dx * dx + dy * dy);
    totalDist += dist;
    const prevD = Math.sqrt(
      (frames[i - 1].x - enemyBase.x) ** 2 +
        (frames[i - 1].y - enemyBase.y) ** 2,
    );
    const curD = Math.sqrt(
      (frames[i].x - enemyBase.x) ** 2 + (frames[i].y - enemyBase.y) ** 2,
    );
    const inCombat = frames[i].dmg - frames[i - 1].dmg > 500;
    effectiveDist += dist * (inCombat ? 1.0 : prevD - curD > 0 ? 0.85 : 0.5);
  }
  return totalDist === 0 ? 0.6 : Math.min(0.95, effectiveDist / totalDist);
}

// ── 신규 유틸 함수 ───────────────────────────────────────────────

// [2-A] quest_time "MM:SS" → 초 단위
function parseQuestTime(str) {
  if (!str || str === "") return null;
  const parts = str.split(":");
  if (parts.length !== 2) return null;
  const [min, sec] = parts.map(Number);
  if (isNaN(min) || isNaN(sec)) return null;
  return min * 60 + sec;
}

// [2-B] BRW 계산
function getBRW(level) {
  if (level <= 9) return BRW_TABLE[Math.max(0, level - 1)];
  return level * 2.5 + 7.5;
}

// [2-C] 사망 시 예상 리스폰 시간 (초)
function getDeathTime(level, timestamp_ms) {
  const t = timestamp_ms / 60000;
  const brw = getBRW(level);
  if (t < 15) return brw;
  let tif = (t - 15) * 2 * 0.00425;
  if (t > 30) tif += (t - 30) * 2 * 0.003;
  if (t > 45) tif += (t - 45) * 2 * 0.0145;
  tif = Math.min(tif, 0.5);
  return brw + brw * tif;
}

// [2-D] level_timeline에서 특정 시점 레벨 조회
function getLevelAt(participantId, timestamp, levelTimeline) {
  if (!Array.isArray(levelTimeline)) return 1;
  const events = levelTimeline.filter(
    (e) => e.participantId === participantId && e.timestamp <= timestamp,
  );
  if (events.length === 0) return 1;
  return events[events.length - 1].level;
}

// [2-E] 게임 시간 → 페이즈
function getPhase(timestamp_ms) {
  if (timestamp_ms < 900000) return "early";
  if (timestamp_ms < 1800000) return "mid";
  return "late";
}

// [2-F] 페이즈별 사망 시간 산출
function calcAdjustedDeadPhase(
  participantId,
  killTimeline,
  levelTimeline,
  totalTimeSpentDead,
) {
  if (!Array.isArray(killTimeline)) return { early: 0, mid: 0, late: 0 };
  const deaths = killTimeline.filter((e) => e.victimId === participantId);
  const est = { early: 0, mid: 0, late: 0 };
  for (const d of deaths) {
    const level = getLevelAt(participantId, d.timestamp, levelTimeline);
    const dt = getDeathTime(level, d.timestamp);
    est[getPhase(d.timestamp)] += dt;
  }
  const totalEst = est.early + est.mid + est.late;
  if (totalEst === 0) return est;
  const actual = totalTimeSpentDead ?? totalEst;
  const ratio = actual / totalEst;
  if (ratio >= 0.85 && ratio <= 1.15) return est;
  return {
    early: actual * (est.early / totalEst),
    mid: actual * (est.mid / totalEst),
    late: actual * (est.late / totalEst),
  };
}

// [2-G] 첫 포탑 timestamp 조회 (turret_timeline 기반)
function getFirstTurretInfo(turretTimeline, playStats, getIdx) {
  const killer = (playStats ?? []).find((p) => p.first_tower_kill === true);
  if (killer) {
    const pid = getIdx(killer.team_side, killer.position);
    const evt = (turretTimeline ?? [])
      .filter((e) => e.buildingType === "TOWER_BUILDING" && e.killerId === pid)
      .sort((a, b) => a.timestamp - b.timestamp)[0];
    if (evt) return evt.timestamp;
  }
  const fallback = (turretTimeline ?? [])
    .filter((e) => e.buildingType === "TOWER_BUILDING" && e.killerId !== 0)
    .sort((a, b) => a.timestamp - b.timestamp)[0];
  return fallback?.timestamp ?? null;
}

// ═══════════════════════════════════════════════════════════════
// SUPABASE CLIENT
// ═══════════════════════════════════════════════════════════════
function sbClient(url, key) {
  const h = {
    apikey: key,
    Authorization: `Bearer ${key}`,
    "Content-Type": "application/json",
  };
  async function q(table, cols = "*", filters = [], order = null, lim = null) {
    let u = `${url}/rest/v1/${table}?select=${encodeURIComponent(cols)}`;
    filters.forEach((f) => (u += `&${f}`));
    if (order) u += `&order=${order}`;
    if (lim) u += `&limit=${lim}`;
    const r = await fetch(u, { headers: h });
    if (!r.ok) throw new Error(`[${r.status}] ${await r.text()}`);
    return r.json();
  }
  return {
    getMatches: (lim = 30) =>
      q(
        "matches",
        "match_id,game_date,game_duration,win_team,series_id,series_type,game_version",
        [],
        "game_date.desc",
        lim,
      ),
    getMatch: (id) => q("matches", "*", [`match_id=eq.${id}`]),
    getPlayStats: (id) => q("play_stats", "*", [`match_id=eq.${id}`]),
    getPlayers: (ids) =>
      q(
        "players",
        "player_id,real_name,game_name,main_position,current_tier,peak_tier,team_id",
        [`player_id=in.(${ids.join(",")})`],
      ),
  };
}

// ═══════════════════════════════════════════════════════════════
// SCORE ENGINE
// ═══════════════════════════════════════════════════════════════
function parseTierKey(str) {
  if (!str) return "GOLD";
  const k = (str || "").toUpperCase().split(/[\s_]/)[0];
  return TIER_MMR[k] !== undefined ? k : "GOLD";
}
function getMmr(tier) {
  return TIER_MMR[parseTierKey(tier)] ?? 1200;
}

// detectFirstTower 제거 → getFirstTurretInfo + play_stats.first_tower_kill/assist 직접 사용

function calcScore(
  ps,
  playerInfo,
  opp,
  oppInfo,
  match,
  teamStats,
  allPlayStats,
) {
  const role = (ps.position || "TOP").toUpperCase();
  const t = ROLE_TARGETS[role] ?? ROLE_TARGETS.TOP;
  const durMin = Math.max(1, (match.game_duration || 1800) / 60);
  const timeline = match.timeline;
  const killTimeline = match.kill_timeline ?? [];
  const levelTimeline = match.level_timeline ?? [];
  const turretTimeline = match.turret_timeline ?? [];

  const myIdx = getParticipantIdx(ps.team_side, ps.position);
  const oppIdx = opp ? getParticipantIdx(opp.team_side, opp.position) : null;
  const myParticipantId = myIdx;
  const oppParticipantId = oppIdx;

  const my15 = getAt15(timeline, myIdx);
  const opp15 = oppIdx
    ? getAt15(timeline, oppIdx)
    : { xp: null, gold: null, damage: null, cs: null };
  const raw = {};

  // ── A. 전투 기여 ────────────────────────────────────────────
  const tkills = Math.max(1, teamStats.kills);
  const kp = (ps.kills + ps.assists) / tkills;
  raw.A1 = Math.min(
    100,
    (kp / t.kp) * 85 + (kp > 0.9 ? 15 : kp > 0.8 ? 10 : 0),
  );

  const tdeaths = Math.max(1, teamStats.deaths);
  const ds = ps.deaths / tdeaths;
  raw.A2 = Math.max(-50, Math.min(40, -(ds - 0.2) * 250));

  const tdmg = Math.max(1, teamStats.damage);
  const dmgShare = (ps.damage_dealt || 0) / tdmg;
  raw.A3 = Math.min(
    100,
    (dmgShare / t.dmg) * 80 + (teamStats.topDmgId === ps.player_id ? 10 : 0),
  );

  // A4 현상금 킬
  let bountyScore = 0;
  for (const evt of killTimeline) {
    const bounty = evt.bounty ?? 0;
    if (bounty < 2) continue;
    const killerId = evt.killerId ?? evt.killer_id ?? evt.kill;
    const assistArr =
      evt.assistingParticipantIds ?? evt.assist_ids ?? evt.assist ?? [];
    if (killerId === myParticipantId) bountyScore += bounty * 3;
    else if (Array.isArray(assistArr) && assistArr.includes(myParticipantId))
      bountyScore += bounty * 1.5;
  }
  raw.A4 = Math.min(30, bountyScore);

  // ── B. 경제 효율 ────────────────────────────────────────────
  const gpm = (ps.gold_earned || 0) / durMin;
  raw.B1 = Math.min(75, (gpm / t.gpm) * 60);

  const ge = ps.gold_earned > 0 ? (ps.gold_spent || 0) / ps.gold_earned : 0;
  raw.B2 = Math.min(75, ge * 70) + (ge < 0.7 ? -10 : 0);

  const dpg = ps.gold_earned > 0 ? (ps.damage_dealt || 0) / ps.gold_earned : 0;
  raw.B3 = Math.min(30, (dpg / t.dpg) * 25);

  // ── C. 라인전 성과 ───────────────────────────────────────────
  raw.C1 =
    my15.xp !== null && opp15.xp !== null
      ? Math.max(-20, Math.min(40, ((my15.xp - opp15.xp) / 500) * 40))
      : 0;
  raw.C2 =
    my15.gold !== null && opp15.gold !== null
      ? Math.max(-20, Math.min(40, ((my15.gold - opp15.gold) / 500) * 40))
      : 0;
  raw.C3 =
    my15.damage !== null && opp15.damage !== null
      ? Math.max(-15, Math.min(30, ((my15.damage - opp15.damage) / 1000) * 30))
      : 0;

  // C4 CS 리드 @15
  raw.C4 =
    my15.cs !== null && opp15.cs !== null
      ? Math.max(-15, Math.min(30, ((my15.cs - opp15.cs) / 10) * 20))
      : 0;

  // C5 레벨 리드 @15
  const myLv15 = getLevelAt(myParticipantId, 900000, levelTimeline);
  const oppLv15 = oppParticipantId
    ? getLevelAt(oppParticipantId, 900000, levelTimeline)
    : myLv15;
  raw.C5 = Math.max(-10, Math.min(20, (myLv15 - oppLv15) * 10));

  // C6 솔로킬
  raw.C6 = Math.min(40, (ps.solo_kills || 0) * 12);

  // C7 첫 포탑 (turret_timeline 기반)
  const firstTurretTime = getFirstTurretInfo(
    turretTimeline,
    allPlayStats,
    getParticipantIdx,
  );
  const isFtKill = ps.first_tower_kill === true;
  const isFtAssist = ps.first_tower_assist === true;
  const ftEarly = firstTurretTime !== null && firstTurretTime < 900000;
  raw.C7 = Math.min(
    60,
    isFtKill
      ? 50 + (ftEarly ? 10 : 0)
      : isFtAssist
        ? 25 + (ftEarly ? 10 : 0)
        : 0,
  );

  // C8 퀘스트 완료 시간
  const myQT = parseQuestTime(ps.quest_time);
  const oppQT = opp ? parseQuestTime(opp.quest_time) : null;
  raw.C8 =
    myQT !== null && oppQT !== null
      ? Math.max(-10, Math.min(20, ((oppQT - myQT) / 60) * 15))
      : 0;

  // ── D. 맵 개입 — kill_timeline 홈존 좌표 기반 ───────────────
  //  기준: Python 시각화 코드와 동일한 좌표계
  //    isHomeZone(role, x, y) → 홈 라인 내 위치 → 제외
  //    타라인 = 홈존 밖 + 본진 밖에서 킬/어시스트 발생

  // D_early: 0~15분 타라인 킬/어시스트
  const dEarly = countAwayKillEvents(
    killTimeline,
    myParticipantId,
    role,
    0,
    900000,
  );
  // D_late:  15~25분 타라인 킬/어시스트  (라인전 해체 구간)
  const dLate = countAwayKillEvents(
    killTimeline,
    myParticipantId,
    role,
    900000,
    1500000,
  );
  // D_split: 25분~ 타라인 킬/어시스트 (스플릿/후반 운영)
  const dSplit = countAwayKillEvents(
    killTimeline,
    myParticipantId,
    role,
    1500000,
    -1,
  );

  // fallback: kill_timeline 없을 때 기존 API 필드 활용
  const earlyFallback = ps.kills_early_roaming || 0;
  const earlyCount = killTimeline.length > 0 ? dEarly.total : earlyFallback;
  const lateCount = killTimeline.length > 0 ? dLate.total : 0;
  const splitCount = killTimeline.length > 0 ? dSplit.total : 0;

  // JUG는 D_early 대신 C' 카테고리로 대체 → D_early 감점 없음, 개입은 전 맵 허용
  // JUG의 D 점수: 0~15분 킬/어시 (홈존 개념 없이 모든 킬 유효)
  const jugEarlyAll =
    role === "JUG"
      ? killTimeline.length > 0
        ? killTimeline.filter((e) => {
            const ts = e.timestamp ?? e.ts ?? 0;
            if (ts > 900000) return false;
            const isK =
              (e.killerId ?? e.killer_id ?? e.kill) === myParticipantId;
            const assistArr =
              e.assistingParticipantIds ?? e.assist_ids ?? e.assist ?? [];
            const isA =
              Array.isArray(assistArr) && assistArr.includes(myParticipantId);
            return isK || isA;
          }).length
        : (ps.kills_early_jungle || 0) + earlyFallback
      : 0;

  // 점수 계산
  // D_early 배점 55pt: 킬 8pt + 어시 4pt (cap)
  raw.D_early =
    role === "JUG"
      ? Math.min(55, jugEarlyAll * 6)
      : Math.min(
          55,
          dEarly.kills * 8 + dEarly.assists * 4 || earlyFallback * 8,
        ); // fallback

  // D_late 배점 25pt: 라인전 해체 구간 로밍
  raw.D_late = Math.min(25, lateCount * 7 || 0);

  // D_split 배점 20pt: 25분~ 스플릿/원거리 개입
  raw.D_split = Math.min(20, splitCount * 7 || 0);

  // D1 비활성 (kill_timeline 기반으로 대체됨)
  const moveEff = calcMoveEfficiency(timeline, myIdx, ps.team_side);
  raw.D1 = 0;
  raw.D5 = raw.D_early; // 하위 호환

  // ── C'. 정글 전용 추가 지표 ──────────────────────────────────
  raw.C_scuttle = 0;
  raw.C_camp = 0;
  raw.C6_jug = 0;
  raw.C7_jug = 0;
  raw.C8_jug = 0;
  // 하위 호환 (더 이상 점수에 반영 안 됨)
  raw.D2_scuttle = 0;
  raw.D3 = 0;
  raw.D3_small = 0;
  raw.D3_large = 0;
  raw.D4 = 0;

  // JUG용 캠프 통계 (meta 표시용, JUG 여부 무관하게 계산)
  const myTotalCS = ps.cs || 0;
  const myEnemyCS =
    (ps.enemy_jungle_minions_kills || 0) + (ps.enemy_jungle_monster_kills || 0);
  const myOwnCS = Math.max(0, myTotalCS - myEnemyCS);
  const myInvRate = myEnemyCS / Math.max(1, myTotalCS);
  const oppTotalCS = opp ? opp.cs || 0 : 0;
  const oppEnemyCS = opp
    ? (opp.enemy_jungle_minions_kills || 0) +
      (opp.enemy_jungle_monster_kills || 0)
    : 0;
  const oppOwnCS = Math.max(0, oppTotalCS - oppEnemyCS);
  const oppInvRate = oppEnemyCS / Math.max(1, Math.max(1, oppTotalCS));

  if (role === "JUG") {
    // C'3: 바위게 점유율 (D에서 C'로 이동)
    //   추정 총 바위게 수: 5분마다 2마리(블루/레드 각 1) → 게임당 약 durMin/5마리
    const estScuttles = Math.max(1, Math.floor(durMin / 5));
    raw.C_scuttle = Math.min(
      30,
      ((ps.scuttle_crab_kills || 0) / estScuttles) * 50,
    );

    // C'4: 정글 캠프 리드 @15 + 카정 성공률 비교
    //   파트A: @15 CS 리드 (타임라인) — 8캠프 차이 = 만점 25pt
    const csLead15 =
      my15.cs !== null && opp15.cs !== null ? my15.cs - opp15.cs : 0;
    const csScore = Math.max(-20, Math.min(25, (csLead15 / 8) * 20));
    //   파트B: 카정 성공률 리드 — 20% 차이 = 만점 20pt
    const invLead = myInvRate - oppInvRate;
    const invScore = Math.max(-10, Math.min(20, invLead * 100));
    raw.C_camp = Math.max(-10, Math.min(45, csScore + invScore));

    // C'5: 솔로킬
    raw.C6_jug = Math.min(25, (ps.solo_kills || 0) * 10);

    // C'6: 첫 포탑 (킬 or 어시스트)
    raw.C7_jug = ps.first_tower_kill ? 20 : ps.first_tower_assist ? 15 : 0;

    // C'7: 퀘스트 클리어 리드 — 1분 먼저 클리어 = +20pt (cap 30)
    const qMyJ = parseQuestTime(ps.quest_time);
    const qOppJ = opp ? parseQuestTime(opp.quest_time) : null;
    raw.C8_jug =
      qMyJ !== null && qOppJ !== null
        ? Math.max(-15, Math.min(30, ((qOppJ - qMyJ) / 60) * 20))
        : 0;
  }

  // ── E. 비전 ──────────────────────────────────────────────────
  const vsPM = (ps.vision_score || 0) / durMin;
  raw.E1 = Math.min(50, (vsPM / t.vs) * 45);

  const cwP10 = (ps.vision_wards_bought || 0) / (durMin / 10);
  raw.E2 = Math.min(40, (cwP10 / t.cw) * 35);

  const wkPer5 = (ps.wards_killed || 0) / (durMin / 5);
  raw.E3 = Math.min(30, (wkPer5 / t.wk) * 25);

  // E_scuttle: 라이너 바위게 보너스 (JUG 제외) — 1마리당 +8pt, cap 20pt
  raw.E_scuttle =
    role !== "JUG" ? Math.min(20, (ps.scuttle_crab_kills || 0) * 8) : 0;

  // ── F. 팀 지원 ────────────────────────────────────────────────
  raw.F1 = Math.min(75, ((ps.total_time_cc_dealt || 0) / durMin / t.cc) * 65);

  const myAbsorb =
    (ps.total_damage_taken || 0) + (ps.damage_self_mitigated || 0) * 0.5;
  const teamAbsorb = Math.max(1, teamStats.absorption);
  raw.F2 = Math.min(75, (myAbsorb / (teamAbsorb / 5) / t.absorb) * 65);

  const structScore =
    (ps.turret_takedowns || 0) * 2 + (ps.inhibitor_takedowns || 0) * 5;
  raw.F3 = Math.min(40, (structScore / durMin) * 10);

  // ── 카테고리 합산 ─────────────────────────────────────────────
  const cats_raw = {
    A: Math.min(250, raw.A1 + raw.A2 + raw.A3 + raw.A4),
    B: Math.min(180, raw.B1 + raw.B2 + raw.B3),
    C: Math.min(
      220,
      role === "JUG"
        ? raw.C1 +
            raw.C2 +
            raw.C_scuttle +
            raw.C_camp +
            raw.C6_jug +
            raw.C7_jug +
            raw.C8_jug
        : raw.C1 + raw.C2 + raw.C3 + raw.C4 + raw.C5 + raw.C6 + raw.C7 + raw.C8,
    ),
    D: Math.min(100, raw.D_early + raw.D_late + raw.D_split), // JUG도 동일 (전맵 유효)
    E: Math.min(120, raw.E1 + raw.E2 + raw.E3 + raw.E_scuttle),
    F: Math.min(150, raw.F1 + raw.F2 + raw.F3),
  };
  const total_raw = Math.round(
    Object.values(cats_raw).reduce((a, b) => a + b, 0),
  );

  // ── 보정 계수 ─────────────────────────────────────────────────
  const myMmr = getMmr(playerInfo?.current_tier);
  const oppMmr = getMmr(oppInfo?.current_tier);
  const allMmr = teamStats.allMmr ?? [myMmr];
  const avgMmr = allMmr.reduce((a, b) => a + b, 0) / allMmr.length;
  const oppBonus = Math.max(0.8, 1 + ((oppMmr - myMmr) / 2000) * 0.5);
  const handicap = Math.min(60, Math.max(0, ((avgMmr - myMmr) / 100) * 15));
  const rbi = (ps.damage_dealt || 0) / Math.max(1, tdmg / 5);
  const rbiBonus = rbi < 0.6 && kp > 0.7 ? cats_raw.F * 0.3 : 0;

  // DEAD_PENALTY
  const phaseW = DEAD_PHASE_WEIGHT[role] ?? DEAD_PHASE_WEIGHT.TOP;
  const deadPhase = calcAdjustedDeadPhase(
    myParticipantId,
    killTimeline,
    levelTimeline,
    ps.total_time_spent_dead ?? null,
  );
  const weightedDead =
    deadPhase.early * phaseW.early +
    deadPhase.mid * phaseW.mid +
    deadPhase.late * phaseW.late;
  const weightedDeadRatio = weightedDead / Math.max(1, match.game_duration);
  const deadPenalty =
    weightedDeadRatio > t.dead
      ? Math.max(-25, -(weightedDeadRatio - t.dead) * 120)
      : 0;

  // SURVIVAL_BONUS
  const lifeRatio =
    (ps.longest_time_spent_living || 0) / Math.max(1, match.game_duration);
  const dpm = (ps.damage_dealt || 0) / durMin;
  const survivalBonus =
    t.life !== null && lifeRatio >= t.life && t.dpm !== null && dpm >= t.dpm
      ? Math.min(10, lifeRatio * 12)
      : 0;

  const cats_adj = {
    A: Math.min(287, cats_raw.A * oppBonus),
    B: cats_raw.B,
    C: Math.min(253, cats_raw.C * oppBonus),
    D: cats_raw.D,
    E: cats_raw.E,
    F: Math.min(195, cats_raw.F + rbiBonus),
  };
  const total_adj = Math.min(
    1000,
    Math.round(
      Object.values(cats_adj).reduce((a, b) => a + b, 0) +
        handicap +
        survivalBonus +
        deadPenalty,
    ),
  );
  const grade =
    total_adj >= 900
      ? "S+"
      : total_adj >= 800
        ? "S"
        : total_adj >= 700
          ? "A+"
          : total_adj >= 600
            ? "A"
            : total_adj >= 500
              ? "B"
              : "C";

  return {
    raw,
    cats_raw,
    cats_adj,
    total_raw,
    total_adj,
    grade,
    gradeColor: GRADE_C[grade],
    meta: {
      kp: (kp * 100).toFixed(1),
      ds: (ds * 100).toFixed(1),
      gpm: Math.round(gpm),
      dpm: Math.round(dpm),
      ge: (ge * 100).toFixed(0),
      oppBonus: oppBonus.toFixed(3),
      handicap: Math.round(handicap),
      rbi: rbi.toFixed(2),
      myMmr,
      oppMmr,
      hasTimeline: my15.gold !== null,
      moveEff: (moveEff * 100).toFixed(1),
      xp15: my15.xp ?? "-",
      ox15: opp15.xp ?? "-",
      g15: my15.gold ?? "-",
      og15: opp15.gold ?? "-",
      d15: my15.damage ?? "-",
      od15: opp15.damage ?? "-",
      cs15: my15.cs ?? "-",
      ocs15: opp15.cs ?? "-",
      myLv15,
      oppLv15,
      deadPenalty: Math.round(deadPenalty),
      survBonus: Math.round(survivalBonus),
      lifeRatio: (lifeRatio * 100).toFixed(1),
      bountyScore: Math.round(raw.A4),
      questTimeSec: parseQuestTime(ps.quest_time),
      dEarly,
      dLate,
      dSplit,
      dFallback: killTimeline.length === 0,
      // JUG 캠프 통계
      jugMyTotalCS: myTotalCS,
      jugMyOwnCS: myOwnCS,
      jugMyEnemyCS: myEnemyCS,
      jugMyInvRate: (myInvRate * 100).toFixed(1),
      jugOppTotalCS: oppTotalCS,
      jugOppOwnCS: oppOwnCS,
      jugOppEnemyCS: oppEnemyCS,
      jugOppInvRate: (oppInvRate * 100).toFixed(1),
      jugCs15: my15.cs ?? "-",
      jugOppCs15: opp15.cs ?? "-",
      scuttleCount: ps.scuttle_crab_kills || 0,
    },
  };
}

function processMatch(match, playStats, players) {
  const playerMap = Object.fromEntries(players.map((p) => [p.player_id, p]));
  // ✅ FIX: toLowerCase() 후 소문자로 비교
  const blue = playStats.filter(
    (p) => (p.team_side || "").toLowerCase() === "blue",
  );
  const red = playStats.filter(
    (p) => (p.team_side || "").toLowerCase() === "red",
  );

  function teamAgg(team) {
    return {
      kills: team.reduce((s, p) => s + p.kills, 0),
      deaths: team.reduce((s, p) => s + p.deaths, 0),
      damage: team.reduce((s, p) => s + (p.damage_dealt || 0), 0),
      damageTaken: team.reduce((s, p) => s + (p.total_damage_taken || 0), 0),
      absorption: team.reduce(
        (s, p) =>
          s +
          (p.total_damage_taken || 0) +
          (p.damage_self_mitigated || 0) * 0.5,
        0,
      ),
      topDmgId: team.reduce(
        (b, p) => ((p.damage_dealt || 0) > (b?.damage_dealt || 0) ? p : b),
        null,
      )?.player_id,
      allMmr: team.map((p) => getMmr(playerMap[p.player_id]?.current_tier)),
    };
  }
  const blueAgg = teamAgg(blue),
    redAgg = teamAgg(red);
  const results = [];
  for (const ps of playStats) {
    // ✅ FIX: toLowerCase() 후 소문자로 비교
    const isBlue = (ps.team_side || "").toLowerCase() === "blue";
    const oppTeam = isBlue ? red : blue;
    const opp =
      oppTeam.find(
        (p) =>
          (p.position || "").toUpperCase() ===
          (ps.position || "").toUpperCase(),
      ) ?? null;
    const score = calcScore(
      ps,
      playerMap[ps.player_id],
      opp,
      playerMap[opp?.player_id],
      match,
      isBlue ? blueAgg : redAgg,
      playStats,
    );
    results.push({
      ps,
      playerInfo: playerMap[ps.player_id],
      score,
      opp,
      oppInfo: playerMap[opp?.player_id],
    });
  }
  const allMmr = [...blueAgg.allMmr, ...redAgg.allMmr];
  const avgMmr = allMmr.reduce((a, b) => a + b, 0) / allMmr.length;
  const sigma = Math.sqrt(
    allMmr.reduce((a, m) => a + (m - avgMmr) ** 2, 0) / allMmr.length,
  );
  return { results, TBI: sigma / Math.max(1, avgMmr), avgMmr, sigma };
}

// ═══════════════════════════════════════════════════════════════
// ELO 엔진
// ═══════════════════════════════════════════════════════════════
function mmrToRankInfo(mmr) {
  const m = Math.max(0, mmr);
  const tier =
    RANK_TIERS.find((t) => m >= t.min && m <= t.max) ?? RANK_TIERS[0];
  if (tier.div === 1) {
    return {
      rank: tier.rank,
      division: "",
      lp: m - tier.min,
      display: `${tier.rank}`,
      mmr: m,
    };
  }
  const rel = m - tier.min;
  const dIdx = Math.min(3, Math.floor(rel / 100));
  const lp = rel % 100;
  return {
    rank: tier.rank,
    division: DIV_NAMES[dIdx],
    lp,
    display: `${tier.rank} ${DIV_NAMES[dIdx]}`,
    mmr: m,
  };
}

function getKFactor(gamesPlayed) {
  if (gamesPlayed < 10) return 50;
  if (gamesPlayed < 30) return 35;
  if (gamesPlayed < 100) return 25;
  return 20;
}

function getPerformanceMod(score, isWin) {
  if (isWin) {
    if (score >= 800) return 0.5;
    if (score >= 700) return 0.3;
    if (score >= 600) return 0.2;
    if (score >= 500) return 0.1;
    if (score >= 400) return 0.0;
    return -0.2;
  } else {
    if (score >= 700) return 0.3;
    if (score >= 600) return 0.15;
    if (score >= 500) return 0.0;
    if (score >= 400) return -0.15;
    return -0.3;
  }
}

function calcElo({ myMMR, oppAvgMMR, isWin, gameScore, gamesPlayed }) {
  const K = getKFactor(gamesPlayed);
  const expected = 1 / (1 + Math.pow(10, (oppAvgMMR - myMMR) / 400));
  const base = isWin ? 1 : 0;
  const perfMod = getPerformanceMod(gameScore, isWin);
  const adjResult = Math.max(
    0,
    Math.min(1, base + perfMod * (1 - Math.abs(base - expected))),
  );
  const raw = K * (adjResult - expected);
  const delta = Math.round(
    Math.max(isWin ? 5 : -45, Math.min(isWin ? 45 : -5, raw)),
  );
  return { delta, K, expected, perfMod, adjResult };
}

// ═══════════════════════════════════════════════════════════════
// UI HELPERS
// ═══════════════════════════════════════════════════════════════
function Bar({ val, max, color, h = 8, rawVal = null }) {
  const pct = Math.max(0, Math.min(100, (val / max) * 100));
  const rPct =
    rawVal != null ? Math.max(0, Math.min(100, (rawVal / max) * 100)) : null;
  return (
    <div
      style={{
        background: S.dim,
        borderRadius: 3,
        height: h,
        overflow: "hidden",
        position: "relative",
      }}
    >
      {rPct != null && (
        <div
          style={{
            position: "absolute",
            width: `${rPct}%`,
            height: "100%",
            background: "#2A4A7F",
            borderRadius: 3,
          }}
        />
      )}
      <div
        style={{
          position: "absolute",
          width: `${pct}%`,
          height: "100%",
          background: color,
          borderRadius: 3,
          opacity: 0.9,
        }}
      />
    </div>
  );
}

function Badge({ text, color }) {
  return (
    <span
      style={{
        fontSize: 10,
        padding: "2px 7px",
        borderRadius: 3,
        background: color + "22",
        color,
        border: `1px solid ${color}55`,
        letterSpacing: 1,
      }}
    >
      {text}
    </span>
  );
}

// ═══════════════════════════════════════════════════════════════
// TAB: 팀 개요
// ═══════════════════════════════════════════════════════════════
function TabOverview({ data, match }) {
  const { results } = data;
  const durMin = Math.round((match.game_duration || 0) / 60);
  return (
    <div>
      {/* ✅ FIX: "Blue"/"Red" → "blue"/"red" */}
      {["blue", "red"].map((side) => {
        const sr = results
          .filter((r) => (r.ps.team_side || "").toLowerCase() === side)
          .sort((a, b) => b.score.total_adj - a.score.total_adj);
        return (
          <div key={side} style={{ marginBottom: 20 }}>
            <div
              style={{
                fontSize: 11,
                color: side === "blue" ? "#6AB4FF" : "#FF7070",
                letterSpacing: 2,
                marginBottom: 8,
              }}
            >
              {/* ✅ FIX: side === "blue" */}
              {side === "blue" ? "🔵 블루팀" : "🔴 레드팀"}
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {sr.map(({ ps, playerInfo, score }) => {
                const tier = parseTierKey(playerInfo?.current_tier);
                return (
                  <div
                    key={ps.player_id}
                    style={{
                      background: S.panel,
                      border: `1px solid ${S.border}`,
                      borderLeft: `3px solid ${side === "blue" ? "#1E6AFF" : "#FF3A3A"}`,
                      borderRadius: 6,
                      padding: "12px 16px",
                    }}
                  >
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 12,
                        flexWrap: "wrap",
                      }}
                    >
                      <span style={{ fontSize: 18, width: 28 }}>
                        {POS_ICON[ps.position]}
                      </span>
                      <div style={{ minWidth: 130 }}>
                        <div
                          style={{
                            fontSize: 13,
                            fontWeight: 700,
                            color: S.text,
                          }}
                        >
                          {playerInfo?.game_name ?? `#${ps.player_id}`}
                        </div>
                        <div
                          style={{
                            fontSize: 10,
                            color: TIER_COLORS[tier] ?? S.muted,
                          }}
                        >
                          {tier} · {ps.champion_name}
                        </div>
                      </div>
                      <div
                        style={{ fontSize: 11, color: S.muted, minWidth: 70 }}
                      >
                        {ps.position}
                      </div>
                      <div
                        style={{ fontSize: 12, color: S.text, minWidth: 75 }}
                      >
                        {ps.kills}/{ps.deaths}/{ps.assists}
                      </div>
                      <div style={{ flex: 1, minWidth: 180 }}>
                        <div
                          style={{
                            display: "flex",
                            justifyContent: "space-between",
                            fontSize: 9,
                            color: S.muted,
                            marginBottom: 3,
                          }}
                        >
                          <span>RAW {score.total_raw}</span>
                          <span>ADJ {score.total_adj}</span>
                        </div>
                        <Bar
                          val={score.total_raw}
                          max={1000}
                          color={S.dim}
                          h={5}
                        />
                        <div style={{ marginTop: 3 }} />
                        <Bar
                          val={score.total_adj}
                          max={1000}
                          color={S.accent}
                          h={8}
                        />
                      </div>
                      <div style={{ textAlign: "center", minWidth: 52 }}>
                        <div
                          style={{
                            fontSize: 22,
                            fontWeight: 700,
                            color: score.gradeColor,
                          }}
                        >
                          {score.grade}
                        </div>
                        <div style={{ fontSize: 10, color: S.muted }}>
                          {score.total_adj}pt
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        );
      })}
      <div
        style={{
          background: S.panel,
          border: `1px solid ${S.border}`,
          borderRadius: 8,
          overflow: "hidden",
        }}
      >
        <div
          style={{
            padding: "9px 14px",
            fontSize: 10,
            color: S.muted,
            letterSpacing: 2,
            borderBottom: `1px solid ${S.border}`,
          }}
        >
          ▶ STATS · {durMin}분
        </div>
        <div style={{ overflowX: "auto" }}>
          <table
            style={{ width: "100%", borderCollapse: "collapse", fontSize: 11 }}
          >
            <thead>
              <tr style={{ background: "#0A0F1E" }}>
                {[
                  "POS",
                  "소환사",
                  "티어",
                  "K/D/A",
                  "KP%",
                  "GPM",
                  "DPM",
                  "CS",
                  "동선%",
                  "시야",
                  "제어와드",
                ].map((h) => (
                  <th
                    key={h}
                    style={{
                      padding: "6px 10px",
                      color: S.muted,
                      textAlign: "left",
                      fontWeight: 400,
                      fontSize: 9,
                      letterSpacing: 1,
                      whiteSpace: "nowrap",
                    }}
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {results.map(({ ps, playerInfo, score }) => {
                const tier = parseTierKey(playerInfo?.current_tier);
                return (
                  <tr
                    key={ps.player_id}
                    style={{ borderTop: `1px solid ${S.border}` }}
                  >
                    <td style={{ padding: "6px 10px" }}>
                      {POS_ICON[ps.position]}
                    </td>
                    <td
                      style={{
                        padding: "6px 10px",
                        color: S.accent,
                        whiteSpace: "nowrap",
                      }}
                    >
                      {playerInfo?.game_name ?? `#${ps.player_id}`}
                    </td>
                    <td
                      style={{
                        padding: "6px 10px",
                        color: TIER_COLORS[tier] ?? S.muted,
                        whiteSpace: "nowrap",
                      }}
                    >
                      {tier}
                    </td>
                    <td style={{ padding: "6px 10px", whiteSpace: "nowrap" }}>
                      {ps.kills}/{ps.deaths}/{ps.assists}
                    </td>
                    <td
                      style={{
                        padding: "6px 10px",
                        color:
                          parseFloat(score.meta.kp) > 65
                            ? "#6BCB77"
                            : parseFloat(score.meta.kp) < 40
                              ? "#FF6B6B"
                              : S.text,
                      }}
                    >
                      {score.meta.kp}%
                    </td>
                    <td style={{ padding: "6px 10px" }}>{score.meta.gpm}</td>
                    <td style={{ padding: "6px 10px" }}>{score.meta.dpm}</td>
                    <td style={{ padding: "6px 10px" }}>{ps.cs}</td>
                    <td
                      style={{
                        padding: "6px 10px",
                        color:
                          parseFloat(score.meta.moveEff) > 70
                            ? "#6BCB77"
                            : parseFloat(score.meta.moveEff) < 50
                              ? "#FF6B6B"
                              : S.text,
                      }}
                    >
                      {score.meta.moveEff}%
                    </td>
                    <td style={{ padding: "6px 10px" }}>{ps.vision_score}</td>
                    <td style={{ padding: "6px 10px" }}>
                      {ps.vision_wards_bought}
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

// ═══════════════════════════════════════════════════════════════
// TAB: 카테고리
// ═══════════════════════════════════════════════════════════════
function TabCategories({ data }) {
  const { results } = data;
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      {Object.keys(CAT_L).map((cat) => (
        <div
          key={cat}
          style={{
            background: S.panel,
            border: `1px solid ${S.border}`,
            borderRadius: 8,
            overflow: "hidden",
          }}
        >
          <div
            style={{
              padding: "10px 14px",
              borderBottom: `1px solid ${S.border}`,
              display: "flex",
              gap: 10,
              alignItems: "center",
            }}
          >
            <span style={{ fontSize: 15, fontWeight: 700, color: CAT_C[cat] }}>
              {cat}
            </span>
            <span style={{ fontSize: 12, color: S.text }}>{CAT_L[cat]}</span>
            <span style={{ fontSize: 10, color: S.muted }}>
              max {CAT_M[cat]}pt
            </span>
          </div>
          <div
            style={{
              padding: "12px 14px",
              display: "flex",
              flexDirection: "column",
              gap: 9,
            }}
          >
            {[...results]
              .sort((a, b) => b.score.cats_adj[cat] - a.score.cats_adj[cat])
              .map(({ ps, playerInfo, score }) => {
                const adj = Math.round(score.cats_adj[cat]);
                const raw = Math.round(score.cats_raw[cat]);
                const tier = parseTierKey(playerInfo?.current_tier);
                return (
                  <div
                    key={ps.player_id}
                    style={{ display: "flex", alignItems: "center", gap: 10 }}
                  >
                    <span style={{ width: 24 }}>{POS_ICON[ps.position]}</span>
                    <span
                      style={{
                        width: 110,
                        fontSize: 11,
                        color: S.text,
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                        whiteSpace: "nowrap",
                      }}
                    >
                      {playerInfo?.game_name ?? `#${ps.player_id}`}
                    </span>
                    <span
                      style={{
                        width: 65,
                        fontSize: 10,
                        color: TIER_COLORS[tier] ?? S.muted,
                      }}
                    >
                      {tier}
                    </span>
                    <div style={{ flex: 1 }}>
                      <Bar
                        val={adj}
                        max={CAT_M[cat]}
                        color={CAT_C[cat]}
                        rawVal={raw}
                        h={10}
                      />
                    </div>
                    <span
                      style={{ width: 90, textAlign: "right", fontSize: 11 }}
                    >
                      <span style={{ color: S.muted }}>{raw}</span>
                      <span style={{ color: S.dim }}> → </span>
                      <span style={{ color: CAT_C[cat], fontWeight: 700 }}>
                        {adj}
                      </span>
                    </span>
                  </div>
                );
              })}
          </div>
        </div>
      ))}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════
// TAB: 보정 전/후
// ═══════════════════════════════════════════════════════════════
function TabCorrection({ data }) {
  const { results } = data;
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
      {results.map(({ ps, playerInfo, score, oppInfo }) => {
        const diff = score.total_adj - score.total_raw;
        const tier = parseTierKey(playerInfo?.current_tier);
        const oppTier = parseTierKey(oppInfo?.current_tier);
        return (
          <div
            key={ps.player_id}
            style={{
              background: S.panel,
              border: `1px solid ${S.border}`,
              borderRadius: 8,
              padding: "16px 18px",
            }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "flex-start",
                flexWrap: "wrap",
                gap: 12,
              }}
            >
              <div>
                <div
                  style={{ fontSize: 13, fontWeight: 700, marginBottom: 12 }}
                >
                  {POS_ICON[ps.position]}{" "}
                  {playerInfo?.game_name ?? `#${ps.player_id}`}{" "}
                  <span
                    style={{
                      color: TIER_COLORS[tier] ?? S.muted,
                      fontSize: 11,
                    }}
                  >
                    [{tier}]
                  </span>
                  {" vs "}
                  <span
                    style={{
                      color: TIER_COLORS[oppTier] ?? S.muted,
                      fontSize: 11,
                    }}
                  >
                    [{oppTier}]
                  </span>
                </div>
                <div style={{ display: "flex", gap: 20, flexWrap: "wrap" }}>
                  {[
                    ["보정 전", score.total_raw, S.muted],
                    ["보정 후", score.total_adj, score.gradeColor],
                    [
                      "변화량",
                      (diff >= 0 ? "+" : "") + diff,
                      diff >= 0 ? "#6BCB77" : "#FF6B6B",
                    ],
                    ["등급", score.grade, score.gradeColor],
                  ].map(([l, v, c]) => (
                    <div key={l}>
                      <div
                        style={{ fontSize: 9, color: S.muted, marginBottom: 3 }}
                      >
                        {l}
                      </div>
                      <div style={{ fontSize: 26, fontWeight: 700, color: c }}>
                        {v}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
              <div style={{ fontSize: 11, color: S.muted, lineHeight: 2 }}>
                <div>
                  상대 티어 보정:{" "}
                  <span
                    style={{
                      color:
                        parseFloat(score.meta.oppBonus) >= 1
                          ? "#6BCB77"
                          : "#FF8C42",
                    }}
                  >
                    {score.meta.oppBonus}×
                  </span>
                </div>
                <div>
                  핸디캡 보너스:{" "}
                  <span style={{ color: "#6BCB77" }}>
                    +{score.meta.handicap}pt
                  </span>
                </div>
                <div>
                  사망 패널티:{" "}
                  <span
                    style={{
                      color: score.meta.deadPenalty < 0 ? "#FF6B6B" : S.muted,
                    }}
                  >
                    {score.meta.deadPenalty}pt
                  </span>
                </div>
                <div>
                  생존 보너스:{" "}
                  <span
                    style={{
                      color: score.meta.survBonus > 0 ? "#6BCB77" : S.muted,
                    }}
                  >
                    +{score.meta.survBonus}pt
                  </span>
                </div>
                <div>
                  생존 비율:{" "}
                  <span style={{ color: S.accent }}>
                    {score.meta.lifeRatio}%
                  </span>
                </div>
                <div>
                  RBI 지수:{" "}
                  <span
                    style={{
                      color:
                        parseFloat(score.meta.rbi) > 1.5
                          ? "#FFD700"
                          : parseFloat(score.meta.rbi) < 0.6
                            ? "#C77DFF"
                            : S.text,
                    }}
                  >
                    {score.meta.rbi}
                  </span>
                </div>
                <div>
                  동선 유효율:{" "}
                  <span style={{ color: S.accent }}>{score.meta.moveEff}%</span>
                </div>
                <div>
                  타임라인:{" "}
                  <span
                    style={{
                      color: score.meta.hasTimeline ? "#6BCB77" : "#FF6B6B",
                    }}
                  >
                    {score.meta.hasTimeline ? "✓ 정상" : "✗ 없음"}
                  </span>
                </div>
              </div>
            </div>
            <div
              style={{
                marginTop: 14,
                display: "flex",
                gap: 8,
                flexWrap: "wrap",
              }}
            >
              {Object.keys(CAT_L).map((cat) => {
                const rv = Math.round(score.cats_raw[cat]);
                const av = Math.round(score.cats_adj[cat]);
                const d = av - rv;
                return (
                  <div
                    key={cat}
                    style={{
                      background: S.bg,
                      borderRadius: 6,
                      padding: "8px 12px",
                      textAlign: "center",
                      minWidth: 78,
                      border: `1px solid ${S.border}`,
                    }}
                  >
                    <div
                      style={{
                        fontSize: 9,
                        color: CAT_C[cat],
                        marginBottom: 3,
                      }}
                    >
                      {cat} {CAT_L[cat]}
                    </div>
                    <div
                      style={{ fontSize: 16, fontWeight: 700, color: S.text }}
                    >
                      {av}
                    </div>
                    <div
                      style={{
                        fontSize: 9,
                        color: d >= 0 ? "#6BCB77" : "#FF6B6B",
                      }}
                    >
                      {d >= 0 ? "+" : ""}
                      {d}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════
// TAB: 라인전 15분
// ═══════════════════════════════════════════════════════════════
function TabLaning({ data, match }) {
  const { results } = data;
  const timeline = match.timeline;
  if (!Array.isArray(timeline) || timeline.length === 0)
    return (
      <div style={{ color: S.muted, padding: 24 }}>
        타임라인 데이터가 없습니다.
      </div>
    );
  const frame15 = getFrameAt(timeline, 900000);
  return (
    <div>
      <div
        style={{
          fontSize: 11,
          color: S.muted,
          marginBottom: 14,
          letterSpacing: 2,
        }}
      >
        ▶ 15분 스냅샷 (ts: {frame15?.timestamp}ms)
      </div>
      <div
        style={{
          background: S.panel,
          border: `1px solid ${S.border}`,
          borderRadius: 8,
          overflow: "hidden",
          marginBottom: 16,
        }}
      >
        <div style={{ overflowX: "auto" }}>
          <table
            style={{ width: "100%", borderCollapse: "collapse", fontSize: 11 }}
          >
            <thead>
              <tr style={{ background: "#0A0F1E" }}>
                {[
                  "POS",
                  "소환사",
                  "팀",
                  "15분 XP",
                  "15분 골드",
                  "15분 피해",
                  "15분 CS",
                  "XP점수",
                  "골드점수",
                  "DMG점수",
                  "CS점수",
                  "레벨리드",
                ].map((h) => (
                  <th
                    key={h}
                    style={{
                      padding: "8px 12px",
                      color: S.muted,
                      textAlign: "left",
                      fontWeight: 400,
                      fontSize: 9,
                      letterSpacing: 1,
                      whiteSpace: "nowrap",
                    }}
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {results.map(({ ps, playerInfo, score }) => {
                const myIdx = getParticipantIdx(ps.team_side, ps.position);
                const my = frame15 ? frame15[String(myIdx)] : null;
                // ✅ FIX: toLowerCase() 후 소문자로 비교
                const side = (ps.team_side || "").toLowerCase();
                return (
                  <tr
                    key={ps.player_id}
                    style={{ borderTop: `1px solid ${S.border}` }}
                  >
                    <td style={{ padding: "8px 12px" }}>
                      {POS_ICON[ps.position]}
                    </td>
                    <td style={{ padding: "8px 12px", color: S.accent }}>
                      {playerInfo?.game_name ?? `#${ps.player_id}`}
                    </td>
                    <td style={{ padding: "8px 12px" }}>
                      {/* ✅ FIX: side === "blue" */}
                      <Badge
                        text={side === "blue" ? "블루" : "레드"}
                        color={side === "blue" ? "#6AB4FF" : "#FF7070"}
                      />
                    </td>
                    <td style={{ padding: "8px 12px" }}>
                      {my?.xp?.toLocaleString() ?? "-"}
                    </td>
                    <td style={{ padding: "8px 12px", color: "#FFD93D" }}>
                      {my?.gold?.toLocaleString() ?? "-"}
                    </td>
                    <td style={{ padding: "8px 12px", color: "#FF6B6B" }}>
                      {my?.damage?.toLocaleString() ?? "-"}
                    </td>
                    <td style={{ padding: "8px 12px", color: "#C77DFF" }}>
                      {(my?.minionsKilled ?? 0) +
                        (my?.jungleMinionsKilled ?? 0) || "-"}
                    </td>
                    <td
                      style={{
                        padding: "8px 12px",
                        color:
                          score.raw.C1 > 0
                            ? "#6BCB77"
                            : score.raw.C1 < 0
                              ? "#FF6B6B"
                              : S.muted,
                      }}
                    >
                      {Math.round(score.raw.C1)}
                    </td>
                    <td
                      style={{
                        padding: "8px 12px",
                        color:
                          score.raw.C2 > 0
                            ? "#6BCB77"
                            : score.raw.C2 < 0
                              ? "#FF6B6B"
                              : S.muted,
                      }}
                    >
                      {Math.round(score.raw.C2)}
                    </td>
                    <td
                      style={{
                        padding: "8px 12px",
                        color:
                          score.raw.C3 > 0
                            ? "#6BCB77"
                            : score.raw.C3 < 0
                              ? "#FF6B6B"
                              : S.muted,
                      }}
                    >
                      {Math.round(score.raw.C3)}
                    </td>
                    <td
                      style={{
                        padding: "8px 12px",
                        color:
                          score.raw.C4 > 0
                            ? "#6BCB77"
                            : score.raw.C4 < 0
                              ? "#FF6B6B"
                              : S.muted,
                      }}
                    >
                      {Math.round(score.raw.C4)}
                    </td>
                    <td
                      style={{
                        padding: "8px 12px",
                        color:
                          score.raw.C5 > 0
                            ? "#6BCB77"
                            : score.raw.C5 < 0
                              ? "#FF6B6B"
                              : S.muted,
                      }}
                    >
                      {Math.round(score.raw.C5)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
      <div
        style={{
          background: S.panel,
          border: `1px solid ${S.border}`,
          borderRadius: 8,
          padding: 16,
        }}
      >
        <div
          style={{
            fontSize: 10,
            color: S.muted,
            marginBottom: 12,
            letterSpacing: 2,
          }}
        >
          ▶ 골드 타임라인 (분당)
        </div>
        {results.map(({ ps, playerInfo }) => {
          const myIdx = getParticipantIdx(ps.team_side, ps.position);
          // ✅ FIX: toLowerCase() 후 소문자로 비교
          const side = (ps.team_side || "").toLowerCase();
          const color = side === "blue" ? "#6AB4FF" : "#FF7070";
          const points = timeline
            .filter(
              (f) =>
                f[String(myIdx)]?.gold != null && (f.timestamp ?? 0) <= 960000,
            )
            .map((f) => ({
              t: Math.round((f.timestamp ?? 0) / 60000),
              g: f[String(myIdx)].gold,
            }));
          const maxG = Math.max(...points.map((p) => p.g), 1);
          return (
            <div key={ps.player_id} style={{ marginBottom: 12 }}>
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  fontSize: 10,
                  marginBottom: 4,
                }}
              >
                <span style={{ color }}>
                  {POS_ICON[ps.position]}{" "}
                  {playerInfo?.game_name ?? `#${ps.player_id}`}
                </span>
                <span style={{ color: S.muted }}>
                  {points[points.length - 1]?.g?.toLocaleString() ?? "-"}g @
                  {points[points.length - 1]?.t ?? "-"}m
                </span>
              </div>
              <div
                style={{
                  display: "flex",
                  gap: 2,
                  alignItems: "flex-end",
                  height: 28,
                }}
              >
                {points.map((p, i) => (
                  <div
                    key={i}
                    title={`${p.t}m: ${p.g}g`}
                    style={{
                      flex: 1,
                      background: color,
                      opacity: 0.7,
                      height: `${(p.g / maxG) * 100}%`,
                      minHeight: 2,
                      borderRadius: "1px 1px 0 0",
                    }}
                  />
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════
// TAB: 플레이어 상세
// ═══════════════════════════════════════════════════════════════
function TabDetail({ data, match }) {
  const [sel, setSel] = useState(0);
  const { results } = data;
  const r = results[sel];
  if (!r) return null;
  const { ps, playerInfo, score } = r;
  const durMin = Math.max(1, (match.game_duration || 1800) / 60);
  const role = (ps.position || "TOP").toUpperCase();
  const subRows = [
    // ── 카테고리 A ──────────────────────────────
    [
      "A1",
      "킬 관여율 KP",
      Math.round(score.raw.A1),
      100,
      `KP ${score.meta.kp}%`,
      "A",
    ],
    [
      "A2",
      "데스 지분 DS",
      Math.round(score.raw.A2),
      40,
      `DS ${score.meta.ds}%`,
      "A",
    ],
    [
      "A3",
      "피해량 기여",
      Math.round(score.raw.A3),
      100,
      `DPM ${score.meta.dpm}`,
      "A",
    ],
    [
      "A4",
      "현상금 킬",
      Math.round(score.raw.A4),
      30,
      `${score.meta.bountyScore}pt`,
      "A",
    ],
    // ── 카테고리 B ──────────────────────────────
    [
      "B1",
      "GPM 효율",
      Math.round(score.raw.B1),
      75,
      `${score.meta.gpm}/min`,
      "B",
    ],
    [
      "B2",
      "골드 소비율",
      Math.round(score.raw.B2),
      75,
      `${score.meta.ge}%`,
      "B",
    ],
    [
      "B3",
      "골드당 딜효율",
      Math.round(score.raw.B3),
      30,
      `${ps.damage_dealt || 0}/${ps.gold_earned || 0}`,
      "B",
    ],
    // ── 카테고리 C ──────────────────────────────
    [
      "C1",
      "XP 리드(15분)",
      Math.round(score.raw.C1),
      40,
      `${score.meta.xp15} vs ${score.meta.ox15}`,
      "C",
    ],
    [
      "C2",
      "골드 리드(15분)",
      Math.round(score.raw.C2),
      40,
      `${score.meta.g15} vs ${score.meta.og15}`,
      "C",
    ],
    [
      "C3",
      "DMG 리드(15분)",
      Math.round(score.raw.C3),
      30,
      `${score.meta.d15} vs ${score.meta.od15}`,
      "C",
    ],
    [
      "C4",
      "CS 리드(15분)",
      Math.round(score.raw.C4),
      30,
      `${score.meta.cs15} vs ${score.meta.ocs15}`,
      "C",
    ],
    [
      "C5",
      "레벨 리드(15분)",
      Math.round(score.raw.C5),
      20,
      `Lv${score.meta.myLv15} vs Lv${score.meta.oppLv15}`,
      "C",
    ],
    [
      "C6",
      "솔로킬",
      Math.round(score.raw.C6),
      40,
      `${ps.solo_kills || 0}회`,
      "C",
    ],
    [
      "C7",
      "첫 포탑",
      Math.round(score.raw.C7),
      60,
      ps.first_tower_kill ? "킬" : ps.first_tower_assist ? "어시스트" : "없음",
      "C",
    ],
    [
      "C8",
      "퀘스트 완료",
      Math.round(score.raw.C8),
      20,
      score.meta.questTimeSec !== null
        ? `${Math.floor(score.meta.questTimeSec / 60)}분${score.meta.questTimeSec % 60}초`
        : "-",
      "C",
    ],
    // ── 카테고리 D ──────────────────────────────
    ...(role !== "JUG"
      ? [
          [
            "D1",
            "동선 유효율",
            Math.round(score.raw.D1),
            30,
            `${score.meta.moveEff}%`,
            "D",
          ],
        ]
      : [
          [
            "D2",
            "바위게 점유",
            Math.round(score.raw.D2_scuttle),
            20,
            `${ps.scuttle_crab_kills || 0}회`,
            "D",
          ],
          [
            "D3a",
            "카정(소형)",
            Math.round(score.raw.D3_small),
            25,
            `${ps.enemy_jungle_minions_kills || 0}킬`,
            "D",
          ],
          [
            "D3b",
            "카정(대형)",
            Math.round(score.raw.D3_large),
            25,
            `${ps.enemy_jungle_monster_kills || 0}킬`,
            "D",
          ],
          [
            "D4",
            "갱킹 킬",
            Math.round(score.raw.D4),
            25,
            `${ps.kills_early_jungle || 0}회`,
            "D",
          ],
        ]),
    ...(["MID", "SUP", "JUG"].includes(role)
      ? [
          [
            "D5",
            "로밍 킬",
            Math.round(score.raw.D5),
            20,
            `${ps.kills_early_roaming || 0}회`,
            "D",
          ],
        ]
      : []),
    // ── 카테고리 E ──────────────────────────────
    [
      "E1",
      "비전 점수",
      Math.round(score.raw.E1),
      50,
      `${ps.vision_score || 0} (${((ps.vision_score || 0) / durMin).toFixed(1)}/min)`,
      "E",
    ],
    [
      "E2",
      "제어와드",
      Math.round(score.raw.E2),
      40,
      `${ps.vision_wards_bought || 0}개`,
      "E",
    ],
    [
      "E3",
      "와드 제거",
      Math.round(score.raw.E3),
      30,
      `${ps.wards_killed || 0}개`,
      "E",
    ],
    // ── 카테고리 F ──────────────────────────────
    [
      "F1",
      "CC 기여",
      Math.round(score.raw.F1),
      75,
      `${((ps.total_time_cc_dealt || 0) / durMin).toFixed(1)}s/min`,
      "F",
    ],
    [
      "F2",
      "피해 흡수",
      Math.round(score.raw.F2),
      75,
      `${(ps.total_damage_taken || 0).toLocaleString()} (+완충${(ps.damage_self_mitigated || 0).toLocaleString()})`,
      "F",
    ],
    [
      "F3",
      "구조물 기여",
      Math.round(score.raw.F3),
      40,
      `포탑${ps.turret_takedowns || 0} 억제기${ps.inhibitor_takedowns || 0}`,
      "F",
    ],
  ];
  return (
    <div>
      <div
        style={{ display: "flex", gap: 6, marginBottom: 16, flexWrap: "wrap" }}
      >
        {results.map((r2, i) => {
          const t = parseTierKey(r2.playerInfo?.current_tier);
          return (
            <button
              key={i}
              onClick={() => setSel(i)}
              style={{
                padding: "7px 14px",
                border: `1px solid ${sel === i ? S.accent : S.border}`,
                borderRadius: 6,
                background: sel === i ? "#0D2A44" : "transparent",
                color: sel === i ? S.accent : (TIER_COLORS[t] ?? S.muted),
                cursor: "pointer",
                fontFamily: S.font,
                fontSize: 11,
              }}
            >
              {POS_ICON[r2.ps.position]}{" "}
              {r2.playerInfo?.game_name ?? `#${r2.ps.player_id}`}
            </button>
          );
        })}
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
        <div
          style={{
            background: S.panel,
            border: `1px solid ${S.border}`,
            borderRadius: 8,
            overflow: "hidden",
          }}
        >
          <div
            style={{
              padding: "10px 14px",
              borderBottom: `1px solid ${S.border}`,
              fontSize: 10,
              color: S.muted,
              letterSpacing: 2,
            }}
          >
            ▶ 세부 항목
          </div>
          <div
            style={{
              padding: 14,
              display: "flex",
              flexDirection: "column",
              gap: 7,
            }}
          >
            {subRows.map(([id, lbl, val, max, note, cat]) => (
              <div
                key={id}
                style={{ display: "flex", alignItems: "center", gap: 7 }}
              >
                <span style={{ width: 32, fontSize: 9, color: CAT_C[cat] }}>
                  {id}
                </span>
                <span style={{ width: 110, color: S.muted, fontSize: 10 }}>
                  {lbl}
                </span>
                <div style={{ flex: 1 }}>
                  <Bar
                    val={Math.max(0, val)}
                    max={max}
                    color={CAT_C[cat]}
                    h={6}
                  />
                </div>
                <span
                  style={{
                    width: 32,
                    textAlign: "right",
                    fontSize: 11,
                    color: val < 0 ? "#FF6B6B" : S.text,
                  }}
                >
                  {val}
                </span>
                <span
                  style={{
                    width: 120,
                    fontSize: 9,
                    color: S.dim,
                    textAlign: "right",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    whiteSpace: "nowrap",
                  }}
                >
                  {note}
                </span>
              </div>
            ))}
          </div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <div
            style={{
              background: S.panel,
              border: `1px solid ${score.gradeColor}44`,
              borderRadius: 8,
              padding: 20,
              textAlign: "center",
            }}
          >
            <div style={{ fontSize: 10, color: S.muted, marginBottom: 6 }}>
              {playerInfo?.game_name ?? `#${ps.player_id}`} · {ps.position} ·{" "}
              {ps.champion_name}
            </div>
            <div
              style={{
                fontSize: 56,
                fontWeight: 700,
                color: score.gradeColor,
                lineHeight: 1,
              }}
            >
              {score.grade}
            </div>
            <div style={{ fontSize: 28, color: S.text, marginTop: 8 }}>
              {score.total_adj}pt
            </div>
            <div style={{ fontSize: 10, color: S.muted, marginTop: 4 }}>
              보정 전 {score.total_raw}pt
            </div>
          </div>
          <div
            style={{
              background: S.panel,
              border: `1px solid ${S.border}`,
              borderRadius: 8,
              padding: 14,
            }}
          >
            {Object.keys(CAT_L).map((cat) => {
              const val = Math.round(score.cats_adj[cat]);
              const raw = Math.round(score.cats_raw[cat]);
              return (
                <div key={cat} style={{ marginBottom: 10 }}>
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      fontSize: 10,
                      marginBottom: 4,
                    }}
                  >
                    <span style={{ color: CAT_C[cat] }}>
                      {cat} {CAT_L[cat]}
                    </span>
                    <span style={{ color: S.text }}>
                      {val}/{CAT_M[cat]}
                    </span>
                  </div>
                  <Bar
                    val={val}
                    max={CAT_M[cat]}
                    color={CAT_C[cat]}
                    rawVal={raw}
                    h={10}
                  />
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════
// TAB: TBI 분석
// ═══════════════════════════════════════════════════════════════
function TabTBI({ data }) {
  const { results, TBI, avgMmr, sigma } = data;
  const tbiS =
    TBI < 0.1
      ? { l: "🟢 RELIABLE", c: "#6BCB77" }
      : TBI < 0.2
        ? { l: "🟡 ADJUSTED", c: "#FFD93D" }
        : TBI < 0.35
          ? { l: "🟠 VOLATILE", c: "#FF9F43" }
          : { l: "🔴 ANOMALY", c: "#FF6B6B" };
  return (
    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
      <div>
        <div
          style={{
            background: S.panel,
            border: `1px solid ${S.border}`,
            borderRadius: 8,
            padding: 18,
            marginBottom: 14,
          }}
        >
          <div
            style={{
              fontSize: 10,
              color: S.muted,
              marginBottom: 14,
              letterSpacing: 2,
            }}
          >
            ▶ MMR 분포
          </div>
          {results.map(({ ps, playerInfo }) => {
            const tier = parseTierKey(playerInfo?.current_tier);
            const mmr = getMmr(tier);
            return (
              <div key={ps.player_id} style={{ marginBottom: 12 }}>
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    fontSize: 10,
                    marginBottom: 3,
                  }}
                >
                  <span style={{ color: S.text }}>
                    {POS_ICON[ps.position]}{" "}
                    {playerInfo?.game_name ?? `#${ps.player_id}`}
                  </span>
                  <span style={{ color: TIER_COLORS[tier] ?? S.muted }}>
                    {tier} · {mmr}
                  </span>
                </div>
                <Bar
                  val={mmr}
                  max={3600}
                  color={TIER_COLORS[tier] ?? S.muted}
                  h={8}
                />
              </div>
            );
          })}
          <div
            style={{
              marginTop: 14,
              padding: 12,
              background: S.bg,
              borderRadius: 6,
              fontSize: 11,
            }}
          >
            {[
              ["평균 MMR", Math.round(avgMmr), S.text],
              ["σ", sigma.toFixed(1), S.text],
              ["TBI", TBI.toFixed(4), tbiS.c],
              ["신뢰도", tbiS.l, tbiS.c],
            ].map(([k, v, c]) => (
              <div
                key={k}
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  padding: "4px 0",
                  borderBottom: `1px solid ${S.border}`,
                }}
              >
                <span style={{ color: S.muted }}>{k}</span>
                <span style={{ color: c, fontWeight: 700 }}>{v}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
      <div>
        <div
          style={{
            background: S.panel,
            border: `1px solid ${S.border}`,
            borderRadius: 8,
            padding: 18,
            marginBottom: 14,
          }}
        >
          <div
            style={{
              fontSize: 10,
              color: S.muted,
              marginBottom: 12,
              letterSpacing: 2,
            }}
          >
            ▶ 보정 계수
          </div>
          <table
            style={{ width: "100%", fontSize: 10, borderCollapse: "collapse" }}
          >
            <thead>
              <tr style={{ color: S.muted }}>
                {[
                  "플레이어",
                  "내 MMR",
                  "상대 MMR",
                  "Opp×",
                  "핸디캡",
                  "RBI",
                ].map((h) => (
                  <th
                    key={h}
                    style={{
                      padding: "4px 8px",
                      textAlign: "left",
                      fontWeight: 400,
                    }}
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {results.map(({ ps, playerInfo, score }) => {
                const tier = parseTierKey(playerInfo?.current_tier);
                return (
                  <tr
                    key={ps.player_id}
                    style={{ borderTop: `1px solid ${S.border}` }}
                  >
                    <td
                      style={{
                        padding: "6px 8px",
                        color: TIER_COLORS[tier] ?? S.muted,
                      }}
                    >
                      {playerInfo?.game_name ?? `#${ps.player_id}`}
                    </td>
                    <td style={{ padding: "6px 8px" }}>{score.meta.myMmr}</td>
                    <td style={{ padding: "6px 8px" }}>{score.meta.oppMmr}</td>
                    <td
                      style={{
                        padding: "6px 8px",
                        color:
                          parseFloat(score.meta.oppBonus) >= 1
                            ? "#6BCB77"
                            : "#FF8C42",
                      }}
                    >
                      {score.meta.oppBonus}×
                    </td>
                    <td style={{ padding: "6px 8px", color: "#6BCB77" }}>
                      +{score.meta.handicap}pt
                    </td>
                    <td
                      style={{
                        padding: "6px 8px",
                        color:
                          parseFloat(score.meta.rbi) > 1.5
                            ? "#FFD700"
                            : parseFloat(score.meta.rbi) < 0.6
                              ? "#C77DFF"
                              : S.text,
                      }}
                    >
                      {score.meta.rbi}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <div
          style={{
            background: S.panel,
            border: `1px solid ${S.border}`,
            borderRadius: 8,
            padding: 18,
          }}
        >
          <div
            style={{
              fontSize: 10,
              color: S.muted,
              marginBottom: 12,
              letterSpacing: 2,
            }}
          >
            ▶ TBI 기준
          </div>
          {[
            ["< 0.10", "🟢 RELIABLE", "#6BCB77", "정상 점수"],
            ["0.10~0.20", "🟡 ADJUSTED", "#FFD93D", "±10% 보정"],
            ["0.20~0.35", "🟠 VOLATILE", "#FF9F43", "±20% 보정"],
            ["> 0.35", "🔴 ANOMALY", "#FF6B6B", "랭킹 제외 권장"],
          ].map(([range, label, color, desc]) => {
            const cur =
              (range === "< 0.10" && TBI < 0.1) ||
              (range === "0.10~0.20" && TBI >= 0.1 && TBI < 0.2) ||
              (range === "0.20~0.35" && TBI >= 0.2 && TBI < 0.35) ||
              (range === "> 0.35" && TBI >= 0.35);
            return (
              <div
                key={range}
                style={{
                  display: "flex",
                  gap: 10,
                  alignItems: "center",
                  padding: "7px 0",
                  borderBottom: `1px solid ${S.border}`,
                  opacity: cur ? 1 : 0.35,
                }}
              >
                <span style={{ color, width: 80, fontSize: 10 }}>{range}</span>
                <span style={{ color, fontSize: 11 }}>{label}</span>
                <span style={{ color: S.muted, fontSize: 10, flex: 1 }}>
                  {desc}
                </span>
                {cur && <span style={{ color, fontSize: 10 }}>◀ 현재</span>}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════
// TAB: 지표 검사 (실 수치 + 보정 점수 확인)
// ═══════════════════════════════════════════════════════════════

// 안전한 숫자 변환 헬퍼
function safeNum(v, fallback = 0) {
  const n = Number(v);
  return isFinite(n) ? n : fallback;
}
function safeFix(v, d = 1, fallback = "-") {
  const n = Number(v);
  return isFinite(n) ? n.toFixed(d) : fallback;
}
function safeLoc(v, fallback = "0") {
  const n = Number(v);
  return isFinite(n) ? n.toLocaleString() : fallback;
}

// 에러 경계 클래스
class MetricsErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { err: null };
  }
  static getDerivedStateFromError(e) {
    return { err: e };
  }
  render() {
    if (this.state.err) {
      return (
        <div
          style={{
            padding: 24,
            background: "#1a0808",
            border: "1px solid #FF6B6B55",
            borderRadius: 8,
            color: "#FF6B6B",
            fontFamily: "monospace",
            fontSize: 12,
          }}
        >
          <div style={{ fontWeight: 700, marginBottom: 8 }}>
            ⚠ TabMetrics 렌더링 오류
          </div>
          <div style={{ color: "#ffaaaa" }}>{String(this.state.err)}</div>
          <div style={{ marginTop: 12, color: "#888", fontSize: 10 }}>
            브라우저 콘솔(F12)에서 상세 스택을 확인하세요.
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

function TabMetricsInner({ data, match }) {
  const { results } = data;
  const [selIdx, setSelIdx] = useState(0);
  const safeIdx = Math.min(selIdx, Math.max(0, results.length - 1));
  const r = results[safeIdx];
  if (!r) return <div style={{ color: "#888", padding: 24 }}>데이터 없음</div>;

  const { ps, playerInfo, score, opp } = r;
  const role = (ps.position || "TOP").toUpperCase();
  const durMin = Math.max(1, safeNum(match.game_duration, 1800) / 60);
  const t = ROLE_TARGETS[role] ?? ROLE_TARGETS.TOP;
  const raw = score.raw ?? {};
  const meta = score.meta ?? {};
  const catsR = score.cats_raw ?? {};
  const catsA = score.cats_adj ?? {};

  // ── 팀 집계 (안전) ──────────────────────────────────────────
  const myTeam = results.filter(
    (x) =>
      (x.ps.team_side || "").toLowerCase() ===
      (ps.team_side || "").toLowerCase(),
  );
  const tkills = Math.max(
    1,
    myTeam.reduce((s, x) => s + safeNum(x.ps.kills), 0),
  );
  const tdeaths = Math.max(
    1,
    myTeam.reduce((s, x) => s + safeNum(x.ps.deaths), 0),
  );
  const tdmg = Math.max(
    1,
    myTeam.reduce((s, x) => s + safeNum(x.ps.damage_dealt), 0),
  );

  // ── 표시용 수치 (모두 안전하게) ────────────────────────────
  const V = {
    kp: safeFix(((safeNum(ps.kills) + safeNum(ps.assists)) / tkills) * 100),
    ds: safeFix((safeNum(ps.deaths) / tdeaths) * 100),
    dmgShare: safeFix((safeNum(ps.damage_dealt) / tdmg) * 100),
    gpm: Math.round(safeNum(ps.gold_earned) / durMin),
    dpg:
      ps.gold_earned > 0
        ? safeFix(safeNum(ps.damage_dealt) / safeNum(ps.gold_earned), 2)
        : "0",
    dpm: Math.round(safeNum(ps.damage_dealt) / durMin),
    ddRatio:
      ps.deaths > 0
        ? safeLoc(Math.round(safeNum(ps.damage_dealt) / safeNum(ps.deaths)))
        : "무사망",
    vsPM: safeFix(safeNum(ps.vision_score) / durMin, 2),
    ccPM: safeFix(safeNum(ps.total_time_cc_dealt) / durMin),
    passiveG: Math.round(Math.max(0, safeNum(match.game_duration) - 110) * 1.9),
  };
  const csBase = safeNum(ps.cs) || safeNum(ps.minionsKilled) || 0;
  V.csEff =
    safeNum(ps.gold_earned) > 0
      ? safeFix(
          ((csBase * 21) / Math.max(1, safeNum(ps.gold_earned) - V.passiveG)) *
            100,
        )
      : "0";

  // ── 지표 행 데이터 (try-catch per row) ─────────────────────
  function makeRow(id, name, rawVal, target, rawPt, maxPt, detail, opts = {}) {
    return {
      id,
      name,
      rawVal: String(rawVal ?? "-"),
      target: String(target ?? ""),
      rawPt: isFinite(rawPt) ? rawPt : 0,
      maxPt: maxPt ?? 0,
      detail: String(detail ?? ""),
      isBonus: !!opts.bonus,
      isPenalty: !!opts.penalty,
    };
  }

  // ── A 카테고리 ─────────────────────────────────────────────
  const rowsA = [
    makeRow(
      "A1",
      "킬 관여율 (KP)",
      `${V.kp}%`,
      `기준 ${safeFix(safeNum(t.kp) * 100, 0)}%`,
      Math.round(safeNum(raw.A1)),
      85,
      `킬 ${safeNum(ps.kills)} + 어시 ${safeNum(ps.assists)} / 팀킬 ${tkills}`,
    ),
    makeRow(
      "A2",
      "사망 점유율 (DS)",
      `${V.ds}%`,
      `기준 ${safeFix(safeNum(t.ds) * 100, 0)}%`,
      Math.round(safeNum(raw.A2)),
      35,
      `사망 ${safeNum(ps.deaths)} / 팀사망 ${tdeaths}`,
    ),
    makeRow(
      "A3",
      "전투 기여율 (Combat Share)",
      `딜 ${safeLoc(safeNum(ps.damage_dealt))}`,
      `기준 ${safeFix(safeNum(t.dmg) * 100, 0)}%`,
      Math.round(safeNum(raw.A3)),
      80,
      `딜 점유 ${V.dmgShare}% / 흡수 포함 통합`,
    ),
    makeRow(
      "DPD",
      "Death당 Damage",
      V.ddRatio,
      `기준 ${safeLoc(safeNum(t.ddRatio, 8000))}`,
      Math.round(safeNum(raw.A4)),
      30,
      `총 딜 ${safeLoc(safeNum(ps.damage_dealt))} / 사망 ${safeNum(ps.deaths)}회`,
    ),
  ];

  // ── B 카테고리 ─────────────────────────────────────────────
  const rowsB = [
    makeRow(
      "B1",
      "분당 골드 (GPM)",
      `${V.gpm}/min`,
      `기준 ${safeNum(t.gpm)}`,
      Math.round(safeNum(raw.B1)),
      65,
      `총 골드 ${safeLoc(safeNum(ps.gold_earned))} / ${durMin.toFixed(0)}분`,
    ),
    makeRow(
      "B3",
      "골드당 딜 (DPG)",
      V.dpg,
      `기준 ${safeNum(t.dpg)}`,
      Math.round(safeNum(raw.B3)),
      40,
      `딜 ${safeLoc(safeNum(ps.damage_dealt))} / 골드 ${safeLoc(safeNum(ps.gold_earned))}`,
    ),
    makeRow(
      "BGT",
      "CS 골드 효율",
      `${V.csEff}%`,
      `기준 ${safeFix(safeNum(t.csRatio, 0.5) * 100, 0)}%`,
      Math.round(safeNum(raw.B2)),
      25,
      `CS ${csBase} / 패시브골드(${V.passiveG}) 제외 기준`,
    ),
  ];

  // ── C 카테고리 (JUG / 라이너 분기) ─────────────────────────
  const g15str = meta.g15 ?? "-";
  const og15str = meta.og15 ?? "-";
  const xp15 = meta.xp15 ?? "-";
  const ox15 = meta.ox15 ?? "-";
  const d15str = meta.d15 ?? "-";
  const od15str = meta.od15 ?? "-";
  const cs15 = meta.cs15 ?? "-";
  const ocs15 = meta.ocs15 ?? "-";
  const myLv15 = meta.myLv15 ?? null;
  const oppLv15 = meta.oppLv15 ?? null;
  const qSec = meta.questTimeSec ?? null;

  // ── C' JUG 전용 변수 ────────────────────────────────────────
  const jugCs15 = meta.jugCs15 ?? "-";
  const jugOppCs15 = meta.jugOppCs15 ?? "-";
  const jugMyTotalCS = safeNum(meta.jugMyTotalCS);
  const jugMyOwnCS = safeNum(meta.jugMyOwnCS);
  const jugMyEnemyCS = safeNum(meta.jugMyEnemyCS);
  const jugMyInvRate = meta.jugMyInvRate ?? "0";
  const jugOppTotalCS = safeNum(meta.jugOppTotalCS);
  const jugOppOwnCS = safeNum(meta.jugOppOwnCS);
  const jugOppEnemyCS = safeNum(meta.jugOppEnemyCS);
  const jugOppInvRate = meta.jugOppInvRate ?? "0";
  const estScuttles = Math.max(1, Math.floor(durMin / 5));
  const scuttleCount = safeNum(meta.scuttleCount);

  const rowsC_jug = [
    // C'1: 정글 골드 리드 @15
    makeRow(
      "C'1",
      "정글 골드 리드 @15",
      g15str !== "-" ? `${safeLoc(safeNum(g15str))}G` : "데이터 없음",
      g15str !== "-"
        ? `상대 JUG ${safeLoc(safeNum(og15str))}G (${safeNum(g15str) - safeNum(og15str) >= 0 ? "+" : ""}${(safeNum(g15str) - safeNum(og15str)).toLocaleString()}G)`
        : "타임라인 없음",
      Math.round(safeNum(raw.C2)),
      35,
      "골드 타임라인 15분 기준 / ±500G = ±35pt",
    ),
    // C'2: 정글 XP 리드 @15
    makeRow(
      "C'2",
      "정글 XP 리드 @15",
      xp15 !== "-" ? `${safeLoc(safeNum(xp15))}xp` : "데이터 없음",
      xp15 !== "-"
        ? `상대 JUG ${safeLoc(safeNum(ox15))}xp (${safeNum(xp15) - safeNum(ox15) >= 0 ? "+" : ""}${(safeNum(xp15) - safeNum(ox15)).toLocaleString()}xp)`
        : "타임라인 없음",
      Math.round(safeNum(raw.C1)),
      35,
      "레벨 진행도(Level Progress) 기반",
    ),
    // C'3: 바위게 점유율
    makeRow(
      "C'3",
      "바위게 점유율",
      `${scuttleCount}회 / 추정 ${estScuttles}회`,
      `점유율 ${Math.round((scuttleCount / estScuttles) * 100)}% (만점 기준 60%↑)`,
      Math.round(safeNum(raw.C_scuttle)),
      30,
      `점유율×50pt 적용 / 상한 30pt`,
    ),
    // C'4: 정글 캠프 리드 @15 + 카정 성공률
    makeRow(
      "C'4",
      "캠프 리드 @15 + 카정 성공률",
      jugCs15 !== "-"
        ? `내 CS@15 ${jugCs15} vs 상대 ${jugOppCs15} (${safeNum(jugCs15) - safeNum(jugOppCs15) >= 0 ? "+" : ""}${safeNum(jugCs15) - safeNum(jugOppCs15)}캠프)`
        : `전체: 내 ${jugMyTotalCS} (본인 ${jugMyOwnCS}+카정 ${jugMyEnemyCS}) / 상대 ${jugOppTotalCS}`,
      jugCs15 !== "-"
        ? `카정률 내 ${jugMyInvRate}% vs 상대 ${jugOppInvRate}%`
        : "타임라인 없음 (전체 기준)",
      Math.round(safeNum(raw.C_camp)),
      45,
      `@15 CS차(×2.5pt/캠프) + 카정률 리드(×100pt) | 본인캠프 ${jugMyOwnCS} / 카정 ${jugMyEnemyCS}개`,
    ),
    // C'5: 솔로킬
    makeRow(
      "C'5",
      "솔로킬",
      `${safeNum(ps.solo_kills)}회`,
      "1회=10pt (cap 25pt)",
      Math.round(safeNum(raw.C6_jug)),
      25,
      `${safeNum(ps.solo_kills)} × 10 = ${safeNum(ps.solo_kills) * 10}pt`,
    ),
    // C'6: 첫 포탑 (킬/어시스트)
    makeRow(
      "C'6",
      "첫 포탑 참여",
      ps.first_tower_kill ? "킬" : ps.first_tower_assist ? "어시스트" : "없음",
      "킬 +20pt / 어시스트 +15pt",
      Math.round(safeNum(raw.C7_jug)),
      20,
      "정글러 포탑 기여도 측정 — 어시스트 가점",
    ),
    // C'7: 퀘스트 클리어 리드
    makeRow(
      "C'7",
      "퀘스트 클리어 리드",
      meta.questTimeSec != null
        ? `${Math.floor(meta.questTimeSec / 60)}분${meta.questTimeSec % 60}초`
        : "미완료",
      (() => {
        const myQ = meta.questTimeSec;
        const oppQ = opp ? parseQuestTime(opp.quest_time) : null;
        if (myQ == null) return "내 퀘스트 미완료";
        if (oppQ == null)
          return opp ? "상대 미완료 또는 데이터 없음" : "상대 없음";
        const diff = oppQ - myQ;
        return `상대 ${Math.floor(oppQ / 60)}분${oppQ % 60}초 (${diff >= 0 ? "+" : ""}${diff}초 리드)`;
      })(),
      Math.round(safeNum(raw.C8_jug)),
      30,
      "1분 먼저 클리어=+20pt / cap 30pt",
    ),
  ];

  const rowsC_lane = [
    makeRow(
      "C1",
      "레벨 진행도 리드 @15",
      myLv15 != null ? `Lv${myLv15}` : "데이터 없음",
      myLv15 != null
        ? `상대 Lv${oppLv15} (리드 ${safeNum(myLv15) - safeNum(oppLv15) >= 0 ? "+" : ""}${safeNum(myLv15) - safeNum(oppLv15)})`
        : "타임라인 없음",
      Math.round(safeNum(raw.C1)),
      45,
      "XP → getLevelProgress 변환, 1레벨 리드≒+45pt",
    ),
    makeRow(
      "C2",
      "골드 리드 @15",
      g15str !== "-" ? `${safeLoc(safeNum(g15str))}G` : "데이터 없음",
      g15str !== "-"
        ? `상대 ${safeLoc(safeNum(og15str))}G (리드 ${safeNum(g15str) - safeNum(og15str) >= 0 ? "+" : ""}${(safeNum(g15str) - safeNum(og15str)).toLocaleString()})`
        : "타임라인 없음",
      Math.round(safeNum(raw.C2)),
      40,
      `±400G=±40pt / 최대 ±20pt cap`,
    ),
    makeRow(
      "C3",
      "딜 리드 @15",
      d15str !== "-" ? `${safeLoc(safeNum(d15str))}` : "데이터 없음",
      d15str !== "-"
        ? `상대 ${safeLoc(safeNum(od15str))} (리드 ${safeNum(d15str) - safeNum(od15str) >= 0 ? "+" : ""}${(safeNum(d15str) - safeNum(od15str)).toLocaleString()})`
        : "타임라인 없음",
      Math.round(safeNum(raw.C3)),
      35,
      `±800딜=±35pt / 최대 ±15pt cap`,
    ),
    makeRow(
      "C4",
      "CS 리드 @15",
      cs15 !== "-" ? `${cs15}CS` : "데이터 없음",
      cs15 !== "-"
        ? `상대 ${ocs15}CS (리드 ${safeNum(cs15) - safeNum(ocs15) >= 0 ? "+" : ""}${safeNum(cs15) - safeNum(ocs15)})`
        : "타임라인 없음",
      Math.round(safeNum(raw.C4)),
      30,
      `10CS=+15pt / 최대 ±15pt cap`,
    ),
    makeRow(
      "C6",
      "솔로킬",
      `${safeNum(ps.solo_kills)}회`,
      "1회 = 12pt (cap 35)",
      Math.round(safeNum(raw.C6)),
      35,
      `${safeNum(ps.solo_kills)} × 12 = ${safeNum(ps.solo_kills) * 12}pt`,
    ),
    makeRow(
      "C7",
      "첫 포탑 (홈라인)",
      ps.first_tower_kill ? "킬" : ps.first_tower_assist ? "어시스트" : "없음",
      "홈라인 + 15분 이내 조건",
      Math.round(safeNum(raw.C7)),
      20,
      "킬 +20pt / 어시 +10pt / 15분 이후 0pt",
    ),
    makeRow(
      "C8",
      "퀘스트 완료 시간",
      qSec != null ? `${Math.floor(qSec / 60)}분${qSec % 60}초` : "미완료",
      "상대 라이너 비교",
      Math.round(safeNum(raw.C8)),
      15,
      "역할 수행 충실도 지표",
    ),
  ];

  // ── D 카테고리 (JUG / 라이너 분기) ─────────────────────────
  const dFallback = !!meta.dFallback;
  const dEarly = meta.dEarly ?? { kills: 0, assists: 0, total: 0 };
  const dLate = meta.dLate ?? { kills: 0, assists: 0, total: 0 };
  const dSplit = meta.dSplit ?? { kills: 0, assists: 0, total: 0 };

  const rowsD_jug = [
    makeRow(
      "D_early",
      "초반 맵 개입 (0~15분, 전맵)",
      dFallback
        ? `${safeNum(ps.kills_early_jungle) + safeNum(ps.kills_early_roaming)}회 (fallback)`
        : `킬 ${dEarly.kills}회 + 어시 ${dEarly.assists}회`,
      dFallback
        ? "API 합산×6pt (cap 55)"
        : `전체 킬/어시×6 → ${(dEarly.kills + dEarly.assists) * 6}pt (cap 55)`,
      Math.round(safeNum(raw.D_early)),
      55,
      "JUG는 홈존 없음 — 전맵 모든 킬/어시 유효",
    ),
    makeRow(
      "D_late",
      "중반 맵 개입 (15~25분)",
      dFallback ? "-" : `킬 ${dLate.kills}회 + 어시 ${dLate.assists}회`,
      dFallback
        ? "kill_timeline 미확보"
        : `(킬+어시)×7 → ${dLate.total * 7}pt (cap 25)`,
      Math.round(safeNum(raw.D_late)),
      25,
      "라인전 해체 구간",
    ),
    makeRow(
      "D_split",
      "후반 맵 개입 (25분~)",
      dFallback ? "-" : `킬 ${dSplit.kills}회 + 어시 ${dSplit.assists}회`,
      dFallback
        ? "kill_timeline 미확보"
        : `(킬+어시)×7 → ${dSplit.total * 7}pt (cap 20)`,
      Math.round(safeNum(raw.D_split)),
      20,
      "후반 운영 / 스플릿 지원",
    ),
  ];

  const rowsD_lane = [
    makeRow(
      "D_early",
      "초반 타라인 개입 (0~15분)",
      dFallback
        ? `${safeNum(ps.kills_early_roaming)}회 (API fallback)`
        : `킬 ${dEarly.kills}회 + 어시 ${dEarly.assists}회`,
      dFallback
        ? "kills_early_roaming (×8pt, cap 55)"
        : `킬×8 + 어시×4 → ${dEarly.kills * 8 + dEarly.assists * 4}pt (cap 55)`,
      Math.round(safeNum(raw.D_early)),
      55,
      `홈존: 좌측/상단 벽±코너 제외 | 본진 r5500 제외`,
    ),
    makeRow(
      "D_late",
      "중반 타라인 개입 (15~25분)",
      dFallback ? "-" : `킬 ${dLate.kills}회 + 어시 ${dLate.assists}회`,
      dFallback
        ? "kill_timeline 미확보"
        : `(킬+어시)×7 → ${dLate.total * 7}pt (cap 25)`,
      Math.round(safeNum(raw.D_late)),
      25,
      "라인전 해체 구간 / 4회 개입 시 만점",
    ),
    makeRow(
      "D_split",
      "후반 스플릿/로밍 (25분~)",
      dFallback ? "-" : `킬 ${dSplit.kills}회 + 어시 ${dSplit.assists}회`,
      dFallback
        ? "kill_timeline 미확보"
        : `(킬+어시)×7 → ${dSplit.total * 7}pt (cap 20)`,
      Math.round(safeNum(raw.D_split)),
      20,
      "스플릿 운영 / 3회 개입 시 만점",
    ),
  ];

  // ── E 카테고리 ─────────────────────────────────────────────
  const rowsE = [
    makeRow(
      "E1",
      "시야 점수 (보조)",
      `${safeNum(ps.vision_score)} (${V.vsPM}/min)`,
      `기준 ${safeNum(t.vs)}/min`,
      Math.round(safeNum(raw.E1)),
      20,
      "Riot 공식 지표 / inflate 허점으로 보조 사용",
    ),
    makeRow(
      "E2",
      "와드 설치",
      `${safeNum(ps.wards_placed)}개 (제어 ${safeNum(ps.vision_wards_bought)}개)`,
      `기준 ${safeNum(t.wPer5, 0.8)}/5분`,
      Math.round(safeNum(raw.E2)),
      50,
      "WARD_PLACED 이벤트 기반 (파이프라인 필요)",
    ),
    makeRow(
      "E3",
      "와드 파괴",
      `${safeNum(ps.wards_killed)}개`,
      `기준 ${safeNum(t.wk, 0.8)}/5분`,
      Math.round(safeNum(raw.E3)),
      30,
      "WARD_KILL 이벤트 기반 (파이프라인 필요)",
    ),
    ...(role !== "JUG"
      ? [
          makeRow(
            "E_SC",
            "바위게 점유 보너스",
            `${safeNum(ps.scuttle_crab_kills)}마리`,
            "1마리=+8pt (cap 20pt) — 라이너 보너스",
            Math.round(safeNum(raw.E_scuttle)),
            20,
            `라이너가 바위게 처치 시 보너스 / 정글 지원 가치`,
            { bonus: true },
          ),
        ]
      : []),
  ];

  // ── F 카테고리 ─────────────────────────────────────────────
  const rowsF = [
    makeRow(
      "F_OBJ",
      "오브젝트 기여율",
      "-",
      `기준 ${safeFix(safeNum(t.objRate, 0.75) * 100, 0)}%`,
      Math.round(safeNum(raw.F_OBJ)),
      55,
      "object_timeline 파싱 구현 예정",
    ),
    makeRow(
      "F3",
      "구조물 기여",
      `포탑 ${safeNum(ps.turret_takedowns)} / 억제기 ${safeNum(ps.inhibitor_takedowns)}`,
      "포탑×2 + 억제기×5 / durMin × 10",
      Math.round(safeNum(raw.F3)),
      55,
      `구조물 점수 ${safeNum(ps.turret_takedowns) * 2 + safeNum(ps.inhibitor_takedowns) * 5}`,
    ),
    makeRow(
      "F_DCR",
      "데스없는 전투 참여",
      "-",
      "전투 참여 후 10초 내 생존율",
      Math.round(safeNum(raw.F_DCR)),
      55,
      "kill_timeline 교차 검증 구현 예정",
    ),
    makeRow(
      "F1",
      "CC 기여 (보너스)",
      `${V.ccPM}s/min`,
      `기준 ${safeNum(t.cc)}s/min`,
      Math.round(safeNum(raw.F1)),
      30,
      "보너스 지표: 만점 필수 아님 / +30pt 상한",
      { bonus: true },
    ),
  ];

  // ── 보정 ───────────────────────────────────────────────────
  const deadPenalty = safeNum(meta.deadPenalty, 0);
  const phaseW = DEAD_PHASE_WEIGHT[role] ?? DEAD_PHASE_WEIGHT.TOP;
  const rowsPenalty = [
    makeRow(
      "DEAD",
      "사망 패널티 (DEAD_PENALTY)",
      `${deadPenalty}pt`,
      `역할 임계값 ${safeFix(safeNum(t.dead) * 100, 0)}%`,
      deadPenalty,
      0,
      `페이즈별 가중: Early×${phaseW.early} Mid×${phaseW.mid} Late×${phaseW.late}`,
      { penalty: true },
    ),
  ];

  // ── 섹션 목록 ───────────────────────────────────────────────
  const sections = [
    {
      cat: "A",
      label: "전투 기여",
      color: CAT_C.A,
      maxPt: CAT_M.A,
      rows: rowsA,
    },
    {
      cat: "B",
      label: "경제 효율",
      color: CAT_C.B,
      maxPt: CAT_M.B,
      rows: rowsB,
    },
    {
      cat: "C",
      label: role === "JUG" ? "정글 라인전" : "라인전 성과",
      color: CAT_C.C,
      maxPt: CAT_M.C,
      rows: role === "JUG" ? rowsC_jug : rowsC_lane,
    },
    {
      cat: "D",
      label: "맵 개입",
      color: CAT_C.D,
      maxPt: CAT_M.D,
      rows: role === "JUG" ? rowsD_jug : rowsD_lane,
    },
    { cat: "E", label: "비전", color: CAT_C.E, maxPt: CAT_M.E, rows: rowsE },
    { cat: "F", label: "팀 지원", color: CAT_C.F, maxPt: CAT_M.F, rows: rowsF },
    {
      cat: "보정",
      label: "보정 계수",
      color: "#888",
      maxPt: 0,
      rows: rowsPenalty,
    },
  ];

  // ── 미니 바 컴포넌트 ────────────────────────────────────────
  function MiniBar({ val, max, color, isPenalty }) {
    const v = isFinite(val) ? val : 0;
    if (max === 0) {
      const pct = Math.min(100, (Math.abs(v) / 25) * 100);
      return (
        <div
          style={{
            background: S.dim,
            borderRadius: 3,
            height: 6,
            width: 80,
            position: "relative",
          }}
        >
          <div
            style={{
              position: "absolute",
              width: `${pct}%`,
              height: "100%",
              background: v < 0 ? "#FF6B6B" : "#6BCB77",
              borderRadius: 3,
            }}
          />
        </div>
      );
    }
    const pct = Math.max(0, Math.min(100, (v / max) * 100));
    return (
      <div
        style={{
          background: S.dim,
          borderRadius: 3,
          height: 6,
          width: 80,
          position: "relative",
        }}
      >
        <div
          style={{
            position: "absolute",
            width: `${pct}%`,
            height: "100%",
            background: v < 0 ? "#FF6B6B" : isPenalty ? "#888" : color,
            borderRadius: 3,
          }}
        />
      </div>
    );
  }

  return (
    <div>
      {/* 플레이어 선택 버튼 */}
      <div
        style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 20 }}
      >
        {results.map(({ ps: p, playerInfo: pi, score: sc }, idx) => (
          <button
            key={`${p.player_id}-${idx}`}
            onClick={() => setSelIdx(idx)}
            style={{
              padding: "8px 14px",
              borderRadius: 6,
              cursor: "pointer",
              fontFamily: S.font,
              fontSize: 11,
              border: `1px solid ${safeIdx === idx ? S.accent : S.border}`,
              background: safeIdx === idx ? S.accent + "22" : S.panel,
              color: safeIdx === idx ? S.accent : S.muted,
            }}
          >
            <span style={{ marginRight: 6 }}>{POS_ICON[p.position]}</span>
            {pi?.game_name ?? `#${p.player_id}`}
            <span
              style={{
                marginLeft: 8,
                color: sc.gradeColor ?? S.muted,
                fontWeight: 700,
              }}
            >
              {sc.grade}
            </span>
            <span style={{ marginLeft: 6, color: S.muted }}>
              {sc.total_adj}pt
            </span>
          </button>
        ))}
      </div>

      {/* 플레이어 헤더 */}
      <div
        style={{
          background: S.panel,
          border: `1px solid ${S.border}`,
          borderRadius: 8,
          padding: "14px 18px",
          marginBottom: 16,
          display: "flex",
          alignItems: "center",
          gap: 20,
          flexWrap: "wrap",
        }}
      >
        <div style={{ fontSize: 42, fontWeight: 700, color: score.gradeColor }}>
          {score.grade}
        </div>
        <div>
          <div style={{ fontSize: 14, fontWeight: 700 }}>
            {POS_ICON[ps.position]}{" "}
            {playerInfo?.game_name ?? `#${ps.player_id}`}
            <span style={{ fontSize: 11, color: S.muted, marginLeft: 8 }}>
              {role} · {ps.champion_name}
            </span>
          </div>
          <div style={{ fontSize: 11, color: S.muted, marginTop: 4 }}>
            K/D/A: {safeNum(ps.kills)}/{safeNum(ps.deaths)}/
            {safeNum(ps.assists)} · 딜: {safeLoc(safeNum(ps.damage_dealt))} ·
            골드: {safeLoc(safeNum(ps.gold_earned))} ·{durMin.toFixed(0)}분
          </div>
        </div>
        <div style={{ marginLeft: "auto", display: "flex", gap: 24 }}>
          {[
            ["보정 전", score.total_raw, S.muted],
            ["보정 후", score.total_adj, score.gradeColor],
            ["DEAD", deadPenalty, deadPenalty < 0 ? "#FF6B6B" : S.muted],
          ].map(([l, v, c]) => (
            <div key={l} style={{ textAlign: "center" }}>
              <div style={{ fontSize: 9, color: S.muted, marginBottom: 2 }}>
                {l}
              </div>
              <div style={{ fontSize: 22, fontWeight: 700, color: c }}>{v}</div>
            </div>
          ))}
        </div>
      </div>

      {/* 카테고리별 지표 테이블 */}
      {sections.map((sec) => (
        <div
          key={sec.cat}
          style={{
            marginBottom: 14,
            background: S.panel,
            border: `1px solid ${S.border}`,
            borderRadius: 8,
            overflow: "hidden",
          }}
        >
          {/* 카테고리 헤더 */}
          <div
            style={{
              padding: "9px 16px",
              borderBottom: `1px solid ${S.border}`,
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              background: sec.color + "18",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <span
                style={{
                  width: 10,
                  height: 10,
                  borderRadius: 2,
                  background: sec.color,
                  display: "inline-block",
                }}
              />
              <span
                style={{
                  fontSize: 11,
                  fontWeight: 700,
                  color: sec.color,
                  letterSpacing: 2,
                }}
              >
                {sec.cat}
              </span>
              <span style={{ fontSize: 11, color: S.muted }}>{sec.label}</span>
            </div>
            <div style={{ fontSize: 11 }}>
              <span style={{ color: S.muted, marginRight: 6 }}>합계</span>
              <span style={{ fontWeight: 700, color: sec.color }}>
                {Math.round(safeNum(catsR[sec.cat]))}
              </span>
              {sec.maxPt > 0 && (
                <span style={{ color: S.muted }}>/{sec.maxPt}pt</span>
              )}
            </div>
          </div>

          {/* 지표 행 테이블 */}
          <div style={{ overflowX: "auto" }}>
            <table
              style={{
                width: "100%",
                borderCollapse: "collapse",
                fontSize: 11,
              }}
            >
              <thead>
                <tr style={{ background: "#0A0F1E" }}>
                  {[
                    "ID",
                    "지표명",
                    "실제 수치",
                    "기준/목표",
                    "점수",
                    "바",
                    "상세",
                  ].map((h) => (
                    <th
                      key={h}
                      style={{
                        padding: "7px 12px",
                        color: S.muted,
                        fontWeight: 400,
                        textAlign: "left",
                        whiteSpace: "nowrap",
                        borderBottom: `1px solid ${S.border}`,
                      }}
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {sec.rows.map((row, i) => {
                  const pt = isFinite(row.rawPt) ? row.rawPt : 0;
                  const ptColor = row.isPenalty
                    ? pt < 0
                      ? "#FF6B6B"
                      : S.muted
                    : row.isBonus
                      ? pt > 0
                        ? "#FFD93D"
                        : S.muted
                      : pt > 0
                        ? "#6BCB77"
                        : pt < 0
                          ? "#FF6B6B"
                          : S.muted;
                  return (
                    <tr
                      key={`${row.id}-${i}`}
                      style={{
                        background: i % 2 === 0 ? "transparent" : "#ffffff05",
                        borderBottom: `1px solid ${S.border}11`,
                      }}
                    >
                      <td
                        style={{
                          padding: "9px 12px",
                          color: sec.color,
                          fontWeight: 700,
                          fontFamily: "monospace",
                        }}
                      >
                        {row.id}
                      </td>
                      <td
                        style={{
                          padding: "9px 12px",
                          color: S.text,
                          whiteSpace: "nowrap",
                        }}
                      >
                        {row.isBonus && (
                          <span
                            style={{
                              fontSize: 9,
                              color: "#FFD93D",
                              marginRight: 5,
                              padding: "1px 4px",
                              border: "1px solid #FFD93D55",
                              borderRadius: 3,
                            }}
                          >
                            보너스
                          </span>
                        )}
                        {row.isPenalty && (
                          <span
                            style={{
                              fontSize: 9,
                              color: "#FF6B6B",
                              marginRight: 5,
                              padding: "1px 4px",
                              border: "1px solid #FF6B6B55",
                              borderRadius: 3,
                            }}
                          >
                            패널티
                          </span>
                        )}
                        {row.name}
                      </td>
                      <td
                        style={{
                          padding: "9px 12px",
                          color: S.accent,
                          fontFamily: "monospace",
                          whiteSpace: "nowrap",
                        }}
                      >
                        {row.rawVal}
                      </td>
                      <td
                        style={{
                          padding: "9px 12px",
                          color: S.muted,
                          fontSize: 10,
                          whiteSpace: "nowrap",
                        }}
                      >
                        {row.target}
                      </td>
                      <td
                        style={{
                          padding: "9px 12px",
                          fontWeight: 700,
                          color: ptColor,
                          fontFamily: "monospace",
                          whiteSpace: "nowrap",
                        }}
                      >
                        {row.isPenalty || pt < 0 ? "" : pt > 0 ? "+" : ""}
                        {pt}
                        {row.maxPt > 0 && (
                          <span style={{ color: S.dim, fontWeight: 400 }}>
                            /{row.maxPt}
                          </span>
                        )}
                      </td>
                      <td style={{ padding: "9px 12px" }}>
                        <MiniBar
                          val={pt}
                          max={row.maxPt}
                          color={sec.color}
                          isPenalty={row.isPenalty}
                        />
                      </td>
                      <td
                        style={{
                          padding: "9px 12px",
                          color: S.muted,
                          fontSize: 10,
                          whiteSpace: "nowrap",
                        }}
                      >
                        {row.detail}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ))}

      {/* 카테고리별 원점수 vs 보정점수 요약 */}
      <div
        style={{
          background: S.panel,
          border: `1px solid ${S.border}`,
          borderRadius: 8,
          padding: "16px 18px",
          marginBottom: 12,
        }}
      >
        <div
          style={{
            fontSize: 10,
            color: S.muted,
            letterSpacing: 2,
            marginBottom: 12,
          }}
        >
          ▶ 카테고리별 원점수 vs 보정점수
        </div>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          {Object.keys(CAT_L).map((cat) => {
            const rv = Math.round(safeNum(catsR[cat]));
            const av = Math.round(safeNum(catsA[cat]));
            const diff = av - rv;
            return (
              <div
                key={cat}
                style={{
                  background: S.bg,
                  border: `1px solid ${S.border}`,
                  borderRadius: 6,
                  padding: "10px 14px",
                  minWidth: 90,
                  textAlign: "center",
                }}
              >
                <div
                  style={{
                    fontSize: 9,
                    color: CAT_C[cat],
                    marginBottom: 4,
                    letterSpacing: 1,
                  }}
                >
                  {cat} {CAT_L[cat]}
                </div>
                <div style={{ fontSize: 10, color: S.muted, marginBottom: 2 }}>
                  원점수
                </div>
                <div style={{ fontSize: 18, fontWeight: 700, color: S.text }}>
                  {rv}
                </div>
                <div
                  style={{
                    fontSize: 10,
                    color: S.muted,
                    marginTop: 4,
                    marginBottom: 2,
                  }}
                >
                  보정 후
                </div>
                <div
                  style={{ fontSize: 18, fontWeight: 700, color: CAT_C[cat] }}
                >
                  {av}
                </div>
                <div
                  style={{
                    fontSize: 9,
                    marginTop: 4,
                    color: diff > 0 ? "#6BCB77" : diff < 0 ? "#FF6B6B" : S.dim,
                  }}
                >
                  {diff > 0 ? "+" : ""}
                  {diff}
                </div>
                <div style={{ marginTop: 6 }}>
                  <Bar
                    val={av}
                    max={CAT_M[cat]}
                    color={CAT_C[cat]}
                    rawVal={rv}
                    h={5}
                  />
                </div>
              </div>
            );
          })}
        </div>
        <div
          style={{
            marginTop: 14,
            paddingTop: 14,
            borderTop: `1px solid ${S.border}`,
            display: "flex",
            gap: 16,
            flexWrap: "wrap",
            alignItems: "center",
          }}
        >
          <div style={{ fontSize: 11, color: S.muted }}>
            원점수:{" "}
            <span style={{ color: S.text, fontWeight: 700 }}>
              {score.total_raw}pt
            </span>
          </div>
          <div style={{ fontSize: 11, color: S.muted }}>
            DEAD 패널티:{" "}
            <span style={{ color: deadPenalty < 0 ? "#FF6B6B" : S.muted }}>
              {deadPenalty}pt
            </span>
          </div>
          <div style={{ fontSize: 11, color: S.muted }}>
            최종:{" "}
            <span
              style={{ color: score.gradeColor, fontWeight: 700, fontSize: 15 }}
            >
              {score.total_adj}pt
            </span>
          </div>
          <div style={{ marginLeft: "auto" }}>
            <Badge text={`GRADE ${score.grade}`} color={score.gradeColor} />
          </div>
        </div>
      </div>

      {/* 미구현 안내 */}
      <div
        style={{
          background: "#FFD93D11",
          border: `1px solid #FFD93D33`,
          borderRadius: 6,
          padding: "10px 14px",
          fontSize: 10,
          color: "#FFD93D",
        }}
      >
        ⚠ 구현 예정(현재 0pt): D_후반 개입 · F_오브젝트 · F_데스없는전투 · E2/E3
        이벤트기반 (event_timeline 파이프라인 구축 필요)
      </div>
    </div>
  );
}

function TabMetrics({ data, match }) {
  return (
    <MetricsErrorBoundary>
      <TabMetricsInner data={data} match={match} />
    </MetricsErrorBoundary>
  );
}

// ═══════════════════════════════════════════════════════════════
// TAB: 레이팅 변동
// ═══════════════════════════════════════════════════════════════
function LPBar({ before, after, color }) {
  return (
    <div
      style={{
        position: "relative",
        height: 8,
        background: "#0A1628",
        borderRadius: 4,
        overflow: "hidden",
      }}
    >
      <div
        style={{
          position: "absolute",
          left: 0,
          top: 0,
          bottom: 0,
          width: `${Math.max(0, Math.min(100, before))}%`,
          background: "#1E3A5F",
          borderRadius: 4,
        }}
      />
      <div
        style={{
          position: "absolute",
          left: 0,
          top: 0,
          bottom: 0,
          width: `${Math.max(0, Math.min(100, after))}%`,
          background: color,
          borderRadius: 4,
          opacity: 0.85,
        }}
      />
    </div>
  );
}

function DetailChip({ label, value, color }) {
  return (
    <div
      style={{
        background: "#07090F",
        border: "1px solid #182040",
        borderRadius: 6,
        padding: "6px 10px",
        textAlign: "center",
        minWidth: 72,
      }}
    >
      <div
        style={{
          fontSize: 9,
          color: "#4A6080",
          marginBottom: 3,
          letterSpacing: 1,
        }}
      >
        {label}
      </div>
      <div style={{ fontSize: 13, fontWeight: 700, color: color ?? "#C8D8F0" }}>
        {value}
      </div>
    </div>
  );
}

function TabRatingPreview({ data, match }) {
  const { results } = data;
  const [gamesInput, setGamesInput] = useState(50);

  // ✅ FIX: toLowerCase() 후 소문자로 비교
  const blueWin = (match.win_team || "").toLowerCase() === "blue";

  // ✅ FIX: "blue"/"red" 소문자로 비교
  const getTeamAvgMMR = (side) => {
    const team = results.filter(
      (r) => (r.ps.team_side ?? "").toLowerCase() === side,
    );
    const sum = team.reduce(
      (s, r) =>
        s + (TIER_MMR[parseTierKey(r.playerInfo?.current_tier)] ?? 1200),
      0,
    );
    return sum / Math.max(1, team.length);
  };
  // ✅ FIX: "blue"/"red" 소문자 인수
  const blueAvg = getTeamAvgMMR("blue");
  const redAvg = getTeamAvgMMR("red");

  const playerElos = results.map(({ ps, playerInfo, score }) => {
    // ✅ FIX: toLowerCase() 후 소문자로 비교
    const isBlue = (ps.team_side ?? "").toLowerCase() === "blue";
    const isWin = isBlue === blueWin;
    const myMMR = TIER_MMR[parseTierKey(playerInfo?.current_tier)] ?? 1200;
    const oppAvg = isBlue ? redAvg : blueAvg;
    const elo = calcElo({
      myMMR,
      oppAvgMMR: oppAvg,
      isWin,
      gameScore: score.total_adj,
      gamesPlayed: gamesInput,
    });
    const before = mmrToRankInfo(myMMR);
    const after = mmrToRankInfo(myMMR + elo.delta);
    return { ps, playerInfo, score, isWin, myMMR, oppAvg, elo, before, after };
  });

  // ✅ FIX: "blue"/"red" 소문자로 비교
  const blueTeam = playerElos.filter(
    (p) => (p.ps.team_side ?? "").toLowerCase() === "blue",
  );
  const redTeam = playerElos.filter(
    (p) => (p.ps.team_side ?? "").toLowerCase() === "red",
  );

  return (
    <div>
      {/* 설정 패널 */}
      <div
        style={{
          background: S.panel,
          border: `1px solid ${S.border}`,
          borderRadius: 8,
          padding: "14px 18px",
          marginBottom: 18,
          display: "flex",
          alignItems: "center",
          gap: 20,
          flexWrap: "wrap",
        }}
      >
        <div style={{ fontSize: 10, color: S.muted, letterSpacing: 2 }}>
          ▶ 시뮬레이션 설정
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <span style={{ fontSize: 11, color: S.text }}>누적 게임 수</span>
          <input
            type="range"
            min={0}
            max={200}
            value={gamesInput}
            onChange={(e) => setGamesInput(Number(e.target.value))}
            style={{ width: 120, accentColor: S.accent }}
          />
          <span
            style={{
              fontSize: 13,
              fontWeight: 700,
              color: S.accent,
              minWidth: 32,
              textAlign: "right",
            }}
          >
            {gamesInput}
          </span>
        </div>
        <div style={{ display: "flex", gap: 16, fontSize: 10, color: S.muted }}>
          <span>
            K-Factor:{" "}
            <span style={{ color: S.text, fontWeight: 700 }}>
              {getKFactor(gamesInput)}
            </span>
          </span>
          <span>
            블루 평균:{" "}
            <span style={{ color: "#6AB4FF", fontWeight: 700 }}>
              {Math.round(blueAvg)}
            </span>
          </span>
          <span>
            레드 평균:{" "}
            <span style={{ color: "#FF7070", fontWeight: 700 }}>
              {Math.round(redAvg)}
            </span>
          </span>
        </div>
      </div>

      {/* 팀별 카드 */}
      {[
        {
          side: "blue",
          team: blueTeam,
          win: blueWin,
          label: "🔵 블루팀",
          accent: "#1E6AFF",
        },
        {
          side: "red",
          team: redTeam,
          win: !blueWin,
          label: "🔴 레드팀",
          accent: "#FF3A3A",
        },
      ].map(({ side, team, win, label, accent }) => (
        <div key={side} style={{ marginBottom: 20 }}>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 10,
              marginBottom: 10,
            }}
          >
            {/* ✅ FIX: side === "blue" */}
            <span
              style={{
                fontSize: 11,
                color: side === "blue" ? "#6AB4FF" : "#FF7070",
                letterSpacing: 2,
              }}
            >
              {label}
            </span>
            <span
              style={{
                fontSize: 10,
                padding: "2px 8px",
                borderRadius: 3,
                background: win ? "#6BCB7722" : "#FF6B6B22",
                color: win ? "#6BCB77" : "#FF6B6B",
                border: `1px solid ${win ? "#6BCB7744" : "#FF6B6B44"}`,
              }}
            >
              {win ? "승리" : "패배"}
            </span>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {team.map(
              ({ ps, playerInfo, score, isWin, elo, before, after }) => {
                const delta = elo.delta;
                const deltaColor = delta >= 0 ? "#6BCB77" : "#FF6B6B";
                const rankColor = TIER_COLORS[after.rank] ?? S.text;
                const promoted =
                  RANK_TIERS.findIndex((t) => t.rank === after.rank) >
                  RANK_TIERS.findIndex((t) => t.rank === before.rank);
                const demoted =
                  RANK_TIERS.findIndex((t) => t.rank === after.rank) <
                  RANK_TIERS.findIndex((t) => t.rank === before.rank);
                return (
                  <div
                    key={ps.player_id}
                    style={{
                      background: S.panel,
                      border: `1px solid ${promoted ? "#FFD70055" : demoted ? "#FF6B6B55" : S.border}`,
                      borderLeft: `3px solid ${accent}`,
                      borderRadius: 8,
                      padding: "14px 16px",
                    }}
                  >
                    <div
                      style={{
                        display: "flex",
                        alignItems: "flex-start",
                        justifyContent: "space-between",
                        flexWrap: "wrap",
                        gap: 10,
                        marginBottom: 12,
                      }}
                    >
                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: 10,
                        }}
                      >
                        <span style={{ fontSize: 18 }}>
                          {POS_ICON[ps.position]}
                        </span>
                        <div>
                          <div
                            style={{
                              fontSize: 13,
                              fontWeight: 700,
                              color: S.text,
                            }}
                          >
                            {playerInfo?.game_name ?? `#${ps.player_id}`}
                          </div>
                          <div style={{ fontSize: 10, marginTop: 2 }}>
                            <span
                              style={{
                                color: TIER_COLORS[before.rank] ?? S.muted,
                              }}
                            >
                              {before.display} {before.lp}LP
                            </span>
                            <span style={{ color: S.dim, margin: "0 6px" }}>
                              →
                            </span>
                            <span style={{ color: rankColor, fontWeight: 700 }}>
                              {after.display} {after.lp}LP
                            </span>
                          </div>
                        </div>
                      </div>
                      <div style={{ textAlign: "right" }}>
                        <div
                          style={{
                            fontSize: 28,
                            fontWeight: 700,
                            color: deltaColor,
                            lineHeight: 1,
                          }}
                        >
                          {delta >= 0 ? "+" : ""}
                          {delta}
                        </div>
                        <div
                          style={{ fontSize: 9, color: S.muted, marginTop: 3 }}
                        >
                          MMR {before.mmr} → {before.mmr + delta}
                        </div>
                      </div>
                    </div>
                    <div style={{ marginBottom: 12 }}>
                      <div
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          fontSize: 9,
                          color: S.muted,
                          marginBottom: 4,
                        }}
                      >
                        <span>이전 {before.lp}LP</span>
                        <span>이후 {after.lp}LP</span>
                      </div>
                      <LPBar
                        before={before.lp}
                        after={after.lp}
                        color={deltaColor}
                      />
                    </div>
                    <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                      <DetailChip
                        label="게임 점수"
                        value={`${score.total_adj}pt`}
                        color={score.gradeColor}
                      />
                      <DetailChip
                        label="등급"
                        value={score.grade}
                        color={score.gradeColor}
                      />
                      <DetailChip
                        label="기대 승률"
                        value={`${(elo.expected * 100).toFixed(1)}%`}
                        color={
                          elo.expected < 0.4
                            ? "#6BCB77"
                            : elo.expected > 0.6
                              ? "#FF8C42"
                              : S.text
                        }
                      />
                      <DetailChip
                        label="퍼포먼스"
                        value={`${elo.perfMod >= 0 ? "+" : ""}${elo.perfMod}`}
                        color={
                          elo.perfMod > 0
                            ? "#6BCB77"
                            : elo.perfMod < 0
                              ? "#FF6B6B"
                              : S.muted
                        }
                      />
                      <DetailChip label="K-Factor" value={elo.K} />
                      <DetailChip
                        label="결과"
                        value={isWin ? "✅ WIN" : "❌ LOSS"}
                        color={isWin ? "#6BCB77" : "#FF6B6B"}
                      />
                    </div>
                    {promoted && (
                      <div
                        style={{
                          marginTop: 10,
                          padding: "7px 12px",
                          background: "#FFD70011",
                          border: "1px solid #FFD70044",
                          borderRadius: 6,
                          fontSize: 11,
                          color: "#FFD700",
                          textAlign: "center",
                        }}
                      >
                        🎉 승급 &nbsp;
                        <span style={{ color: TIER_COLORS[before.rank] }}>
                          {before.display}
                        </span>
                        &nbsp;→&nbsp;
                        <span
                          style={{
                            color: TIER_COLORS[after.rank],
                            fontWeight: 700,
                          }}
                        >
                          {after.display}
                        </span>
                      </div>
                    )}
                    {demoted && (
                      <div
                        style={{
                          marginTop: 10,
                          padding: "7px 12px",
                          background: "#FF6B6B11",
                          border: "1px solid #FF6B6B44",
                          borderRadius: 6,
                          fontSize: 11,
                          color: "#FF6B6B",
                          textAlign: "center",
                        }}
                      >
                        ⬇ 강등 &nbsp;
                        <span style={{ color: TIER_COLORS[before.rank] }}>
                          {before.display}
                        </span>
                        &nbsp;→&nbsp;
                        <span
                          style={{
                            color: TIER_COLORS[after.rank],
                            fontWeight: 700,
                          }}
                        >
                          {after.display}
                        </span>
                      </div>
                    )}
                  </div>
                );
              },
            )}
          </div>
        </div>
      ))}

      {/* 전체 요약 테이블 */}
      <div
        style={{
          background: S.panel,
          border: `1px solid ${S.border}`,
          borderRadius: 8,
          overflow: "hidden",
        }}
      >
        <div
          style={{
            padding: "9px 14px",
            fontSize: 10,
            color: S.muted,
            letterSpacing: 2,
            borderBottom: `1px solid ${S.border}`,
          }}
        >
          ▶ 전체 요약
        </div>
        <div style={{ overflowX: "auto" }}>
          <table
            style={{ width: "100%", borderCollapse: "collapse", fontSize: 11 }}
          >
            <thead>
              <tr style={{ background: "#07090F" }}>
                {[
                  "팀",
                  "포지션",
                  "소환사",
                  "현재 티어",
                  "게임 점수",
                  "기대 승률",
                  "퍼포먼스",
                  "MMR 변동",
                ].map((h) => (
                  <th
                    key={h}
                    style={{
                      padding: "7px 12px",
                      color: S.muted,
                      textAlign: "left",
                      fontWeight: 400,
                      fontSize: 9,
                      letterSpacing: 1,
                      whiteSpace: "nowrap",
                    }}
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {playerElos.map(({ ps, playerInfo, score, elo, before }) => {
                const delta = elo.delta;
                const dc = delta >= 0 ? "#6BCB77" : "#FF6B6B";
                // ✅ FIX: toLowerCase() 후 소문자로 비교
                const side = (ps.team_side ?? "").toLowerCase();
                return (
                  <tr
                    key={ps.player_id}
                    style={{ borderTop: `1px solid ${S.border}` }}
                  >
                    <td style={{ padding: "7px 12px" }}>
                      <span
                        style={{
                          fontSize: 9,
                          padding: "2px 6px",
                          borderRadius: 3,
                          background:
                            side === "blue" ? "#1E6AFF22" : "#FF3A3A22",
                          color: side === "blue" ? "#6AB4FF" : "#FF7070",
                          border: `1px solid ${side === "blue" ? "#1E6AFF44" : "#FF3A3A44"}`,
                        }}
                      >
                        {side === "blue" ? "블루" : "레드"}
                      </span>
                    </td>
                    <td style={{ padding: "7px 12px" }}>
                      {POS_ICON[ps.position]}
                    </td>
                    <td
                      style={{
                        padding: "7px 12px",
                        color: S.accent,
                        whiteSpace: "nowrap",
                      }}
                    >
                      {playerInfo?.game_name ?? `#${ps.player_id}`}
                    </td>
                    <td
                      style={{
                        padding: "7px 12px",
                        color: TIER_COLORS[before.rank] ?? S.muted,
                        whiteSpace: "nowrap",
                      }}
                    >
                      {before.display} {before.lp}LP
                    </td>
                    <td
                      style={{ padding: "7px 12px", color: score.gradeColor }}
                    >
                      {score.total_adj}pt ({score.grade})
                    </td>
                    <td
                      style={{
                        padding: "7px 12px",
                        color:
                          elo.expected < 0.4
                            ? "#6BCB77"
                            : elo.expected > 0.6
                              ? "#FF8C42"
                              : S.text,
                      }}
                    >
                      {(elo.expected * 100).toFixed(1)}%
                    </td>
                    <td
                      style={{
                        padding: "7px 12px",
                        color:
                          elo.perfMod > 0
                            ? "#6BCB77"
                            : elo.perfMod < 0
                              ? "#FF6B6B"
                              : S.muted,
                      }}
                    >
                      {elo.perfMod >= 0 ? "+" : ""}
                      {elo.perfMod}
                    </td>
                    <td
                      style={{
                        padding: "7px 12px",
                        fontWeight: 700,
                        color: dc,
                      }}
                    >
                      {delta >= 0 ? "+" : ""}
                      {delta}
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

// ═══════════════════════════════════════════════════════════════
// MAIN APP
// ═══════════════════════════════════════════════════════════════
export default function App() {
  const [step, setStep] = useState("loading");
  const [matches, setMatches] = useState([]);
  const [selMatch, setSelMatch] = useState(null);
  const [scoreData, setScoreData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState(null);
  const [activeTab, setActiveTab] = useState("overview");

  const sb = sbClient(SUPABASE_URL, SUPABASE_KEY);

  useEffect(() => {
    if (!SUPABASE_URL || !SUPABASE_KEY) {
      setErr(
        "src/config.js 또는 .env 파일에 SUPABASE_URL과 SUPABASE_KEY를 입력해주세요.",
      );
      setStep("error");
      return;
    }
    setLoading(true);
    sb.getMatches(30)
      .then((data) => {
        setMatches(data);
        setStep("matches");
      })
      .catch((e) => {
        setErr(e.message);
        setStep("error");
      })
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function loadScore(matchId) {
    setLoading(true);
    setErr(null);
    setSelMatch(matchId);
    try {
      const [matchArr, playStats] = await Promise.all([
        sb.getMatch(matchId),
        sb.getPlayStats(matchId),
      ]);
      const match = matchArr[0];
      if (!match) throw new Error("매치를 찾을 수 없습니다.");
      const players = await sb.getPlayers(playStats.map((p) => p.player_id));
      setScoreData({
        match,
        processed: processMatch(match, playStats, players),
      });
      setActiveTab("overview");
      setStep("score");
    } catch (e) {
      setErr(e.message);
    }
    setLoading(false);
  }

  const TABS = [
    { id: "overview", l: "팀 개요" },
    { id: "laning", l: "라인전 15분" },
    { id: "categories", l: "카테고리" },
    { id: "correction", l: "보정 전/후" },
    { id: "detail", l: "플레이어 상세" },
    { id: "tbi", l: "TBI 분석" },
    { id: "rating", l: "레이팅 변동" },
    { id: "metrics", l: "📊 지표 검사" },
  ];

  if (step === "loading")
    return (
      <div
        style={{
          background: S.bg,
          minHeight: "100vh",
          fontFamily: S.font,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <div style={{ textAlign: "center" }}>
          <div
            style={{
              fontSize: 11,
              color: S.muted,
              letterSpacing: 4,
              marginBottom: 12,
            }}
          >
            SCORE ENGINE v2.0
          </div>
          <div style={{ fontSize: 32, marginBottom: 12 }}>⏳</div>
          <div style={{ fontSize: 13, color: S.muted }}>
            Supabase 연결 중...
          </div>
          <div style={{ fontSize: 10, color: S.dim, marginTop: 8 }}>
            {SUPABASE_URL || "URL 미설정"}
          </div>
        </div>
      </div>
    );

  if (step === "error")
    return (
      <div
        style={{
          background: S.bg,
          minHeight: "100vh",
          fontFamily: S.font,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          padding: 24,
        }}
      >
        <div style={{ maxWidth: 520, width: "100%" }}>
          <div style={{ textAlign: "center", marginBottom: 20 }}>
            <div style={{ fontSize: 32, marginBottom: 8 }}>⚠️</div>
            <div style={{ fontSize: 14, color: "#FF6B6B" }}>연결 오류</div>
          </div>
          <div
            style={{
              background: S.panel,
              border: `1px solid ${S.border}`,
              borderRadius: 8,
              padding: 16,
              fontSize: 12,
              color: S.muted,
              lineHeight: 1.8,
              marginBottom: 16,
            }}
          >
            {err}
          </div>
          <div
            style={{
              background: S.panel,
              border: `1px solid ${S.border}`,
              borderRadius: 8,
              padding: 16,
              fontSize: 11,
            }}
          >
            <div style={{ color: S.muted, marginBottom: 8 }}>▶ 확인 사항</div>
            <div style={{ color: S.text, lineHeight: 2 }}>
              <div>
                1. <span style={{ color: S.accent }}>src/config.js</span> 파일이
                존재하는지 확인
              </div>
              <div>
                2. <span style={{ color: S.accent }}>.env</span> 파일에 VITE_
                접두어 확인
              </div>
              <div>3. Supabase 프로젝트 URL/Key 값 재확인</div>
              <div>4. Supabase → Settings → API 에서 값 복사</div>
            </div>
          </div>
          <button
            onClick={() => window.location.reload()}
            style={{
              marginTop: 16,
              width: "100%",
              padding: "11px",
              background: S.accent,
              border: "none",
              borderRadius: 6,
              color: "#000",
              fontFamily: S.font,
              fontSize: 12,
              fontWeight: 700,
              cursor: "pointer",
            }}
          >
            🔄 재시도
          </button>
        </div>
      </div>
    );

  if (step === "matches")
    return (
      <div
        style={{
          background: S.bg,
          minHeight: "100vh",
          fontFamily: S.font,
          color: S.text,
          padding: 24,
        }}
      >
        <div style={{ maxWidth: 820, margin: "0 auto" }}>
          <div style={{ marginBottom: 20 }}>
            <div
              style={{
                fontSize: 10,
                color: S.muted,
                letterSpacing: 3,
                marginBottom: 4,
              }}
            >
              SCORE ENGINE v2.0
            </div>
            <div style={{ fontSize: 20, fontWeight: 700, color: S.accent }}>
              매치 선택
            </div>
            <div style={{ fontSize: 10, color: S.dim, marginTop: 3 }}>
              {SUPABASE_URL}
            </div>
          </div>
          {err && (
            <div
              style={{
                fontSize: 11,
                color: "#FF6B6B",
                marginBottom: 14,
                padding: "8px 12px",
                background: "#FF6B6B11",
                borderRadius: 6,
                border: "1px solid #FF6B6B33",
              }}
            >
              {err}
            </div>
          )}
          {loading ? (
            <div style={{ textAlign: "center", padding: 40, color: S.muted }}>
              ⏳ 로딩 중...
            </div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {matches.map((m) => {
                const d = new Date(m.game_date);
                const dur = Math.round((m.game_duration || 0) / 60);
                // ✅ FIX: toLowerCase() 후 소문자로 비교
                const winBlue = (m.win_team || "").toLowerCase() === "blue";
                return (
                  <div
                    key={m.match_id}
                    onClick={() => loadScore(m.match_id)}
                    style={{
                      background: S.panel,
                      border: `1px solid ${selMatch === m.match_id ? S.accent : S.border}`,
                      borderRadius: 8,
                      padding: "14px 18px",
                      cursor: "pointer",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      flexWrap: "wrap",
                      gap: 8,
                    }}
                  >
                    <div>
                      <div
                        style={{
                          fontSize: 12,
                          color: S.accent,
                          marginBottom: 4,
                        }}
                      >
                        {m.match_id}
                      </div>
                      <div style={{ fontSize: 10, color: S.muted }}>
                        {d.toLocaleDateString("ko")}{" "}
                        {d.toLocaleTimeString("ko")} · {dur}분 · v
                        {m.game_version}
                      </div>
                    </div>
                    <div
                      style={{ display: "flex", gap: 10, alignItems: "center" }}
                    >
                      {m.series_id && (
                        <Badge
                          text={`Series ${m.series_type ?? ""}`}
                          color={S.accent}
                        />
                      )}
                      <Badge
                        text={winBlue ? "🔵 블루 승" : "🔴 레드 승"}
                        color={winBlue ? "#6AB4FF" : "#FF7070"}
                      />
                      {loading && selMatch === m.match_id && (
                        <span style={{ color: S.accent }}>⏳</span>
                      )}
                    </div>
                  </div>
                );
              })}
              {matches.length === 0 && (
                <div
                  style={{ textAlign: "center", padding: 40, color: S.muted }}
                >
                  매치 데이터가 없습니다.
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    );

  if (step === "score" && scoreData) {
    const { match, processed } = scoreData;
    const { TBI } = processed;
    const tbiS =
      TBI < 0.1
        ? { l: "🟢 RELIABLE", c: "#6BCB77" }
        : TBI < 0.2
          ? { l: "🟡 ADJUSTED", c: "#FFD93D" }
          : TBI < 0.35
            ? { l: "🟠 VOLATILE", c: "#FF9F43" }
            : { l: "🔴 ANOMALY", c: "#FF6B6B" };
    const dur = Math.round((match.game_duration || 0) / 60);
    // ✅ FIX: toLowerCase() 후 소문자로 비교
    const winBlue = (match.win_team || "").toLowerCase() === "blue";
    return (
      <div
        style={{
          background: S.bg,
          minHeight: "100vh",
          fontFamily: S.font,
          color: S.text,
        }}
      >
        <div
          style={{
            background: "linear-gradient(135deg,#070A15,#0F1E3A,#070A15)",
            borderBottom: `1px solid ${S.border}`,
            padding: "16px 24px",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            flexWrap: "wrap",
            gap: 12,
          }}
        >
          <div>
            <div
              style={{
                fontSize: 10,
                color: S.muted,
                letterSpacing: 4,
                marginBottom: 3,
              }}
            >
              SCORE ENGINE v2.0
            </div>
            <div style={{ fontSize: 17, fontWeight: 700, color: S.accent }}>
              📊 {match.match_id}
            </div>
            <div style={{ fontSize: 10, color: S.muted, marginTop: 3 }}>
              {new Date(match.game_date).toLocaleString("ko")} · {dur}분 ·{" "}
              {match.game_version}
            </div>
          </div>
          <div
            style={{
              display: "flex",
              gap: 16,
              alignItems: "center",
              flexWrap: "wrap",
            }}
          >
            <div style={{ textAlign: "center" }}>
              <div style={{ fontSize: 9, color: S.muted }}>TBI</div>
              <div style={{ fontSize: 20, fontWeight: 700, color: tbiS.c }}>
                {TBI.toFixed(3)}
              </div>
              <div style={{ fontSize: 9, color: tbiS.c }}>{tbiS.l}</div>
            </div>
            <Badge
              text={winBlue ? "🔵 블루 승" : "🔴 레드 승"}
              color={winBlue ? "#6AB4FF" : "#FF7070"}
            />
            <button
              onClick={() => {
                setStep("matches");
                setScoreData(null);
                setSelMatch(null);
              }}
              style={{
                padding: "7px 14px",
                background: "transparent",
                border: `1px solid ${S.border}`,
                borderRadius: 6,
                color: S.muted,
                fontFamily: S.font,
                fontSize: 11,
                cursor: "pointer",
              }}
            >
              ← 목록
            </button>
          </div>
        </div>

        <div
          style={{
            display: "flex",
            background: "#0A0F1C",
            borderBottom: `1px solid ${S.border}`,
            overflowX: "auto",
          }}
        >
          {TABS.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              style={{
                padding: "11px 18px",
                border: "none",
                cursor: "pointer",
                fontSize: 11,
                fontFamily: S.font,
                letterSpacing: 1,
                whiteSpace: "nowrap",
                background: activeTab === tab.id ? "#0A1628" : "transparent",
                color: activeTab === tab.id ? S.accent : S.muted,
                borderBottom:
                  activeTab === tab.id
                    ? `2px solid ${S.accent}`
                    : "2px solid transparent",
              }}
            >
              {tab.l}
            </button>
          ))}
        </div>

        {err && (
          <div
            style={{
              margin: "12px 24px",
              fontSize: 11,
              color: "#FF6B6B",
              padding: "8px 12px",
              background: "#FF6B6B11",
              borderRadius: 6,
            }}
          >
            {err}
          </div>
        )}

        <div style={{ padding: "20px 24px", maxWidth: 1100, margin: "0 auto" }}>
          {activeTab === "overview" && (
            <TabOverview data={processed} match={match} />
          )}
          {activeTab === "laning" && (
            <TabLaning data={processed} match={match} />
          )}
          {activeTab === "categories" && <TabCategories data={processed} />}
          {activeTab === "correction" && <TabCorrection data={processed} />}
          {activeTab === "detail" && (
            <TabDetail data={processed} match={match} />
          )}
          {activeTab === "tbi" && <TabTBI data={processed} />}
          {activeTab === "rating" && (
            <TabRatingPreview data={processed} match={match} />
          )}
          {activeTab === "metrics" && (
            <TabMetrics data={processed} match={match} />
          )}
        </div>
      </div>
    );
  }

  return null;
}
