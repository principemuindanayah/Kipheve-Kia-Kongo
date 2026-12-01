export const CFG = {
  anchorLocal: "2026-04-02T00:00:00",
  nvula: 6008
};

export const LUAS = [
  "Yahandi", "Lubeni", "Ngudi", "Ezala", "Nuanini", "Masesi",
  "Nsimbanu", "Lemba", "Isekele", "Zibulani", "Yasa", "Bengami"
];

export const NOMES_NTU: Record<number, string> = {
  0: "Zinga", 1: "Mosy", 2: "Zole", 3: "Tatu", 4: "Ya", 5: "Tanu",
  6: "Sambanu", 7: "Sambuady", 8: "Nana", 9: "Vua",
  10: "Kumi", 11: "Kumi Mosy", 12: "Kumi Zole"
};

export const DIAS_SEMANA_TRADICIONAL = [
  "primeiro dia",   // 0 = Domingo
  "segundo dia",    // 1 = Segunda-feira
  "terceiro dia",   // 2 = Terça-feira
  "quarto dia",     // 3 = Quarta-feira
  "quinto dia",     // 4 = Quinta-feira
  "sexto dia",      // 5 = Sexta-feira
  "sétimo dia"      // 6 = Sábado
];

export const DIAS_SEMANA_GREG_CURTO = ["Dom", "2ªF", "3ªF", "4ªF", "5ªF", "6ªF", "Sáb"];

export const DIAS_SEMANA_GREG_EXTENSO = [
  "Domingo",
  "Segunda-feira",
  "Terça-feira",
  "Quarta-feira",
  "Quinta-feira",
  "Sexta-feira",
  "Sábado"
];

export const MESES_PT = [
  "Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho",
  "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"
];

const ANCHOR_UTC_MS = Date.UTC(2026, 3, 2); // 02.04.2026 = Nvula 6008, 1ª Lua Yahandi, 1ª Jornada
const DAY_MS = 86400000;

export function getOrdinal(n: number): string {
  return n + "ª";
}

// Tabela oficial das 12 Luas do Calendário Kongo 6008 (02.04.2026 a 27.03.2027)
export function obterLuaKongo(data: Date): string {
  const ano = data.getFullYear();
  const mes = data.getMonth() + 1; // 1 a 12
  const dia = data.getDate();
  const ymd = ano * 10000 + mes * 100 + dia;

  // Períodos oficiais do Calendário Kongo 6008
  if (ymd >= 20260402 && ymd <= 20260501) return "1ª LUA • YAHANDI";
  if (ymd >= 20260502 && ymd <= 20260531) return "2ª LUA • LUBENI";
  if (ymd >= 20260601 && ymd <= 20260630) return "3ª LUA • NGUDI";
  if (ymd >= 20260701 && ymd <= 20260730) return "4ª LUA • EZALA";
  if (ymd >= 20260731 && ymd <= 20260829) return "5ª LUA • NUANINI";
  if (ymd >= 20260830 && ymd <= 20260928) return "6ª LUA • MASESI";
  if (ymd >= 20260929 && ymd <= 20261028) return "7ª LUA • NSIMBANU";
  if (ymd >= 20261029 && ymd <= 20261127) return "8ª LUA • LEMBA";
  if (ymd >= 20261128 && ymd <= 20261227) return "9ª LUA • ISEKELE";
  if (ymd >= 20261228 && ymd <= 20270126) return "10ª LUA • ZIBULANI";
  if (ymd >= 20270127 && ymd <= 20270225) return "11ª LUA • YASA";
  if (ymd >= 20270226 && ymd <= 20270327) return "12ª LUA • BENGAMI";

  // Cálculo cíclico contínuo de 30 dias por lua ancorado em 02.04.2026 para outros anos
  const diasDesdeAncora = Math.round(
    (Date.UTC(ano, mes - 1, dia) - ANCHOR_UTC_MS) / DAY_MS
  );
  const luaIndex = ((Math.floor(diasDesdeAncora / 30) % 12) + 12) % 12;
  return `${luaIndex + 1}ª LUA • ${LUAS[luaIndex].toUpperCase()}`;
}

export function calculateNtu(date = new Date()) {
  const jornadaIndex = Math.round(
    (Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) - ANCHOR_UTC_MS) / DAY_MS
  );
  const jornada = ((jornadaIndex % 30) + 30) % 30 + 1;
  const luaIndex0 = ((Math.floor(jornadaIndex / 30) % 12) + 12) % 12;
  const lua = LUAS[luaIndex0];
  const nvula = CFG.nvula + Math.floor(jornadaIndex / 360);
  const luaKongo = obterLuaKongo(date);

  // Ciclo dos dias da semana (Domingo = Primeiro Dia ... Sábado = Sétimo Dia)
  const diaSemana = DIAS_SEMANA_TRADICIONAL[date.getDay()];
  const diaSemanaUpper = diaSemana.toUpperCase();
  const diaSemanaLower = diaSemana.toLowerCase();

  const h = date.getHours();
  let hourNumber: number;
  let period: string;
  if (h >= 18) {
    hourNumber = h - 18;
    period = "DA NOITE";
  } else if (h < 6) {
    hourNumber = h + 6;
    period = "DA NOITE";
  } else {
    hourNumber = h - 6;
    period = "DO DIA";
  }

  const nomeNtu = NOMES_NTU[hourNumber] || "Zinga";

  return {
    hourNumber,
    period,
    nomeNtu,
    horaNtu: `${getOrdinal(hourNumber)} HORA ${period}`,
    jornada,
    jornadaOrdinal: getOrdinal(jornada),
    luaIndex0,
    lua: lua.toUpperCase(),
    luaKongo,
    nvula,
    diaSemana,
    diaSemanaUpper,
    diaSemanaLower,
    dataNtu: `NVULA ${nvula} • ${luaKongo} • ${getOrdinal(jornada)} JORNADA`
  };
}

export interface KongoCalendarDay {
  jornada: number;
  utcMs: number;
  year: number;
  month: number;
  day: number;
  dayOfWeek: number;
  diaSemanaKongo: string;
  diaSemanaGregCurto: string;
  diaSemanaGregExtenso: string;
  gregFormatted: string;
  gregShort: string;
  gregLong: string;
}

export interface KongoLuaMonthData {
  nvula: number;
  luaIndex0: number;
  luaNumber: number;
  luaName: string;
  luaLabel: string;
  startDayOfWeek: number;
  periodoFormatted: string;
  days: KongoCalendarDay[];
}

export function getKongoLuaData(nvula: number, luaIndex0: number): KongoLuaMonthData {
  const normalizedLuaIdx = ((luaIndex0 % 12) + 12) % 12;
  const absMoonIndex = (nvula - CFG.nvula) * 12 + normalizedLuaIdx;
  const startUtcMs = ANCHOR_UTC_MS + absMoonIndex * 30 * DAY_MS;

  const days: KongoCalendarDay[] = [];
  for (let j = 0; j < 30; j++) {
    const utcMs = startUtcMs + j * DAY_MS;
    const d = new Date(utcMs);
    const year = d.getUTCFullYear();
    const month = d.getUTCMonth() + 1;
    const day = d.getUTCDate();
    const dayOfWeek = d.getUTCDay();

    const dd = String(day).padStart(2, '0');
    const mm = String(month).padStart(2, '0');

    days.push({
      jornada: j + 1,
      utcMs,
      year,
      month,
      day,
      dayOfWeek,
      diaSemanaKongo: DIAS_SEMANA_TRADICIONAL[dayOfWeek],
      diaSemanaGregCurto: DIAS_SEMANA_GREG_CURTO[dayOfWeek],
      diaSemanaGregExtenso: DIAS_SEMANA_GREG_EXTENSO[dayOfWeek],
      gregFormatted: `${dd}.${mm}.${year}`,
      gregShort: `${dd}/${mm}`,
      gregLong: `${dd} de ${MESES_PT[month - 1]} de ${year}`
    });
  }

  const first = days[0];
  const last = days[days.length - 1];
  const luaName = LUAS[normalizedLuaIdx].toUpperCase();
  const luaNumber = normalizedLuaIdx + 1;

  return {
    nvula,
    luaIndex0: normalizedLuaIdx,
    luaNumber,
    luaName,
    luaLabel: `${luaNumber}ª LUA • ${luaName}`,
    startDayOfWeek: first.dayOfWeek,
    periodoFormatted: `${first.gregFormatted} à ${last.gregFormatted}`,
    days
  };
}
