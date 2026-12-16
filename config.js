// ============================================================================
// CONFIGURAÇÕES GLOBAIS & MOTOR DE ESCALAS (4x2 e 5x2)
// ============================================================================

const SUPABASE_URL = "https://doecoosuqibzdsyadsyg.supabase.co";
const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImRvZWNvb3N1cWliemRzeWFkc3lnIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODk5MjQwMDAsImV4cCI6MjEwNTUwMDAwMH0.M2-NrLZQv-DqTtsIp4DbFHzgTjUENCA5X1ZPdDlmhPQ";
const TIME_ZONE = "America/Sao_Paulo";

const supabaseClient =
  window.supabase && SUPABASE_URL && SUPABASE_ANON_KEY
    ? window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY)
    : null;

// Utilitários de Data Seguros em America/Sao_Paulo (sem deslocamento UTC)
function getTodaySaoPaulo() {
  const parts = new Intl.DateTimeFormat("pt-BR", {
    timeZone: TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).formatToParts(new Date());
  const map = Object.fromEntries(parts.map(p => [p.type, p.value]));
  return `${map.year}-${map.month}-${map.day}`;
}

function isoNow() {
  return new Date().toISOString();
}

function parseLocalDate(isoDateStr) {
  if (!isoDateStr) return null;
  const clean = String(isoDateStr).slice(0, 10);
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(clean);
  if (!match) return null;
  return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]), 12, 0, 0);
}

function toIsoDate(dateObj) {
  const y = dateObj.getFullYear();
  const m = String(dateObj.getMonth() + 1).padStart(2, "0");
  const d = String(dateObj.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function addDaysIso(isoDateStr, days) {
  const dt = parseLocalDate(isoDateStr);
  if (!dt) return isoDateStr;
  dt.setDate(dt.getDate() + Number(days || 0));
  return toIsoDate(dt);
}

function diffDaysIso(targetIso, baseIso) {
  const a = parseLocalDate(targetIso);
  const b = parseLocalDate(baseIso);
  if (!a || !b) return null;
  const utcA = Date.UTC(a.getFullYear(), a.getMonth(), a.getDate());
  const utcB = Date.UTC(b.getFullYear(), b.getMonth(), b.getDate());
  return Math.round((utcA - utcB) / 86400000);
}

function formatDatePt(isoDateStr) {
  if (!isoDateStr) return "-";
  const clean = String(isoDateStr).slice(0, 10);
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(clean);
  return match ? `${match[3]}/${match[2]}/${match[1]}` : clean;
}

function formatDateTimePt(isoTs) {
  if (!isoTs) return "-";
  const dt = new Date(isoTs);
  if (Number.isNaN(dt.getTime())) return String(isoTs);
  return new Intl.DateTimeFormat("pt-BR", {
    timeZone: TIME_ZONE,
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit"
  }).format(dt);
}

function normalizeTurn(raw) {
  const t = String(raw || "").trim();
  if (/^1/.test(t)) return "1º";
  if (/^2/.test(t)) return "2º";
  if (/^3/.test(t)) return "3º";
  return t || "1º";
}

function inferContratoFromCC(ccAtuacao) {
  const cc = String(ccAtuacao || "").trim().toUpperCase();
  if (cc.includes("AREA") && cc.includes("VERDE")) return "Áreas Verdes";
  if (cc.includes("CONVENCIONAL")) return "Convencional";
  return "Limpeza Técnica";
}

function mapCCtoAbsenteismoBucket(ccAtuacao, funcao) {
  const cc = String(ccAtuacao || "").trim().toUpperCase();
  const fn = String(funcao || "").trim().toUpperCase();
  if (cc.includes("FUNILARIA")) return "funilaria";
  if (cc.includes("PRENSA")) return "prensas";
  if (cc.includes("MONTAGEM")) return "montagem";
  if (cc.includes("PINTURA")) return "pintura";
  if (fn.includes("PINTOR")) return "pintores";
  if (fn.includes("OPERADOR")) return "operadores";
  return "outros";
}

/**
 * Motor de Cálculo Automático de Escala (4x2 e 5x2) + Férias
 * Retorna: 'FER' | 'FOL' | 'PREVISTO'
 */
function calcularStatusPrevisto(colab, dataAlvoIso) {
  if (!colab || !dataAlvoIso) return "PREVISTO";

  // 1. Férias programadas
  if (colab.ferias_inicio && Number(colab.ferias_dias) > 0) {
    const feriasFim = addDaysIso(colab.ferias_inicio, Number(colab.ferias_dias) - 1);
    if (dataAlvoIso >= colab.ferias_inicio && dataAlvoIso <= feriasFim) {
      return "FER";
    }
  }

  const dTrab = Number(colab.dias_trabalho) || 5;
  const dFolga = Number(colab.dias_folga) || 2;
  const cicloTotal = dTrab + dFolga; // 6 para 4x2, 7 para 5x2

  // 2. Cálculo baseado na Data da Última Folga (2º dia do par de folgas)
  if (colab.data_ultima_folga) {
    const diff = diffDaysIso(dataAlvoIso, colab.data_ultima_folga);
    if (diff !== null && cicloTotal > 0) {
      const pos = ((diff % cicloTotal) + cicloTotal) % cicloTotal;
      // pos === 0 -> 2º dia de folga; pos === (cicloTotal - 1) -> 1º dia de folga
      if (pos === 0 || pos >= dTrab + 1) {
        return "FOL";
      }
      return "PREVISTO";
    }
  }

  // 3. Fallback para folga fixa semanal (D.Semana: 1=Dom .. 7=Sáb)
  const diaSemRaw = String(colab.dia_semana_folga || "").trim();
  if (/^[1-7]$/.test(diaSemRaw)) {
    const dt = parseLocalDate(dataAlvoIso);
    if (dt) {
      const jsDay = dt.getDay(); // 0=Dom..6=Sab
      const planDay = jsDay + 1; // 1=Dom..7=Sab
      if (dFolga === 2) {
        const prevDay = planDay === 1 ? 7 : planDay - 1;
        if (String(planDay) === diaSemRaw || String(prevDay) === diaSemRaw) return "FOL";
      } else if (String(planDay) === diaSemRaw) {
        return "FOL";
      }
    }
  }

  return "PREVISTO";
}

function formatEscalaLabel(colab) {
  const t = Number(colab?.dias_trabalho);
  const f = Number(colab?.dias_folga);
  if (t && f) return `${t}x${f}`;
  return "5x2";
}

function normalizeMatricula(value) {
  return String(value || "").trim().toUpperCase();
}

async function hashPassword(password, salt) {
  const enc = new TextEncoder();
  const data = enc.encode(`${salt}:${password}`);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(digest))
    .map(b => b.toString(16).padStart(2, "0"))
    .join("");
}