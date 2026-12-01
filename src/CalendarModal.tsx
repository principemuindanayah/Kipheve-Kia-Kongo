import { useEffect, useState } from 'react';
import {
  DIAS_SEMANA_GREG_CURTO,
  getKongoLuaData,
  KongoCalendarDay
} from './kongoCalendar';

interface CalendarModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentNvula: number;
  currentLuaIndex0: number;
  currentJornada: number;
  nowDate: Date;
}

export function CalendarModal({
  isOpen,
  onClose,
  currentNvula,
  currentLuaIndex0,
  currentJornada,
  nowDate
}: CalendarModalProps) {
  const [viewMode, setViewMode] = useState<'grid' | 'annual'>('grid');
  const [selectedNvula, setSelectedNvula] = useState(currentNvula);
  const [selectedLuaIdx, setSelectedLuaIdx] = useState(currentLuaIndex0);
  const [selectedJornada, setSelectedJornada] = useState(currentJornada);

  // Sincroniza com a Lua e Jornada atuais sempre que o modal é aberto
  useEffect(() => {
    if (isOpen) {
      setSelectedNvula(currentNvula);
      setSelectedLuaIdx(currentLuaIndex0);
      setSelectedJornada(currentJornada);
      setViewMode('grid');
    }
  }, [isOpen, currentNvula, currentLuaIndex0, currentJornada]);

  if (!isOpen) return null;

  const todayUtcMs = Date.UTC(
    nowDate.getFullYear(),
    nowDate.getMonth(),
    nowDate.getDate()
  );

  const luaData = getKongoLuaData(selectedNvula, selectedLuaIdx);
  const selectedDay: KongoCalendarDay =
    luaData.days[selectedJornada - 1] || luaData.days[0];

  const isViewingCurrentLua =
    selectedNvula === currentNvula && selectedLuaIdx === currentLuaIndex0;

  const handlePrevLua = () => {
    if (selectedLuaIdx === 0) {
      setSelectedNvula((v) => v - 1);
      setSelectedLuaIdx(11);
    } else {
      setSelectedLuaIdx((l) => l - 1);
    }
    setSelectedJornada(1);
  };

  const handleNextLua = () => {
    if (selectedLuaIdx === 11) {
      setSelectedNvula((v) => v + 1);
      setSelectedLuaIdx(0);
    } else {
      setSelectedLuaIdx((l) => l + 1);
    }
    setSelectedJornada(1);
  };

  const handleGoToToday = () => {
    setSelectedNvula(currentNvula);
    setSelectedLuaIdx(currentLuaIndex0);
    setSelectedJornada(currentJornada);
    setViewMode('grid');
  };

  const handleSelectLuaFromAnnual = (luaIdx0: number) => {
    setSelectedLuaIdx(luaIdx0);
    setSelectedJornada(
      selectedNvula === currentNvula && luaIdx0 === currentLuaIndex0
        ? currentJornada
        : 1
    );
    setViewMode('grid');
  };

  const leadingSpacers = Array.from({ length: luaData.startDayOfWeek });
  const totalCells = leadingSpacers.length + luaData.days.length;
  const trailingCount = (7 - (totalCells % 7)) % 7;
  const trailingSpacers = Array.from({ length: trailingCount });

  return (
    <div
      className="widget-modal-overlay"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Calendário Mensal Kongo"
    >
      <div
        className="widget-modal-content calendar-modal-content"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          className="standby-close-btn"
          onClick={onClose}
          title="Fechar Calendário"
          aria-label="Fechar Calendário"
        >
          ✕
        </button>

        <h2 className="calendar-modal-title">CALENDÁRIO KONGO</h2>
        <p className="calendar-modal-subtitle">
          NVULA {luaData.nvula} • {luaData.periodoFormatted}
        </p>

        {/* Alternador entre Grelha da Lua e Resumo Anual (12 Luas) */}
        <div className="calendar-tabs-row">
          <button
            className={`standby-tab-btn ${viewMode === 'grid' ? 'active' : ''}`}
            onClick={() => setViewMode('grid')}
          >
            Grelha da Lua
          </button>
          <button
            className={`standby-tab-btn ${viewMode === 'annual' ? 'active' : ''}`}
            onClick={() => setViewMode('annual')}
          >
            12 Luas (Nvula {selectedNvula})
          </button>
        </div>

        {viewMode === 'grid' ? (
          <>
            {/* Navegação de Lua */}
            <div className="calendar-nav-bar">
              <button
                className="calendar-nav-btn"
                onClick={handlePrevLua}
                aria-label="Lua anterior"
              >
                ‹
              </button>
              <div className="calendar-nav-center">
                <div className="calendar-nav-lua">{luaData.luaLabel}</div>
                <div className="calendar-nav-period">{luaData.periodoFormatted}</div>
              </div>
              <button
                className="calendar-nav-btn"
                onClick={handleNextLua}
                aria-label="Lua seguinte"
              >
                ›
              </button>
            </div>

            {(!isViewingCurrentLua || selectedJornada !== currentJornada) && (
              <div className="calendar-today-jump-wrap">
                <button className="calendar-today-btn" onClick={handleGoToToday}>
                  Voltar para Hoje ({currentJornada}ª Jornada)
                </button>
              </div>
            )}

            {/* Cabeçalho dos 7 Dias da Semana (1º Dom -> 7º Sáb) */}
            <div className="calendar-weekdays-grid">
              {DIAS_SEMANA_GREG_CURTO.map((gregDia, idx) => (
                <div key={gregDia} className="calendar-weekday-head">
                  <span className="calendar-weekday-kongo">{idx + 1}º</span>
                  <span className="calendar-weekday-greg">{gregDia}</span>
                </div>
              ))}
            </div>

            {/* Grelha Mensal de 30 Jornadas */}
            <div className="calendar-days-grid">
              {leadingSpacers.map((_, idx) => (
                <div key={`lead-${idx}`} className="calendar-day-empty" aria-hidden="true" />
              ))}

              {luaData.days.map((dayObj) => {
                const isToday = dayObj.utcMs === todayUtcMs;
                const isSelected = dayObj.jornada === selectedDay.jornada;

                return (
                  <button
                    key={dayObj.jornada}
                    type="button"
                    onClick={() => setSelectedJornada(dayObj.jornada)}
                    className={`calendar-day-cell ${isToday ? 'is-today' : ''} ${
                      isSelected ? 'is-selected' : ''
                    }`}
                    aria-label={`${dayObj.jornada}ª Jornada, ${dayObj.diaSemanaKongo}, ${dayObj.gregLong}`}
                    aria-pressed={isSelected}
                  >
                    <span className="calendar-day-jornada">{dayObj.jornada}</span>
                    <span className="calendar-day-greg">{dayObj.gregShort}</span>
                  </button>
                );
              })}

              {trailingSpacers.map((_, idx) => (
                <div key={`trail-${idx}`} className="calendar-day-empty" aria-hidden="true" />
              ))}
            </div>

            {/* Detalhe da Jornada Selecionada */}
            <div className="calendar-detail-card">
              <div className="calendar-detail-top">
                <span className="calendar-detail-title">
                  {selectedDay.jornada}ª JORNADA • {luaData.luaName}
                </span>
                {selectedDay.utcMs === todayUtcMs && (
                  <span className="calendar-detail-today-mark">✦ HOJE</span>
                )}
              </div>
              <div className="calendar-detail-meta">
                NVULA {luaData.nvula} • {luaData.luaLabel}
              </div>
              <div className="calendar-detail-weekday">
                {(selectedDay.dayOfWeek + 1)}º Dia ({selectedDay.diaSemanaKongo}) •{' '}
                {selectedDay.diaSemanaGregExtenso}
              </div>
              <div className="calendar-detail-greg">{selectedDay.gregLong}</div>
            </div>
          </>
        ) : (
          <>
            {/* Navegação de Nvula no Resumo Anual */}
            <div className="calendar-nav-bar">
              <button
                className="calendar-nav-btn"
                onClick={() => setSelectedNvula((v) => v - 1)}
                aria-label="Nvula anterior"
              >
                ‹
              </button>
              <div className="calendar-nav-center">
                <div className="calendar-nav-lua">MBANZA KONGO • NVULA {selectedNvula}</div>
                <div className="calendar-nav-period">12 Luas × 30 Jornadas (360 dias)</div>
              </div>
              <button
                className="calendar-nav-btn"
                onClick={() => setSelectedNvula((v) => v + 1)}
                aria-label="Nvula seguinte"
              >
                ›
              </button>
            </div>

            <div className="calendar-annual-list">
              {Array.from({ length: 12 }, (_, idx) => {
                const m = getKongoLuaData(selectedNvula, idx);
                const isCurrent =
                  selectedNvula === currentNvula && idx === currentLuaIndex0;
                const isSelected = idx === selectedLuaIdx;

                return (
                  <button
                    key={m.luaNumber}
                    type="button"
                    onClick={() => handleSelectLuaFromAnnual(idx)}
                    className={`calendar-annual-row ${isCurrent ? 'is-current' : ''} ${
                      isSelected ? 'is-selected' : ''
                    }`}
                  >
                    <div className="calendar-annual-left">
                      <span className="calendar-annual-lua">{m.luaLabel}</span>
                      {isCurrent && (
                        <span className="calendar-annual-now">Em curso</span>
                      )}
                    </div>
                    <span className="calendar-annual-period">{m.periodoFormatted}</span>
                  </button>
                );
              })}
            </div>
          </>
        )}

        {/* Créditos Obrigatórios */}
        <div className="calendar-modal-credits">
          <div>Baseado no conhecimento do N'tothila TadiDiambuisu Evô TadiDiantedimisi</div>
          <div style={{ marginTop: '2px', opacity: 0.9 }}>
            Desenvolvido por Príncipe Muinda Na'Yah com ajuda da OpenAi e do Gemini
          </div>
        </div>
      </div>
    </div>
  );
}
