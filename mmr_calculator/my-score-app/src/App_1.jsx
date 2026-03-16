// ═══════════════════════════════════════════════════════════════
// src/App.jsx  ─  INDICATOR VIEWER v3.2
// 순수 지표 뷰어 (보정치 없음) — 보정 수치 별도 탭
// ═══════════════════════════════════════════════════════════════
import { useState, useEffect } from "react";
import { SUPABASE_URL, SUPABASE_KEY } from "./config.js";

// ═══ CONSTANTS ════════════════════════════════════════════════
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
const TIER_COLOR = {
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
    vs: 1.2,
    wk: 0.8,
    dpg: 1.2,
    dead: 0.1,
    ds: 0.22,
    cw: 1.0,
    dpm: null,
    life: null,
  },
  JUG: {
    kp: 0.7,
    dmg: 0.18,
    gpm: 370,
    cc: 15,
    absorb: 0.2,
    vs: 1.5,
    wk: 1.2,
    dpg: 1.0,
    dead: 0.07,
    ds: 0.15,
    cw: 1.0,
    dpm: null,
    life: null,
  },
  MID: {
    kp: 0.55,
    dmg: 0.28,
    gpm: 410,
    cc: 8,
    absorb: 0.15,
    vs: 1.0,
    wk: 0.8,
    dpg: 1.8,
    dead: 0.08,
    ds: 0.18,
    cw: 1.0,
    dpm: 500,
    life: 0.5,
  },
  ADC: {
    kp: 0.55,
    dmg: 0.28,
    gpm: 460,
    cc: 8,
    absorb: 0.15,
    vs: 1.0,
    wk: 0.8,
    dpg: 1.8,
    dead: 0.08,
    ds: 0.18,
    cw: 1.0,
    dpm: 600,
    life: 0.5,
  },
  SUP: {
    kp: 0.7,
    dmg: 0.1,
    gpm: 260,
    cc: 30,
    absorb: 0.2,
    vs: 3.5,
    wk: 1.5,
    dpg: 0.5,
    dead: 0.14,
    ds: 0.3,
    cw: 2.0,
    dpm: 200,
    life: 0.4,
  },
};
const DEAD_PHASE_W = {
  TOP: { early: 2.0, mid: 1.5, late: 1.0 },
  JUG: { early: 3.0, mid: 2.0, late: 1.0 },
  MID: { early: 2.5, mid: 1.5, late: 1.0 },
  ADC: { early: 2.5, mid: 1.5, late: 1.0 },
  SUP: { early: 1.5, mid: 1.2, late: 1.0 },
};
const POS_IDX = { TOP: 0, JUG: 1, MID: 2, ADC: 3, SUP: 4 };
const ROLE_ICON = { TOP: "⬆", JUG: "🌿", MID: "⚡", ADC: "🎯", SUP: "🛡" };
const CAT_C = {
  A: "#FF6B6B",
  B: "#FFD93D",
  "C/C'": "#6BCB77",
  D: "#4D96FF",
  E: "#C77DFF",
  F: "#FF9F43",
  G: "#FF6B9D",
  보정: "#A0CFFF",
};
const S = {
  bg: "#07090F",
  panel: "#0C1020",
  panel2: "#101828",
  border: "#182040",
  accent: "#00C8FF",
  text: "#C8D8F0",
  muted: "#4A6080",
  dim: "#1E3A5F",
  pos: "#1a3a8a",
  neg: "#7f1d1d",
  neu: "#1a2a1a",
  font: "'Courier New','Lucida Console',monospace",
};
const MAP_G = 14820,
  BASE_R = 5500,
  LANE_W = 2500,
  MID_W = 2000;

// ═══ SUPABASE ════════════════════════════════════════════════
const sbFetch = async (path) => {
  const r = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
    headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}` },
  });
  return r.json();
};

// ═══ HELPERS ══════════════════════════════════════════════════
const getMmr = (t) => {
  if (!t) return 800;
  return TIER_MMR[t.toUpperCase().split(" ")[0]] ?? 800;
};
const fmtN = (v, d = 1) => (v == null || isNaN(v) ? "-" : Number(v).toFixed(d));
const fmtSec = (s) => {
  if (s == null || isNaN(s)) return "-";
  const m = Math.floor(s / 60),
    sc = Math.round(s % 60);
  return `${m}:${String(sc).padStart(2, "0")}`;
};
const fmtMs = (ms) => fmtSec((ms ?? 0) / 1000); // ms → MM:SS
const loc = (n) => (n == null ? "-" : Math.round(n).toLocaleString());
const delta = (v, neg = false) => {
  if (v == null || v === 0) return { c: S.muted, s: "±0" };
  const pos = neg ? v < 0 : v > 0;
  return { c: pos ? "#6BCB77" : "#FF6B6B", s: (v > 0 ? "+" : "") + fmtN(v, 1) };
};
const pct = (v) => (v == null ? "-" : fmtN(v, 1) + "%");

function parseQT(str) {
  // 포맷: "MM:SS"
  if (!str) return null;
  const m = String(str).match(/^(\d+):(\d{2})$/);
  return m ? parseInt(m[1]) * 60 + parseInt(m[2]) : null;
}
function parseTL(raw) {
  if (!raw) return [];
  try {
    return typeof raw === "string" ? JSON.parse(raw) : raw;
  } catch {
    return [];
  }
}
// timeline 구조:
// 배열 of 프레임, 각 프레임 = { "1":{xp,gold,damage,minionsKilled,jungleMinionsKilled,level,pos}, ..., "10":{...}, timestamp:ms }
// 블루팀 참가자 ID 1~5 (TOP=1,JUG=2,MID=3,ADC=4,SUP=5), 레드팀 6~10
function getPIdx(side, pos) {
  const base = (side || "").toLowerCase() === "blue" ? 1 : 6;
  return base + (POS_IDX[(pos || "").toUpperCase()] ?? 0);
}
function getAt15(tl, idx) {
  const arr = parseTL(tl);
  let r = { xp: null, gold: null, damage: null, cs: null };
  const key = String(idx);
  for (const frame of arr) {
    const ts = frame.timestamp ?? 0;
    if (ts > 900000) break;
    const p = frame[key];
    if (!p) continue;
    r = {
      xp: p.xp ?? null,
      gold: p.gold ?? null,
      damage: p.damage ?? null,
      cs: (p.minionsKilled ?? 0) + (p.jungleMinionsKilled ?? 0),
    };
  }
  return r;
}
function getLv15(idx, tl) {
  const arr = parseTL(tl);
  let lv = 1;
  for (const e of arr) {
    const ts = e.timestamp ?? 0;
    if (ts > 900000) break;
    if (e.id === idx) lv = e.level ?? lv;
  }
  return lv;
}
// Map zone
const isBase = (x, y) =>
  x * x + y * y < BASE_R * BASE_R ||
  (MAP_G - x) ** 2 + (MAP_G - y) ** 2 < BASE_R * BASE_R;
const isTopH = (x, y) =>
  (x < LANE_W && y > BASE_R && y < MAP_G - BASE_R) ||
  (y > MAP_G - LANE_W && x > BASE_R && x < MAP_G - BASE_R);
const isBotH = (x, y) =>
  (x > MAP_G - LANE_W && y > BASE_R && y < MAP_G - BASE_R) ||
  (y < LANE_W && x > BASE_R && x < MAP_G - BASE_R);
const isMidH = (x, y) => Math.abs(x - y) < MID_W;
function isHome(role, x, y) {
  switch ((role || "").toUpperCase()) {
    case "TOP":
      return isTopH(x, y);
    case "ADC":
    case "BOT":
    case "SUP":
      return isBotH(x, y);
    case "MID":
      return isMidH(x, y);
    default:
      return false;
  }
}
// 라인 판정 텍스트
function zoneName(role, x, y) {
  if (x == null) return "좌표없음";
  if (isBase(x, y)) return "본진";
  if (isTopH(x, y)) return "탑 라인";
  if (isBotH(x, y)) return "봇 라인";
  if (isMidH(x, y)) return "미드 라인";
  // 정글 판정 (라인 외곽)
  if (x < 7000 && y > 7000) return "블루 정글";
  if (x > 7000 && y < 7000) return "레드 정글";
  return "정글/기타";
}
function countAwayKills(kl, pid, role, t0, t1) {
  let kills = 0,
    assists = 0;
  const events = [];
  for (const e of kl) {
    const ts = e.timestamp ?? e.ts ?? 0;
    if (ts < t0 || (t1 > 0 && ts > t1)) continue;
    const x = e.pos?.x ?? null,
      y = e.pos?.y ?? null;
    if (x != null && isBase(x, y)) continue;
    if (x != null && role !== "JUG" && isHome(role, x, y)) continue;
    const kid = e.kill ?? e.killerId ?? null;
    const victim = e.victim ?? e.victimId ?? null;
    const arr = Array.isArray(e.assist) ? e.assist : (e.assist_ids ?? []);
    const isKill = kid === pid,
      isAssist = arr.includes(pid);
    if (!isKill && !isAssist) continue;
    if (isKill) kills++;
    else assists++;
    events.push({
      ts,
      gameTime: fmtMs(ts),
      kill: kid,
      victim,
      assist: arr,
      x,
      y,
      zone: zoneName(role, x, y),
      type: isKill ? "kill" : "assist",
    });
  }
  return { kills, assists, total: kills + assists, events };
}
// Object spawns (ms) — 수동 계산 (fallback)
function getObjSpawns(durMs) {
  const sp = [];
  const add = (name, first, interval, last) => {
    let t = first;
    while (t <= (last ?? durMs)) {
      sp.push({ name, time: t });
      if (!interval) break;
      t += interval;
    }
  };
  add("Dragon", 300000, 300000, null);
  add("Baron", 1200000, 360000, null);
  add("Herald", 480000, null, 1185000);
  add("Scuttle", 195000, 300000, null);
  return sp;
}
// object_timeline 구조: [{subType:"DRAGON"/"HORDE"/"BARON"/"HERALD", killerId:N, teamId:100/200, timestamp:ms, dragonType?:"..."}]
const OBJ_LABEL = {
  DRAGON: "용",
  BARON: "바론",
  HERALD: "전령",
  HORDE: "공허충",
  SCUTTLE: "바위게",
};
function objConflict(kl, pid, durMs, objTL) {
  // object_timeline 기반 실제 처치 시각 활용 (있으면 우선)
  const sp =
    objTL && objTL.length > 0
      ? objTL.map((e) => ({
          name: OBJ_LABEL[e.subType] ?? e.subType ?? "오브젝트",
          time: e.timestamp ?? 0,
          killerId: e.killerId,
          teamId: e.teamId,
          subType: e.subType,
        }))
      : getObjSpawns(durMs); // fallback: 스폰 타이밍 추정

  const cKills = [],
    cDeaths = [];
  for (const e of kl) {
    const ts = e.timestamp ?? e.ts ?? 0;
    const kid = e.killerId ?? e.killer_id ?? e.kill;
    const victim = e.victimId ?? e.victim_id ?? e.victim;
    const arr = e.assistingParticipantIds ?? e.assist_ids ?? e.assist ?? [];
    // 가장 가까운 오브젝트 이벤트 탐색 (처치 기준 -90초~+30초)
    const near = sp.reduce((b, s) => {
      const d = Math.abs(ts - s.time);
      return !b || d < b.dist ? { ...s, dist: d } : b;
    }, null);
    if (!near) continue;
    if (ts < near.time - 90000 || ts > near.time + 30000) continue;
    const diff = Math.round((ts - near.time) / 1000);
    const lbl =
      diff < 0
        ? `${near.name} -${Math.abs(diff)}초 전`
        : `${near.name} +${diff}초 후`;
    if (kid === pid || (Array.isArray(arr) && arr.includes(pid)))
      cKills.push({
        ts,
        gameTime: fmtMs(ts),
        lbl,
        type: kid === pid ? "kill" : "assist",
        kill: kid,
        victim,
        assist: arr,
      });
    if (victim === pid)
      cDeaths.push({
        ts,
        gameTime: fmtMs(ts),
        lbl,
        diff,
        kill: kid,
        victim,
        assist: arr,
      });
  }
  return { cKills, cDeaths };
}
function phaseDeaths(kl, pid) {
  const r = { early: { c: 0 }, mid: { c: 0 }, late: { c: 0 } };
  for (const e of kl) {
    const v = e.victimId ?? e.victim_id ?? e.victim;
    if (v !== pid) continue;
    const m = (e.timestamp ?? e.ts ?? 0) / 60000;
    const ph = m < 14 ? "early" : m < 25 ? "mid" : "late";
    r[ph].c++;
  }
  return r;
}

// ═══ METRIC COMPUTE ═══════════════════════════════════════════
function computeMetrics(ps, opp, match, team, all, playerMap) {
  const role = (ps.position || "TOP").toUpperCase();
  const isJUG = role === "JUG";
  const durMin = Math.max(1, (match.game_duration || 1800) / 60);
  const durMs = (match.game_duration || 1800) * 1000;
  const kl = parseTL(match.kill_timeline);
  const tl = match.timeline;
  const ll = parseTL(match.level_timeline);
  const ttl = parseTL(match.turret_timeline);
  const objTL = parseTL(match.object_timeline);
  const myIdx = getPIdx(ps.team_side, ps.position);
  const opIdx = opp ? getPIdx(opp.team_side, opp.position) : null;
  const myPid = myIdx;
  const my15 = getAt15(tl, myIdx);
  const op15 =
    opIdx != null
      ? getAt15(tl, opIdx)
      : { xp: null, gold: null, damage: null, cs: null };
  // Team
  const tkills = Math.max(1, team.kills);
  const tdeaths = Math.max(1, team.deaths);
  const tdmg = Math.max(1, team.damage);
  const tabsorb = Math.max(1, team.absorption);
  // A
  const kp = (ps.kills + ps.assists) / tkills;
  const ds = ps.deaths / tdeaths;
  const dmgShare = (ps.damage_dealt || 0) / tdmg;
  const myAbs =
    (ps.total_damage_taken || 0) + (ps.damage_self_mitigated || 0) * 0.5;
  const absShare = myAbs / tabsorb;
  let bKills = 0,
    bAsst = 0,
    bTotal = 0,
    sdTotal = 0;
  const bountyEvents = [];
  for (const e of kl) {
    const b = e.bounty ?? 0;
    const sb = e.shutdown_bounty ?? 0;
    if (b < 2 && sb === 0) continue;
    const kid = e.kill ?? e.killerId ?? null;
    const arr = Array.isArray(e.assist) ? e.assist : [];
    const isK = kid === myPid,
      isA = arr.includes(myPid);
    if (!isK && !isA) continue;
    if (isK) {
      bKills++;
      bTotal += b;
    } else {
      bAsst++;
      bTotal += b * 0.5;
    }
    sdTotal += sb;
    bountyEvents.push({
      ts: e.timestamp ?? 0,
      gameTime: fmtMs(e.timestamp ?? 0),
      type: isK ? "kill" : "assist",
      bounty: b,
      shutdownBounty: sb,
      kill: kid,
      victim: e.victim ?? e.victimId ?? null,
      assist: arr,
    });
  }
  const { cKills, cDeaths } = objConflict(kl, myPid, durMs, objTL);
  const pdths = phaseDeaths(kl, myPid);
  // B
  const gpm = (ps.gold_earned || 0) / durMin;
  const dpg = ps.gold_earned > 0 ? (ps.damage_dealt || 0) / ps.gold_earned : 0;
  // C/C' @15
  const myLv = getLv15(myPid, ll);
  const opLv = opIdx != null ? getLv15(opIdx, ll) : null;
  const myQT = parseQT(ps.quest_time);
  const opQT = opp ? parseQT(opp.quest_time) : null;
  const d15 = (a, b) => (a != null && b != null ? a - b : null);
  // C'5 turret involvement @15
  let ti15 = null;
  if (isJUG && ttl.length > 0) {
    // turret_timeline 구조: {kill:participantId, assist:[], laneType, buildingType, towerType, timestamp}
    // buildingType: "TURRET_PLATE" 또는 "TOWER_BUILDING" (실제 포탑 파괴)
    const t15 = ttl.filter((e) => (e.timestamp ?? 0) <= 900000);
    if (t15.length > 0) {
      const inv = t15.filter((e) => {
        const kid = e.kill ?? null;
        const arr = Array.isArray(e.assist) ? e.assist : [];
        return kid === myPid || arr.includes(myPid);
      }).length;
      ti15 = inv / t15.length;
    }
  }
  // Scuttle
  const mySc = ps.scuttle_crab_kills || 0;
  const opSc = opp ? opp.scuttle_crab_kills || 0 : null;
  const scVsJug =
    opSc != null
      ? {
          my: mySc,
          op: opSc,
          rate: mySc + opSc > 0 ? mySc / (mySc + opSc) : null,
        }
      : null;
  // E4
  const allSc = all.reduce((s, p) => s + (p.scuttle_crab_kills || 0), 0);
  const mySide = (ps.team_side || "").toLowerCase();
  const tmSc = all
    .filter((p) => (p.team_side || "").toLowerCase() === mySide)
    .reduce((s, p) => s + (p.scuttle_crab_kills || 0), 0);
  // D1
  const d1 = countAwayKills(kl, myPid, role, 0, 900000);
  // G
  const totDead = ps.total_time_spent_dead || 0;
  const longestLive = ps.longest_time_spent_living || 0;
  const gameDur = match.game_duration || 1800;
  return {
    role,
    durMin,
    durMs,
    isJUG,
    A: {
      kp: kp * 100,
      ds: ds * 100,
      dmgShare: dmgShare * 100,
      dmgDealt: ps.damage_dealt || 0,
      absShare: absShare * 100,
      myAbs,
      bKills,
      bAsst,
      bTotal: Math.round(bTotal),
      sdTotal: Math.round(sdTotal),
      bountyEvents,
      soloKills: ps.solo_kills || 0,
      kills: ps.kills,
      deaths: ps.deaths,
      assists: ps.assists,
      cKills,
      cDeaths,
    },
    B: {
      gpm: (ps.gold_earned || 0) / durMin,
      dpg,
      goldEarned: ps.gold_earned || 0,
    },
    C: {
      xp15: my15.xp,
      opXp15: op15.xp,
      dXp: d15(my15.xp, op15.xp),
      g15: my15.gold,
      opG15: op15.gold,
      dG: d15(my15.gold, op15.gold),
      d15: my15.damage,
      opD15: op15.damage,
      dD: d15(my15.damage, op15.damage),
      cs15: my15.cs,
      opCs15: op15.cs,
      dCs: d15(my15.cs, op15.cs),
      lv15: myLv,
      opLv15: opLv,
      dLv: opLv != null ? myLv - opLv : null,
      ftKill: ps.first_tower_kill === true,
      ftAssist: ps.first_tower_assist === true,
      qtSec: myQT,
      opQtSec: opQT,
      dQt: myQT != null && opQT != null ? myQT - opQT : null,
    },
    Cp: {
      xp15: my15.xp,
      opXp15: op15.xp,
      dXp: d15(my15.xp, op15.xp),
      g15: my15.gold,
      opG15: op15.gold,
      dG: d15(my15.gold, op15.gold),
      d15: my15.damage,
      opD15: op15.damage,
      dD: d15(my15.damage, op15.damage),
      cs15: my15.cs,
      opCs15: op15.cs,
      dCs: d15(my15.cs, op15.cs),
      ti15,
      scVsJug,
      mySc,
      opSc,
      enemyCS:
        (ps.enemy_jungle_minions_kills || 0) +
        (ps.enemy_jungle_monster_kills || 0),
      totalCS: ps.cs || 0,
      qtSec: myQT,
      opQtSec: opQT,
      dQt: myQT != null && opQT != null ? myQT - opQT : null,
    },
    D: { d1, noTl: kl.length === 0 },
    E: {
      vsTotal: ps.vision_score || 0,
      cwTotal: ps.vision_wards_bought || 0,
      wkTotal: ps.wards_killed || 0,
      e4: {
        total: allSc,
        myTeam: tmSc,
        me: mySc,
        teamRate: allSc > 0 ? (tmSc / allSc) * 100 : null,
        myRate: allSc > 0 ? (mySc / allSc) * 100 : null,
      },
    },
    F: {
      ccTotal: ps.total_time_cc_dealt || 0,
      turrets: ps.turret_takedowns || 0,
      inhibitors: ps.inhibitor_takedowns || 0,
    },
    G: {
      totDead,
      deadRatio: (totDead / gameDur) * 100,
      phaseDeaths: pdths,
      longestLive,
      liveRatio: (longestLive / gameDur) * 100,
      cDeaths,
    },
  };
}

function computeCorrections(ps, opp, match, team, all, playerInfo, oppInfo) {
  const role = (ps.position || "TOP").toUpperCase();
  const t = ROLE_TARGETS[role] ?? ROLE_TARGETS.TOP;
  const dpw = DEAD_PHASE_W[role] ?? DEAD_PHASE_W.TOP;
  const durMin = Math.max(1, (match.game_duration || 1800) / 60);
  const gameDur = match.game_duration || 1800;
  const myMmr = getMmr(playerInfo?.current_tier);
  const oppMmr = getMmr(oppInfo?.current_tier);
  // 핸디캡: 매치 전체 10인 기준
  const allMmr = all.map((p) => getMmr(p._pi?.current_tier));
  const matchAvgMmr =
    allMmr.reduce((a, b) => a + b, 0) / Math.max(1, allMmr.length);
  const sigma = Math.sqrt(
    allMmr.reduce((a, m) => a + (m - matchAvgMmr) ** 2, 0) /
      Math.max(1, allMmr.length),
  );
  const oppBonus = Math.max(0.8, 1 + ((oppMmr - myMmr) / 2000) * 0.5);
  // 핸디캡: 매치 평균 대비 내 MMR 차이
  const mmrDiff = matchAvgMmr - myMmr; // 양수=내가 평균 이하
  const handicap = Math.min(60, Math.max(0, (mmrDiff / 100) * 15));
  const kl = parseTL(match.kill_timeline);
  const pid = getPIdx(ps.team_side, ps.position);
  const pd = phaseDeaths(kl, pid);
  // 페이즈별 사망 초(秒) 계산
  const totDeath = ps.deaths || 0;
  const totDead = ps.total_time_spent_dead || 0;
  const eDeadSec =
    totDeath > 0 ? Math.round(totDead * (pd.early.c / totDeath)) : 0;
  const mDeadSec =
    totDeath > 0 ? Math.round(totDead * (pd.mid.c / totDeath)) : 0;
  const lDeadSec =
    totDeath > 0 ? Math.round(totDead * (pd.late.c / totDeath)) : 0;
  const wDead = eDeadSec * dpw.early + mDeadSec * dpw.mid + lDeadSec * dpw.late;
  const wDeadR = wDead / gameDur;
  const deadPen = wDeadR > t.dead ? Math.max(-25, -(wDeadR - t.dead) * 120) : 0;
  // survivalBonus — 원시 수치
  const lifeR = (ps.longest_time_spent_living || 0) / gameDur;
  const dpm = (ps.damage_dealt || 0) / durMin;
  const survOn = ["MID", "ADC", "SUP"].includes(role) && t.dpm != null;
  const survMet = survOn && lifeR >= (t.life ?? 0) && dpm >= (t.dpm ?? 0);
  return {
    myMmr,
    oppMmr,
    matchAvgMmr: Math.round(matchAvgMmr),
    mmrVsMatch: Math.round(myMmr - matchAvgMmr), // 양수=평균 초과
    sigma: Math.round(sigma),
    oppBonus,
    handicap: Math.round(handicap),
    mmrDiff: Math.round(mmrDiff),
    // DEAD_PENALTY 원시값
    deadPen: Math.round(deadPen),
    wDeadR: wDeadR * 100,
    deadThresh: t.dead * 100,
    dpw,
    phaseDeaths: {
      early: { count: pd.early.c, sec: eDeadSec },
      mid: { count: pd.mid.c, sec: mDeadSec },
      late: { count: pd.late.c, sec: lDeadSec },
    },
    totDead,
    totDeath,
    // survivalBonus 원시값
    survOn,
    survMet,
    lifeR: lifeR * 100,
    lifeRSec: ps.longest_time_spent_living || 0,
    tLife: t.life != null ? t.life * 100 : null,
    dpm: Math.round(dpm),
    tDpm: t.dpm,
    gameDurSec: gameDur,
    role,
    t,
  };
}

// ═══ UI HELPERS ══════════════════════════════════════════════
const Cell = ({ v, style = {} }) => (
  <td
    style={{
      padding: "4px 8px",
      fontFamily: S.font,
      fontSize: 11,
      color: S.text,
      borderBottom: `1px solid ${S.border}`,
      ...style,
    }}
  >
    {v}
  </td>
);
const Head = ({ children, style = {} }) => (
  <th
    style={{
      padding: "5px 8px",
      background: "#0a1428",
      color: S.muted,
      fontSize: 10,
      fontWeight: 500,
      textAlign: "left",
      borderBottom: `1px solid ${S.border}`,
      ...style,
    }}
  >
    {children}
  </th>
);
const DCell = ({ v, neg = false }) => {
  const d = delta(v, neg);
  return (
    <td
      style={{
        padding: "4px 8px",
        fontFamily: S.font,
        fontSize: 11,
        color: d.c,
        borderBottom: `1px solid ${S.border}`,
      }}
    >
      {d.s}
    </td>
  );
};
const VCell = ({ v }) => <Cell v={v == null ? "-" : v} />;

function MetricRow({
  id,
  name,
  my,
  op,
  d,
  unit = "",
  negGood = false,
  note = "",
}) {
  const dv = d != null ? delta(d, negGood) : null;
  return (
    <tr>
      <td
        style={{
          padding: "4px 8px",
          fontFamily: S.font,
          fontSize: 10,
          color: "#888",
          borderBottom: `1px solid ${S.border}`,
          whiteSpace: "nowrap",
        }}
      >
        {id}
      </td>
      <td
        style={{
          padding: "4px 8px",
          fontSize: 11,
          color: S.text,
          borderBottom: `1px solid ${S.border}`,
        }}
      >
        {name}
        {note && (
          <span style={{ fontSize: 9, color: S.muted, marginLeft: 4 }}>
            {note}
          </span>
        )}
      </td>
      <td
        style={{
          padding: "4px 8px",
          fontFamily: S.font,
          fontSize: 11,
          color: S.text,
          fontWeight: 500,
          borderBottom: `1px solid ${S.border}`,
        }}
      >
        {my == null ? "-" : `${my}${unit}`}
      </td>
      <td
        style={{
          padding: "4px 8px",
          fontFamily: S.font,
          fontSize: 11,
          color: S.muted,
          borderBottom: `1px solid ${S.border}`,
        }}
      >
        {op == null ? "-" : `${op}${unit}`}
      </td>
      {dv ? (
        <td
          style={{
            padding: "4px 8px",
            fontFamily: S.font,
            fontSize: 11,
            color: dv.c,
            borderBottom: `1px solid ${S.border}`,
          }}
        >
          {dv.s}
          {unit}
        </td>
      ) : (
        <td
          style={{
            padding: "4px 8px",
            color: S.muted,
            fontSize: 11,
            borderBottom: `1px solid ${S.border}`,
          }}
        >
          -
        </td>
      )}
    </tr>
  );
}

function MetricTable({ children }) {
  return (
    <table style={{ width: "100%", borderCollapse: "collapse" }}>
      <thead>
        <tr>
          <Head style={{ width: 52 }}>ID</Head>
          <Head style={{ minWidth: 140 }}>지표</Head>
          <Head style={{ width: 100 }}>내 수치</Head>
          <Head style={{ width: 100 }}>상대 수치</Head>
          <Head style={{ width: 80 }}>Δ</Head>
        </tr>
      </thead>
      <tbody>{children}</tbody>
    </table>
  );
}

function SectionTitle({ id, name, color }) {
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: 8,
        padding: "8px 12px",
        background: "#0a1428",
        borderBottom: `1px solid ${S.border}`,
      }}
    >
      <span
        style={{
          background: color + "22",
          color,
          border: `1px solid ${color}44`,
          borderRadius: 3,
          padding: "1px 7px",
          fontFamily: S.font,
          fontSize: 11,
          fontWeight: 500,
        }}
      >
        {id}
      </span>
      <span style={{ fontSize: 12, fontWeight: 500, color: S.text }}>
        {name}
      </span>
    </div>
  );
}

// ═══ CATEGORY PANELS ═════════════════════════════════════════
function PkEventRow({ ev, type }) {
  const bg = type === "death" ? "#1a0808" : "#081a08";
  const bc = type === "death" ? "#4a1010" : "#104a10";
  const tc = type === "death" ? "#FF9090" : "#90FF90";
  return (
    <div
      style={{
        background: bg,
        border: `1px solid ${bc}`,
        borderRadius: 4,
        padding: "5px 8px",
        marginBottom: 4,
        fontSize: 10,
      }}
    >
      <div
        style={{
          display: "flex",
          gap: 12,
          alignItems: "center",
          flexWrap: "wrap",
        }}
      >
        <span style={{ color: tc, fontWeight: 500, minWidth: 80 }}>
          {ev.gameTime}
        </span>
        <span style={{ color: "#AAA" }}>{ev.lbl}</span>
      </div>
      <div
        style={{
          display: "flex",
          gap: 10,
          marginTop: 3,
          color: S.muted,
          flexWrap: "wrap",
        }}
      >
        <span>
          킬러 <b style={{ color: "#FFD93D" }}>#{ev.kill}</b>
        </span>
        <span>
          피해자 <b style={{ color: "#FF6B6B" }}>#{ev.victim}</b>
        </span>
        {ev.assist && ev.assist.length > 0 && (
          <span>
            어시 <b style={{ color: "#4D96FF" }}>[{ev.assist.join(",")}]</b>
          </span>
        )}
      </div>
    </div>
  );
}
function CatA({ m }) {
  const A = m.A;
  return (
    <div>
      <SectionTitle id="A" name="전투 기여" color={CAT_C.A} />
      <MetricTable>
        <MetricRow
          id="A1"
          name="킬 관여율 (KP)"
          my={pct(A.kp)}
          op={null}
          d={null}
          note={`${A.kills}K ${A.deaths}D ${A.assists}A`}
        />
        <MetricRow
          id="A2"
          name="사망 점유율 (DS)"
          my={pct(A.ds)}
          op={null}
          d={null}
          negGood={true}
        />
        <MetricRow
          id="A3"
          name="딜 점유율"
          my={pct(A.dmgShare)}
          op={null}
          d={null}
          note={loc(A.dmgDealt)}
        />
        <MetricRow id="A5" name="솔로킬" my={A.soloKills} op={null} d={null} />
        <MetricRow
          id="A6"
          name="피해 흡수율"
          my={pct(A.absShare)}
          op={null}
          d={null}
          note={loc(A.myAbs)}
        />
      </MetricTable>
      {/* A4 Bounty 상세 */}
      <div
        style={{
          padding: "8px 12px",
          background: S.panel2,
          borderTop: `1px solid ${S.border}`,
        }}
      >
        <div
          style={{
            fontSize: 10,
            fontWeight: 500,
            color: CAT_C.A,
            marginBottom: 6,
          }}
        >
          A4 — 현상금 킬 &nbsp;
          <span style={{ color: "#FFD93D" }}>
            {A.bKills}킬 {A.bAsst}어시 / 현상금 합계 {A.bTotal} / 연킬차단 합계{" "}
            {A.sdTotal}
          </span>
        </div>
        {A.bountyEvents.length === 0 && (
          <div style={{ fontSize: 10, color: S.muted }}>현상금 이벤트 없음</div>
        )}
        {A.bountyEvents.map((e, i) => (
          <div
            key={i}
            style={{
              background: "#0e1a0e",
              border: "1px solid #1a4a1a",
              borderRadius: 4,
              padding: "5px 8px",
              marginBottom: 4,
              fontSize: 10,
            }}
          >
            <div
              style={{
                display: "flex",
                gap: 10,
                alignItems: "center",
                flexWrap: "wrap",
              }}
            >
              <span style={{ color: "#FFD93D", fontWeight: 500, minWidth: 60 }}>
                {e.gameTime}
              </span>
              <span
                style={{ color: e.type === "kill" ? "#6BCB77" : "#4D96FF" }}
              >
                {e.type === "kill" ? "킬" : "어시"}
              </span>
              <span style={{ color: S.muted }}>
                킬러 <b style={{ color: "#FFD93D" }}>#{e.kill}</b> 피해자{" "}
                <b style={{ color: "#FF6B6B" }}>#{e.victim}</b>
              </span>
              {e.assist.length > 0 && (
                <span style={{ color: S.muted }}>
                  어시{" "}
                  <b style={{ color: "#4D96FF" }}>[{e.assist.join(",")}]</b>
                </span>
              )}
            </div>
            <div
              style={{ display: "flex", gap: 12, marginTop: 3, color: S.muted }}
            >
              <span>
                현상금 <b style={{ color: "#FFD93D" }}>{e.bounty}</b>
              </span>
              <span>
                연킬차단{" "}
                <b
                  style={{ color: e.shutdownBounty > 0 ? "#FF9F43" : S.muted }}
                >
                  {e.shutdownBounty}
                </b>
              </span>
            </div>
          </div>
        ))}
      </div>
      {/* A_PK */}
      <div
        style={{
          padding: "8px 12px",
          background: S.panel2,
          borderTop: `1px solid ${S.border}`,
        }}
      >
        <div
          style={{
            fontSize: 10,
            fontWeight: 500,
            color: CAT_C.A,
            marginBottom: 6,
          }}
        >
          A_PK — 오브젝트 분쟁 교전 &nbsp;
          <span style={{ color: "#6BCB77" }}>{A.cKills.length}킬/어시</span>
          &nbsp;
          <span style={{ color: "#FF6B6B" }}>{A.cDeaths.length}데스</span>
        </div>
        {A.cDeaths.map((d, i) => (
          <PkEventRow key={"d" + i} ev={d} type="death" />
        ))}
        {A.cKills.map((k, i) => (
          <PkEventRow key={"k" + i} ev={k} type="kill" />
        ))}
        {A.cKills.length === 0 && A.cDeaths.length === 0 && (
          <div style={{ fontSize: 10, color: S.muted }}>
            오브젝트 분쟁 교전 없음
          </div>
        )}
      </div>
    </div>
  );
}

function CatB({ m }) {
  const B = m.B;
  return (
    <div>
      <SectionTitle id="B" name="경제 효율" color={CAT_C.B} />
      <MetricTable>
        <MetricRow
          id="B1"
          name="분당 골드 (GPM)"
          my={fmtN(B.gpm, 0)}
          op={null}
          d={null}
          unit="G"
          note={`총 ${loc(B.goldEarned)}G`}
        />
        <MetricRow
          id="B2"
          name="골드당 딜 (DPG)"
          my={fmtN(B.dpg, 3)}
          op={null}
          d={null}
        />
      </MetricTable>
    </div>
  );
}

function CatC({ m }) {
  const { C, Cp, isJUG, role } = m;
  const isSUP = role === "SUP";
  if (isJUG) {
    const p = Cp;
    return (
      <div>
        <SectionTitle id="C'" name="정글 라인전" color={CAT_C["C/C'"]} />
        <MetricTable>
          <MetricRow
            id="C'1"
            name="XP 리드 @15"
            my={loc(p.xp15)}
            op={loc(p.opXp15)}
            d={p.dXp}
          />
          <MetricRow
            id="C'2"
            name="골드 리드 @15"
            my={loc(p.g15)}
            op={loc(p.opG15)}
            d={p.dG}
            unit="G"
          />
          <MetricRow
            id="C'3"
            name="딜 리드 @15"
            my={loc(p.d15)}
            op={loc(p.opD15)}
            d={p.dD}
          />
          <MetricRow
            id="C'4"
            name="캠프 리드 @15"
            my={p.cs15}
            op={p.opCs15}
            d={p.dCs}
            note="CS=캠프수"
          />
          <MetricRow
            id="C'5"
            name="포탑 개입률 @15"
            my={p.ti15 != null ? pct(p.ti15 * 100) : "-"}
            op={null}
            d={null}
            note="15분내 포탑킬 참여율"
          />
          <MetricRow
            id="C'6"
            name="바위게 vs 상대JUG"
            my={p.scVsJug ? `${p.scVsJug.my}마리` : p.mySc + "마리"}
            op={p.scVsJug ? `${p.scVsJug.op}마리` : "-"}
            d={
              p.scVsJug
                ? p.scVsJug.rate != null
                  ? p.scVsJug.my - p.scVsJug.op
                  : null
                : null
            }
            note={
              p.scVsJug?.rate != null ? pct(p.scVsJug.rate * 100) + " 점유" : ""
            }
          />
          <MetricRow
            id="C'7"
            name="카정 비율"
            my={pct(p.totalCS > 0 ? (p.enemyCS / p.totalCS) * 100 : null)}
            op={null}
            d={null}
            note={`카정 ${p.enemyCS} / 전체 ${p.totalCS}`}
          />
          <MetricRow
            id="C'8"
            name="퀘스트 완료"
            my={fmtSec(p.qtSec)}
            op={fmtSec(p.opQtSec)}
            d={p.dQt != null ? -p.dQt : null}
            negGood={true}
            note="빠를수록 좋음"
          />
        </MetricTable>
      </div>
    );
  }
  return (
    <div>
      <SectionTitle id="C" name="라인전 성과" color={CAT_C["C/C'"]} />
      <MetricTable>
        <MetricRow
          id="C1"
          name="XP 리드 @15"
          my={loc(C.xp15)}
          op={loc(C.opXp15)}
          d={C.dXp}
        />
        <MetricRow
          id="C2"
          name="골드 리드 @15"
          my={loc(C.g15)}
          op={loc(C.opG15)}
          d={C.dG}
          unit="G"
        />
        <MetricRow
          id="C3"
          name="딜 리드 @15"
          my={loc(C.d15)}
          op={loc(C.opD15)}
          d={C.dD}
          note={isSUP ? "SUP 비활성" : ""}
        />
        <MetricRow
          id="C4"
          name="CS 리드 @15"
          my={C.cs15}
          op={C.opCs15}
          d={C.dCs}
          note={isSUP ? "SUP 비활성" : ""}
        />
        <MetricRow
          id="C5"
          name="첫 포탑 (홈라인)"
          my={C.ftKill ? "킬" : C.ftAssist ? "어시스트" : "없음"}
          op={null}
          d={null}
        />
        <MetricRow
          id="C6"
          name="퀘스트 완료"
          my={fmtSec(C.qtSec)}
          op={fmtSec(C.opQtSec)}
          d={C.dQt != null ? -C.dQt : null}
          negGood={true}
          note="빠를수록 좋음"
        />
      </MetricTable>
    </div>
  );
}

function CatD({ m }) {
  const { D, role } = m;
  const d = D.d1;
  return (
    <div>
      <SectionTitle id="D" name="맵 개입 (0~15분)" color={CAT_C.D} />
      {D.noTl && (
        <div
          style={{
            padding: "6px 12px",
            fontSize: 10,
            color: "#FFD93D",
            background: "#1a1400",
            borderBottom: `1px solid ${S.border}`,
          }}
        >
          ⚠ kill_timeline 미확보 — 데이터 없음
        </div>
      )}
      <div
        style={{
          padding: "6px 12px",
          background: "#0a0e18",
          borderBottom: `1px solid ${S.border}`,
          fontSize: 11,
          color: S.text,
        }}
      >
        <span style={{ color: CAT_C.D, fontWeight: 500 }}>총 {d.total}회</span>
        &nbsp;— {d.kills}킬 {d.assists}어시&nbsp;
        <span style={{ fontSize: 10, color: S.muted }}>
          ({role === "JUG" ? "전맵 유효" : "홈존 좌표 제외"})
        </span>
      </div>
      {d.events.length > 0 && (
        <div style={{ padding: "8px 12px" }}>
          <table
            style={{ width: "100%", borderCollapse: "collapse", fontSize: 10 }}
          >
            <thead>
              <tr>
                {[
                  "시간",
                  "구분",
                  "킬러",
                  "피해자",
                  "어시스트",
                  "위치",
                  "라인 판정",
                ].map((h) => (
                  <th
                    key={h}
                    style={{
                      padding: "3px 7px",
                      background: "#0a1428",
                      color: S.muted,
                      fontWeight: 500,
                      borderBottom: `1px solid ${S.border}`,
                      textAlign: "left",
                    }}
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {d.events.map((e, i) => (
                <tr
                  key={i}
                  style={{ background: i % 2 ? "#0c1020" : "#090d18" }}
                >
                  <td
                    style={{
                      padding: "4px 7px",
                      fontFamily: S.font,
                      color: "#FFD93D",
                      borderBottom: `1px solid ${S.border}`,
                    }}
                  >
                    {e.gameTime}
                  </td>
                  <td
                    style={{
                      padding: "4px 7px",
                      color: e.type === "kill" ? "#6BCB77" : "#4D96FF",
                      borderBottom: `1px solid ${S.border}`,
                    }}
                  >
                    {e.type === "kill" ? "킬" : "어시"}
                  </td>
                  <td
                    style={{
                      padding: "4px 7px",
                      color: "#FFD93D",
                      borderBottom: `1px solid ${S.border}`,
                    }}
                  >
                    #{e.kill}
                  </td>
                  <td
                    style={{
                      padding: "4px 7px",
                      color: "#FF6B6B",
                      borderBottom: `1px solid ${S.border}`,
                    }}
                  >
                    #{e.victim}
                  </td>
                  <td
                    style={{
                      padding: "4px 7px",
                      color: "#4D96FF",
                      borderBottom: `1px solid ${S.border}`,
                    }}
                  >
                    {e.assist.length > 0
                      ? e.assist.map((a) => "#" + a).join(" ")
                      : "-"}
                  </td>
                  <td
                    style={{
                      padding: "4px 7px",
                      color: S.muted,
                      fontFamily: S.font,
                      fontSize: 9,
                      borderBottom: `1px solid ${S.border}`,
                    }}
                  >
                    {e.x != null ? `(${e.x},${e.y})` : "-"}
                  </td>
                  <td
                    style={{
                      padding: "4px 7px",
                      color: S.text,
                      borderBottom: `1px solid ${S.border}`,
                    }}
                  >
                    {e.zone}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {d.events.length === 0 && !D.noTl && (
        <div
          style={{
            padding: "12px",
            fontSize: 10,
            color: S.muted,
            textAlign: "center",
          }}
        >
          0~15분 홈존 외 킬/어시 없음
        </div>
      )}
    </div>
  );
}

function CatE({ m }) {
  const E = m.E;
  const e4 = E.e4;
  return (
    <div>
      <SectionTitle id="E" name="비전" color={CAT_C.E} />
      <MetricTable>
        <MetricRow id="E1" name="시야 점수" my={E.vsTotal} op={null} d={null} />
        <MetricRow
          id="E2"
          name="제어와드 구매"
          my={E.cwTotal}
          op={null}
          d={null}
        />
        <MetricRow id="E3" name="와드 파괴" my={E.wkTotal} op={null} d={null} />
      </MetricTable>
      <div
        style={{
          padding: "8px 12px",
          background: S.panel2,
          borderTop: `1px solid ${S.border}`,
        }}
      >
        <div
          style={{
            fontSize: 10,
            fontWeight: 500,
            color: CAT_C.E,
            marginBottom: 6,
          }}
        >
          E4 — 바위게 점유율 (전 역할 공통)
        </div>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "1fr 1fr 1fr",
            gap: 8,
          }}
        >
          {[
            ["전체 처치 합계", `${e4.total}마리`],
            [
              "우리 팀 점유",
              e4.teamRate != null
                ? `${e4.myTeam}마리 (${pct(e4.teamRate)})`
                : `${e4.myTeam}마리`,
            ],
            [
              "본인 지분",
              e4.myRate != null
                ? `${e4.me}마리 (${pct(e4.myRate)})`
                : `${e4.me}마리`,
            ],
          ].map(([l, v]) => (
            <div
              key={l}
              style={{
                background: "#0a0e18",
                border: `1px solid ${S.border}`,
                borderRadius: 4,
                padding: "6px 10px",
              }}
            >
              <div style={{ fontSize: 9, color: S.muted, marginBottom: 2 }}>
                {l}
              </div>
              <div
                style={{
                  fontSize: 12,
                  fontFamily: S.font,
                  color: CAT_C.E,
                  fontWeight: 500,
                }}
              >
                {v}
              </div>
            </div>
          ))}
        </div>
        {e4.total === 0 && (
          <div style={{ fontSize: 10, color: S.muted, marginTop: 4 }}>
            이 게임에서 양 팀 바위게 처치 없음
          </div>
        )}
      </div>
    </div>
  );
}

function CatF({ m }) {
  const F = m.F;
  return (
    <div>
      <SectionTitle id="F" name="팀 지원" color={CAT_C.F} />
      <MetricTable>
        <MetricRow
          id="F1"
          name="CC 기여 총 시간"
          my={`${F.ccTotal}초`}
          op={null}
          d={null}
        />
        <MetricRow
          id="F2"
          name="구조물 기여"
          my={`포탑 ${F.turrets} / 억제기 ${F.inhibitors}`}
          op={null}
          d={null}
        />
      </MetricTable>
    </div>
  );
}

function CatG({ m }) {
  const G = m.G;
  const pd = G.phaseDeaths;
  return (
    <div>
      <SectionTitle id="G" name="사망 분석" color={CAT_C.G} />
      <MetricTable>
        <MetricRow
          id="G1"
          name="총 사망 시간"
          my={fmtSec(G.totDead)}
          op={null}
          d={null}
          note={`게임 대비 ${pct(G.deadRatio)}`}
        />
        <MetricRow
          id="G2"
          name="페이즈별 사망"
          my={`E:${pd.early.c} M:${pd.mid.c} L:${pd.late.c}`}
          op={null}
          d={null}
          note="Early/Mid/Late"
        />
        <MetricRow
          id="G3"
          name="오브젝트 분쟁 데스"
          my={`${G.cDeaths.length}회`}
          op={null}
          d={null}
        />
        <MetricRow
          id="G4"
          name="최장 연속 생존"
          my={fmtSec(G.longestLive)}
          op={null}
          d={null}
          note={`게임 대비 ${pct(G.liveRatio)}`}
        />
      </MetricTable>
      {G.cDeaths.length > 0 && (
        <div
          style={{
            padding: "8px 12px",
            background: S.panel2,
            borderTop: `1px solid ${S.border}`,
          }}
        >
          <div
            style={{
              fontSize: 10,
              fontWeight: 500,
              color: CAT_C.G,
              marginBottom: 4,
            }}
          >
            오브젝트 분쟁 데스 상세
          </div>
          {G.cDeaths.map((d, i) => (
            <div
              key={i}
              style={{ fontSize: 10, color: "#FF9090", marginBottom: 2 }}
            >
              • {d.lbl} ({fmtMs(d.ts)})
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function StatCard({ label, val, sub, color }) {
  return (
    <div
      style={{
        background: "#0a0e18",
        border: `1px solid ${S.border}`,
        borderRadius: 4,
        padding: "8px 10px",
      }}
    >
      <div style={{ fontSize: 9, color: S.muted, marginBottom: 3 }}>
        {label}
      </div>
      <div
        style={{
          fontSize: 14,
          fontFamily: S.font,
          color: color || CAT_C["보정"],
          fontWeight: 500,
        }}
      >
        {val}
      </div>
      {sub && (
        <div style={{ fontSize: 9, color: S.muted, marginTop: 2 }}>{sub}</div>
      )}
    </div>
  );
}
function CorrectionPanel({ corr, name, role }) {
  const c = corr;
  const mmrColor =
    c.mmrVsMatch > 0 ? "#6BCB77" : c.mmrVsMatch < 0 ? "#FF6B6B" : S.muted;
  const phases = [
    {
      label: "Early (0~14분)",
      count: c.phaseDeaths.early.count,
      sec: c.phaseDeaths.early.sec,
      w: c.dpw.early,
      color: "#FF9F43",
    },
    {
      label: "Mid (14~25분)",
      count: c.phaseDeaths.mid.count,
      sec: c.phaseDeaths.mid.sec,
      w: c.dpw.mid,
      color: "#FFD93D",
    },
    {
      label: "Late (25분~)",
      count: c.phaseDeaths.late.count,
      sec: c.phaseDeaths.late.sec,
      w: c.dpw.late,
      color: "#C8D8F0",
    },
  ];
  return (
    <div>
      <SectionTitle
        id="보정"
        name={`보정 수치 — ${name} (${role})`}
        color={CAT_C["보정"]}
      />

      {/* MMR 섹션 */}
      <div
        style={{ padding: "8px 12px", borderBottom: `1px solid ${S.border}` }}
      >
        <div
          style={{
            fontSize: 10,
            fontWeight: 500,
            color: CAT_C["보정"],
            marginBottom: 8,
          }}
        >
          MMR 비교
        </div>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(4,1fr)",
            gap: 8,
          }}
        >
          <StatCard
            label="내 MMR"
            val={c.myMmr}
            sub={
              c.mmrVsMatch > 0
                ? `매치 평균 +${c.mmrVsMatch}`
                : c.mmrVsMatch < 0
                  ? `매치 평균 ${c.mmrVsMatch}`
                  : "매치 평균과 동일"
            }
            color={mmrColor}
          />
          <StatCard
            label="상대 MMR"
            val={c.oppMmr}
            sub={
              c.myMmr > c.oppMmr
                ? `내 MMR +${c.myMmr - c.oppMmr}`
                : c.myMmr < c.oppMmr
                  ? `상대 MMR +${c.oppMmr - c.myMmr}`
                  : "동일"
            }
            color={
              c.oppMmr > c.myMmr
                ? "#FF6B6B"
                : c.oppMmr < c.myMmr
                  ? "#6BCB77"
                  : S.muted
            }
          />
          <StatCard
            label="매치 평균 MMR (10인)"
            val={c.matchAvgMmr}
            sub={`σ = ${c.sigma}`}
          />
          <StatCard
            label="oppBonus"
            val={`×${fmtN(c.oppBonus, 3)}`}
            sub="상대가 높으면 >1.0 (A·C 배수)"
            color={
              c.oppBonus > 1 ? "#6BCB77" : c.oppBonus < 1 ? "#FF6B6B" : S.muted
            }
          />
        </div>
        <div style={{ marginTop: 8, fontSize: 10, color: S.muted }}>
          핸디캡{" "}
          <b style={{ color: c.handicap > 0 ? "#6BCB77" : S.muted }}>
            +{c.handicap}pt
          </b>
          &nbsp;— 매치 평균({c.matchAvgMmr}) 대비 내 MMR({c.myMmr}){" "}
          {c.mmrDiff > 0 ? `${c.mmrDiff} 낮음` : `${Math.abs(c.mmrDiff)} 높음`}
          &nbsp;/ 공식: min(60, 낮은차이÷100×15)
        </div>
      </div>

      {/* DEAD_PENALTY 섹션 */}
      <div
        style={{ padding: "8px 12px", borderBottom: `1px solid ${S.border}` }}
      >
        <div
          style={{
            fontSize: 10,
            fontWeight: 500,
            color: CAT_C["보정"],
            marginBottom: 8,
          }}
        >
          DEAD PENALTY &nbsp;
          <span style={{ color: c.deadPen < 0 ? "#FF6B6B" : S.muted }}>
            {c.deadPen < 0 ? `${c.deadPen}pt 감점` : "감점 없음"}
          </span>
          <span style={{ fontSize: 9, color: S.muted, marginLeft: 8 }}>
            허용 사망 비율 {fmtN(c.deadThresh, 0)}%
          </span>
        </div>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(3,1fr)",
            gap: 8,
            marginBottom: 8,
          }}
        >
          {phases.map((p) => (
            <div
              key={p.label}
              style={{
                background: "#0a0e18",
                border: `1px solid ${S.border}`,
                borderRadius: 4,
                padding: "7px 10px",
              }}
            >
              <div style={{ fontSize: 9, color: p.color, marginBottom: 3 }}>
                {p.label} (가중치 ×{p.w})
              </div>
              <div
                style={{
                  fontSize: 13,
                  fontFamily: S.font,
                  color: S.text,
                  fontWeight: 500,
                }}
              >
                {p.count}회 / {p.sec}초
              </div>
              <div style={{ fontSize: 9, color: S.muted, marginTop: 2 }}>
                가중 사망시간 {Math.round(p.sec * p.w)}초
              </div>
            </div>
          ))}
        </div>
        <div style={{ fontSize: 10, color: S.muted }}>
          총 사망시간 <b style={{ color: S.text }}>{c.totDead}초</b>
          &nbsp;/ 게임시간 <b style={{ color: S.text }}>{c.gameDurSec}초</b>
          &nbsp;/ 가중 사망비율{" "}
          <b style={{ color: c.wDeadR > c.deadThresh ? "#FF6B6B" : S.text }}>
            {fmtN(c.wDeadR, 1)}%
          </b>
          &nbsp;(허용 {fmtN(c.deadThresh, 0)}%)
        </div>
      </div>

      {/* survivalBonus 섹션 */}
      <div style={{ padding: "8px 12px" }}>
        <div
          style={{
            fontSize: 10,
            fontWeight: 500,
            color: CAT_C["보정"],
            marginBottom: 8,
          }}
        >
          Survival Bonus &nbsp;
          {!c.survOn && (
            <span style={{ color: S.muted, fontSize: 9 }}>TOP·JUG 비활성</span>
          )}
          {c.survOn && (
            <span
              style={{ color: c.survMet ? "#6BCB77" : "#FF6B6B", fontSize: 9 }}
            >
              {c.survMet ? "조건 충족" : "조건 미충족"}
            </span>
          )}
        </div>
        {c.survOn && (
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(2,1fr)",
              gap: 8,
            }}
          >
            <div
              style={{
                background: "#0a0e18",
                border: `1px solid ${S.border}`,
                borderRadius: 4,
                padding: "7px 10px",
              }}
            >
              <div style={{ fontSize: 9, color: S.muted, marginBottom: 3 }}>
                최장 연속 생존 (생존율)
              </div>
              <div
                style={{
                  fontSize: 13,
                  fontFamily: S.font,
                  color: c.lifeR >= (c.tLife ?? 0) ? "#6BCB77" : "#FF6B6B",
                  fontWeight: 500,
                }}
              >
                {c.lifeRSec}초 ({fmtN(c.lifeR, 1)}%)
              </div>
              <div style={{ fontSize: 9, color: S.muted, marginTop: 2 }}>
                기준: {fmtN(c.tLife ?? 0, 0)}% 이상
              </div>
            </div>
            <div
              style={{
                background: "#0a0e18",
                border: `1px solid ${S.border}`,
                borderRadius: 4,
                padding: "7px 10px",
              }}
            >
              <div style={{ fontSize: 9, color: S.muted, marginBottom: 3 }}>
                분당 피해 (DPM)
              </div>
              <div
                style={{
                  fontSize: 13,
                  fontFamily: S.font,
                  color: c.dpm >= (c.tDpm ?? 0) ? "#6BCB77" : "#FF6B6B",
                  fontWeight: 500,
                }}
              >
                {c.dpm}
              </div>
              <div style={{ fontSize: 9, color: S.muted, marginTop: 2 }}>
                기준: {c.tDpm} 이상
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ═══ MAIN COMPONENTS ════════════════════════════════════════
function PlayerMetricsView({
  ps,
  opp,
  match,
  team,
  allPs,
  playerInfo,
  oppInfo,
}) {
  const [tab, setTab] = useState("A");
  const m = computeMetrics(ps, opp, match, team, allPs, playerInfo, oppInfo);
  const corr = computeCorrections(
    ps,
    opp,
    match,
    team,
    allPs,
    playerInfo,
    oppInfo,
  );
  const cats = m.isJUG
    ? ["A", "B", "C/C'", "D", "E", "F", "G", "보정"]
    : ["A", "B", "C/C'", "D", "E", "F", "G", "보정"];
  return (
    <div>
      <div
        style={{
          display: "flex",
          gap: 2,
          padding: "8px 12px",
          borderBottom: `1px solid ${S.border}`,
          flexWrap: "wrap",
        }}
      >
        {cats.map((c) => (
          <button
            key={c}
            onClick={() => setTab(c)}
            style={{
              padding: "4px 12px",
              border: `1px solid ${tab === c ? CAT_C[c] || S.accent : S.border}`,
              background:
                tab === c ? (CAT_C[c] || S.accent) + "22" : "transparent",
              color: tab === c ? CAT_C[c] || S.accent : S.muted,
              borderRadius: 3,
              cursor: "pointer",
              fontSize: 11,
              fontWeight: tab === c ? 500 : 400,
            }}
          >
            {c}
          </button>
        ))}
      </div>
      <div>
        {tab === "A" && <CatA m={m} />}
        {tab === "B" && <CatB m={m} />}
        {tab === "C/C'" && <CatC m={m} />}
        {tab === "D" && <CatD m={m} />}
        {tab === "E" && <CatE m={m} />}
        {tab === "F" && <CatF m={m} />}
        {tab === "G" && <CatG m={m} />}
        {tab === "보정" && (
          <CorrectionPanel
            corr={corr}
            name={playerInfo?.real_name || playerInfo?.game_name || "?"}
            role={m.role}
          />
        )}
      </div>
    </div>
  );
}

function PlayerCard({ r, selected, onClick, win }) {
  const role = (r.ps.position || "?").toUpperCase();
  const icon = ROLE_ICON[role] || "?";
  const tier = (r.playerInfo?.current_tier || "").toUpperCase().split(" ")[0];
  const tc = TIER_COLOR[tier] || S.muted;
  const isWin =
    (r.ps.team_side || "").toLowerCase() === (win || "").toLowerCase();
  return (
    <div
      onClick={onClick}
      style={{
        display: "flex",
        alignItems: "center",
        gap: 8,
        padding: "6px 10px",
        cursor: "pointer",
        background: selected ? "#0a1f3a" : S.panel2,
        borderLeft: `3px solid ${selected ? S.accent : isWin ? "#1a5a1a" : "#5a1a1a"}`,
        borderBottom: `1px solid ${S.border}`,
        transition: "background .1s",
      }}
    >
      <span style={{ fontSize: 14 }}>{icon}</span>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div
          style={{
            fontSize: 11,
            color: S.text,
            fontWeight: 500,
            overflow: "hidden",
            textOverflow: "ellipsis",
            whiteSpace: "nowrap",
          }}
        >
          {r.playerInfo?.real_name || r.playerInfo?.game_name || r.ps.player_id}
        </div>
        <div style={{ fontSize: 10, color: tc }}>
          {r.playerInfo?.current_tier || "?"}
        </div>
      </div>
      <div style={{ textAlign: "right" }}>
        <div style={{ fontSize: 10, fontFamily: S.font, color: S.text }}>
          {r.ps.kills}/{r.ps.deaths}/{r.ps.assists}
        </div>
        <div
          style={{
            fontSize: 10,
            color: r.ps.champion_name ? S.muted : "transparent",
          }}
        >
          {r.ps.champion_name || "."}
        </div>
      </div>
    </div>
  );
}

function MatchItem({ match, selected, onClick }) {
  const d = new Date(match.game_date || match.created_at);
  const dur = match.game_duration;
  const m = Math.floor(dur / 60),
    s = dur % 60;
  return (
    <div
      onClick={onClick}
      style={{
        padding: "8px 12px",
        cursor: "pointer",
        borderBottom: `1px solid ${S.border}`,
        background: selected ? S.dim : S.panel2,
      }}
    >
      <div
        style={{
          fontSize: 11,
          fontWeight: 500,
          color: S.text,
          marginBottom: 2,
        }}
      >
        <span
          style={{
            color:
              (match.win_team || "").toLowerCase() === "blue"
                ? "#4D96FF"
                : "#FF6B6B",
            marginRight: 6,
          }}
        >
          {(match.win_team || "").toLowerCase() === "blue" ? "BLU승" : "RED승"}
        </span>
        {d.getMonth() + 1}/{d.getDate()}
      </div>
      <div style={{ fontSize: 10, color: S.muted }}>
        {m}분{String(s).padStart(2, "0")}초
      </div>
    </div>
  );
}

// ═══ APP ══════════════════════════════════════════════════════
export default function App() {
  const [matches, setMatches] = useState([]);
  const [selMatch, setSelMatch] = useState(null);
  const [playStats, setPlayStats] = useState([]);
  const [players, setPlayers] = useState({});
  const [selPid, setSelPid] = useState(null);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState(null);

  useEffect(() => {
    sbFetch(
      "matches?select=match_id,game_date,game_duration,win_team,created_at&order=game_date.desc&limit=30",
    )
      .then((d) => {
        if (Array.isArray(d)) setMatches(d);
        else setErr("matches 로드 실패");
      })
      .catch((e) => setErr(e.message));
  }, []);

  const loadMatch = async (m) => {
    setLoading(true);
    setSelPid(null);
    setPlayStats([]);
    try {
      const [fullMatch, ps] = await Promise.all([
        sbFetch(`matches?select=*&match_id=eq.${m.match_id}`).then((r) => r[0]),
        sbFetch(`play_stats?select=*&match_id=eq.${m.match_id}`),
      ]);
      setSelMatch(fullMatch || m);
      const pids = [...new Set(ps.map((p) => p.player_id).filter(Boolean))];
      let pm = {};
      if (pids.length > 0) {
        const pdata = await sbFetch(
          `players?select=*&player_id=in.(${pids.join(",")})`,
        );
        if (Array.isArray(pdata))
          pdata.forEach((p) => {
            pm[p.player_id] = p;
          });
      }
      // Attach playerInfo for MMR correction
      ps.forEach((p) => {
        p._pi = pm[p.player_id];
      });
      setPlayStats(ps);
      setPlayers(pm);
    } catch (e) {
      setErr(e.message);
    }
    setLoading(false);
  };

  const teamAgg = (team) => ({
    kills: team.reduce((s, p) => s + p.kills, 0),
    deaths: team.reduce((s, p) => s + p.deaths, 0),
    damage: team.reduce((s, p) => s + (p.damage_dealt || 0), 0),
    absorption: team.reduce(
      (s, p) =>
        s + (p.total_damage_taken || 0) + (p.damage_self_mitigated || 0) * 0.5,
      0,
    ),
  });

  const blue = playStats.filter(
    (p) => (p.team_side || "").toLowerCase() === "blue",
  );
  const red = playStats.filter(
    (p) => (p.team_side || "").toLowerCase() === "red",
  );
  const blueAgg = teamAgg(blue),
    redAgg = teamAgg(red);

  const selPs = playStats.find((p) => p.player_id === selPid) || null;
  const selInfo = selPs ? players[selPs.player_id] : null;
  const selSide = (selPs?.team_side || "").toLowerCase();
  const oppTeam = selSide === "blue" ? red : blue;
  const selOpp = selPs
    ? (oppTeam.find(
        (p) =>
          (p.position || "").toUpperCase() ===
          (selPs.position || "").toUpperCase(),
      ) ?? null)
    : null;
  const selOppInfo = selOpp ? players[selOpp.player_id] : null;
  const selTeamAgg = selSide === "blue" ? blueAgg : redAgg;

  const renderTeam = (team, label, color) => (
    <div style={{ flex: 1 }}>
      <div
        style={{
          padding: "4px 12px",
          fontSize: 10,
          fontWeight: 500,
          color,
          background: `${color}15`,
          borderBottom: `1px solid ${S.border}`,
        }}
      >
        {label}
      </div>
      {team
        .sort(
          (a, b) =>
            (POS_IDX[a.position?.toUpperCase()] ?? 9) -
            (POS_IDX[b.position?.toUpperCase()] ?? 9),
        )
        .map((p) => (
          <PlayerCard
            key={p.player_id || p.stat_id}
            r={{ ps: p, playerInfo: players[p.player_id] }}
            selected={p.player_id === selPid}
            onClick={() =>
              setSelPid(p.player_id === selPid ? null : p.player_id)
            }
            win={selMatch?.win_team}
          />
        ))}
    </div>
  );

  return (
    <div
      style={{
        display: "flex",
        minHeight: "100vh",
        background: S.bg,
        color: S.text,
        fontFamily: S.font,
        fontSize: 12,
      }}
    >
      {/* 매치 목록 */}
      <div
        style={{
          width: 160,
          borderRight: `1px solid ${S.border}`,
          flexShrink: 0,
          overflowY: "auto",
          maxHeight: "100vh",
          position: "sticky",
          top: 0,
        }}
      >
        <div
          style={{
            padding: "8px 12px",
            background: "#0a0e18",
            borderBottom: `1px solid ${S.border}`,
            fontSize: 11,
            fontWeight: 500,
            color: S.accent,
          }}
        >
          매치 목록
        </div>
        {matches.map((m) => (
          <MatchItem
            key={m.match_id}
            match={m}
            selected={selMatch?.match_id === m.match_id}
            onClick={() => loadMatch(m)}
          />
        ))}
        {matches.length === 0 && !err && (
          <div style={{ padding: 12, fontSize: 10, color: S.muted }}>
            로딩 중...
          </div>
        )}
        {err && (
          <div style={{ padding: 12, fontSize: 10, color: "#FF6B6B" }}>
            {err}
          </div>
        )}
      </div>

      {/* 메인 */}
      <div style={{ flex: 1, overflowY: "auto", maxHeight: "100vh" }}>
        {!selMatch && (
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              height: 200,
              color: S.muted,
              fontSize: 12,
            }}
          >
            ← 매치를 선택하세요
          </div>
        )}
        {loading && (
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              height: 200,
              color: S.muted,
            }}
          >
            로딩 중...
          </div>
        )}
        {selMatch && !loading && (
          <>
            {/* 매치 헤더 */}
            <div
              style={{
                padding: "10px 16px",
                background: S.panel2,
                borderBottom: `1px solid ${S.border}`,
                display: "flex",
                gap: 16,
                alignItems: "center",
                flexWrap: "wrap",
              }}
            >
              <div>
                <span
                  style={{
                    fontSize: 12,
                    fontWeight: 500,
                    color:
                      (selMatch.win_team || "").toLowerCase() === "blue"
                        ? "#4D96FF"
                        : "#FF6B6B",
                    marginRight: 8,
                  }}
                >
                  {(selMatch.win_team || "").toLowerCase() === "blue"
                    ? "블루팀 승"
                    : "레드팀 승"}
                </span>
                <span style={{ fontSize: 11, color: S.muted }}>
                  {new Date(
                    selMatch.game_date || selMatch.created_at,
                  ).toLocaleDateString("ko-KR")}
                </span>
              </div>
              <div style={{ fontSize: 11, color: S.muted }}>
                {Math.floor((selMatch.game_duration || 0) / 60)}분{" "}
                {(selMatch.game_duration || 0) % 60}초
              </div>
              <div style={{ fontSize: 10, color: S.muted, marginLeft: "auto" }}>
                플레이어를 클릭해 지표를 확인하세요
              </div>
            </div>

            {/* 팀 + 지표 패널 */}
            <div style={{ display: "flex", gap: 0 }}>
              {/* 팀 목록 */}
              <div
                style={{
                  width: 200,
                  borderRight: `1px solid ${S.border}`,
                  flexShrink: 0,
                }}
              >
                {renderTeam(blue, "BLUE TEAM", "#4D96FF")}
                <div style={{ height: 1, background: S.border }} />
                {renderTeam(red, "RED TEAM", "#FF6B6B")}
              </div>

              {/* 지표 패널 */}
              <div style={{ flex: 1, overflowX: "auto" }}>
                {!selPid && (
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      height: 200,
                      color: S.muted,
                      fontSize: 12,
                    }}
                  >
                    ← 플레이어를 선택하세요
                  </div>
                )}
                {selPid && selPs && (
                  <PlayerMetricsView
                    ps={selPs}
                    opp={selOpp}
                    match={selMatch}
                    team={selTeamAgg}
                    allPs={playStats}
                    playerInfo={selInfo}
                    oppInfo={selOppInfo}
                  />
                )}
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
