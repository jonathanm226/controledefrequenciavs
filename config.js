const SUPABASE_CONFIG = {
  url: "https://doecoosuqibzdsyadsyg.supabase.co",
  anonKey: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImRvZWNvb3N1cWliemRzeWFkc3lnIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODk5MjQwMDAsImV4cCI6MjEwNTUwMDAwMH0.M2-NrLZQv-DqTtsIp4DbFHzgTjUENCA5X1ZPdDlmhPQ"
};

const supabaseClient =
  typeof window !== "undefined" && window.supabase && SUPABASE_CONFIG.url.startsWith("http")
    ? window.supabase.createClient(SUPABASE_CONFIG.url, SUPABASE_CONFIG.anonKey)
    : null;

function getTodaySaoPaulo() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).format(new Date());
}

function parseIsoDate(isoStr) {
  if (!isoStr) return null;
  const clean = String(isoStr).trim().slice(0, 10);
  const [y, m, d] = clean.split("-").map(Number);
  if (!y || !m || !d) return null;
  return new Date(y, m - 1, d, 12, 0, 0);
}

function toIsoDate(dateObj) {
  if (!dateObj || Number.isNaN(dateObj.getTime())) return "";
  const y = dateObj.getFullYear();
  const m = String(dateObj.getMonth() + 1).padStart(2, "0");
  const d = String(dateObj.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function formatDatePt(isoStr) {
  const dt = parseIsoDate(isoStr);
  if (!dt) return "-";
  return dt.toLocaleDateString("pt-BR");
}

function formatDateTimePt(isoStr) {
  if (!isoStr) return "-";
  return new Intl.DateTimeFormat("pt-BR", {
    timeZone: "America/Sao_Paulo",
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit"
  }).format(new Date(isoStr));
}

function isoNow() {
  return new Date().toISOString();
}

function normalizeMatricula(mat) {
  return String(mat || "").trim().replace(/\s+/g, "").toUpperCase();
}

function normalizeTurn(raw) {
  const v = String(raw || "").trim().toUpperCase();
  if (v.startsWith("1")) return "1º";
  if (v.startsWith("2")) return "2º";
  if (v.startsWith("3")) return "3º";
  return v || "1º";
}

function formatEscalaLabel(colab) {
  const dt = Number(colab.dias_trabalho) || 5;
  const df = Number(colab.dias_folga) || 2;
  return `${dt}x${df}`;
}

async function hashPassword(password, salt) {
  const enc = new TextEncoder().encode(`${salt}:${password}`);
  const buf = await crypto.subtle.digest("SHA-256", enc);
  return Array.from(new Uint8Array(buf))
    .map(b => b.toString(16).padStart(2, "0"))
    .join("");
}

function isAniversarioNoDia(dtNascimentoIso, targetDateObj) {
  const nasc = parseIsoDate(dtNascimentoIso);
  if (!nasc || !targetDateObj) return false;
  const nMonth = nasc.getMonth();
  const nDay = nasc.getDate();
  const tYear = targetDateObj.getFullYear();
  const tMonth = targetDateObj.getMonth();
  const tDay = targetDateObj.getDate();

  // Tratamento para nascidos em 29/02 em anos não bissextos (comemora em 28/02)
  const isLeap = (tYear % 4 === 0 && tYear % 100 !== 0) || tYear % 400 === 0;
  if (nMonth === 1 && nDay === 29 && !isLeap) {
    return tMonth === 1 && tDay === 28;
  }
  return nMonth === tMonth && nDay === tDay;
}

/**
 * Avalia elegibilidade à Folga Aniversário na data alvo:
 * - Data alvo corresponde ao dia/mês de nascimento
 * - Zero ocorrências de 'FT' (Falta Injustificada) nos últimos 180 dias
 */
function avaliarFolgaAniversario(colab, targetIso, faltasInjustificadasDatas = []) {
  const target = parseIsoDate(targetIso);
  if (!target || !colab?.dt_nascimento) {
    return { ehAniversario: false, elegivel: false, motivoBloqueio: null };
  }

  if (!isAniversarioNoDia(colab.dt_nascimento, target)) {
    return { ehAniversario: false, elegivel: false, motivoBloqueio: null };
  }

  const msPerDay = 24 * 60 * 60 * 1000;
  const ftRecente = (faltasInjustificadasDatas || []).find(ftIso => {
    const ftDate = parseIsoDate(ftIso);
    if (!ftDate) return false;
    const diffDias = Math.round((target.getTime() - ftDate.getTime()) / msPerDay);
    return diffDias > 0 && diffDias <= 180;
  });

  if (ftRecente) {
    return {
      ehAniversario: true,
      elegivel: false,
      motivoBloqueio: `FT em ${formatDatePt(ftRecente)} (< 180 dias)`
    };
  }

  return { ehAniversario: true, elegivel: true, motivoBloqueio: null };
}

/**
 * Calcula o status previsto do colaborador na data:
 * - FER: em período de férias
 * - FG: folga da escala (4x2, 5x2, 6x1)
 * - FA: folga aniversário (aniversariante do dia sem FT nos últimos 180 dias)
 * - PREVISTO: escalado para trabalhar
 */
function calcularStatusPrevisto(colab, targetIso, faltasInjustificadasDatas = []) {
  const target = parseIsoDate(targetIso);
  if (!target) return "PREVISTO";

  // 1. Verifica Férias
  if (colab.ferias_inicio) {
    const fStart = parseIsoDate(colab.ferias_inicio);
    const fDias = Number(colab.ferias_dias) || 30;
    if (fStart) {
      const fEnd = new Date(fStart.getTime());
      fEnd.setDate(fEnd.getDate() + fDias - 1);
      if (target >= fStart && target <= fEnd) return "FER";
    }
  }

  // 2. Verifica Folga Aniversário (prioridade sobre escala normal de trabalho)
  const aniv = avaliarFolgaAniversario(colab, targetIso, faltasInjustificadasDatas);
  if (aniv.ehAniversario && aniv.elegivel) {
    return "FA";
  }

  // 3. Verifica Folga de Escala (4x2 / 5x2 / 6x1)
  const dTrab = Number(colab.dias_trabalho) || 5;
  const dFolga = Number(colab.dias_folga) || 2;
  const ciclo = dTrab + dFolga;
  const ultimaFolga = parseIsoDate(colab.data_ultima_folga);

  if (ultimaFolga && ciclo > 0) {
    const msPerDay = 24 * 60 * 60 * 1000;
    const diffDays = Math.round((target.getTime() - ultimaFolga.getTime()) / msPerDay);
    const mod = ((diffDays % ciclo) + ciclo) % ciclo;
    if (mod === 0 || mod > dTrab) return "FG";
    return "PREVISTO";
  }

  // Fallback para 5x2 sem data_ultima_folga
  if (dTrab === 5 && dFolga === 2) {
    const dow = target.getDay();
    if (dow === 0 || dow === 6) return "FG";
  }

  return "PREVISTO";
}

function normalizeCentroCusto(val) {
  return String(val || "").trim().replace(/\s+/g, " ").toUpperCase();
}

function inferContratoFromCC(cc) {
  const v = String(cc || "").toUpperCase();
  if (v.includes("VERDE") || v.includes("JARDIN")) return "Áreas Verdes";
  if (v.includes("CONVENCIONAL") || v.includes("PREDIAL") || v.includes("ADM")) return "Convencional";
  return "Limpeza Técnica";
}

function mapCCtoAbsenteismoBucket(cc, funcao) {
  const c = String(cc || "").toUpperCase();
  const f = String(funcao || "").toUpperCase();
  if (f.includes("PINTOR")) return "pintores";
  if (f.includes("OPERADOR") || f.includes("OP ")) return "operadores";
  if (c.includes("FUNILARIA")) return "funilaria";
  if (c.includes("PRENSA")) return "prensas";
  if (c.includes("MONTAGEM")) return "montagem";
  if (c.includes("PINTURA")) return "pintura";
  return "outros";
}
