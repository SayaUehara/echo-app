import React from 'react';
import { Calendar, ChevronLeft, ChevronRight, Layers } from 'lucide-react';
import { WEEKS, SESSIONS, SENTENCES, SentenceItem, WeekId, SessionId } from '../types';

interface SentenceSelectorProps {
  selectedWeekId: WeekId;
  onSelectWeek: (weekId: WeekId) => void;
  selectedSessionId: SessionId;
  onSelectSession: (sessionId: SessionId) => void;
  selectedSentence: SentenceItem;
  onSelectSentence: (sentence: SentenceItem) => void;
  disabled?: boolean;
}

export const SentenceSelector: React.FC<SentenceSelectorProps> = ({
  selectedWeekId,
  onSelectWeek,
  selectedSessionId,
  onSelectSession,
  selectedSentence,
  onSelectSentence,
  disabled = false,
}) => {
  const currentWeekSessions = SESSIONS.filter(
    (s) => s.weekId === selectedWeekId
  );
  const currentSessionSentences = SENTENCES.filter(
    (s) => s.sessionId === selectedSessionId
  );
  const currentIndex = currentSessionSentences.findIndex(
    (s) => s.id === selectedSentence.id
  );

  const handlePrev = () => {
    if (currentIndex > 0) {
      onSelectSentence(currentSessionSentences[currentIndex - 1]);
    }
  };

  const handleNext = () => {
    if (currentIndex < currentSessionSentences.length - 1) {
      onSelectSentence(currentSessionSentences[currentIndex + 1]);
    }
  };

  const handleWeekChange = (newWeekId: WeekId) => {
    if (newWeekId === selectedWeekId) return;
    onSelectWeek(newWeekId);
    const weekInfo = WEEKS.find((w) => w.id === newWeekId);
    const firstSessionId = weekInfo ? weekInfo.sessionIds[0] : 1;
    onSelectSession(firstSessionId);
    const firstOfSession = SENTENCES.find((s) => s.sessionId === firstSessionId);
    if (firstOfSession) {
      onSelectSentence(firstOfSession);
    }
  };

  const handleSessionChange = (newSessionId: SessionId) => {
    if (newSessionId === selectedSessionId) return;
    onSelectSession(newSessionId);
    // Switch to first sentence of the selected session
    const firstOfSession = SENTENCES.find((s) => s.sessionId === newSessionId);
    if (firstOfSession) {
      onSelectSentence(firstOfSession);
    }
  };

  return (
    <div className="w-full flex flex-col gap-2.5">
      {/* Week & Session Switcher */}
      <div className="flex flex-col gap-2 bg-slate-900/90 border border-slate-800 p-1.5 rounded-2xl">
        {/* Select Week */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 px-2 py-1 text-xs font-semibold text-slate-400 uppercase tracking-wider shrink-0 sm:w-28">
            <Calendar className="w-4 h-4 text-indigo-400" />
            <span>Select Week</span>
          </div>

          <div className="grid grid-cols-4 gap-1.5 flex-1">
            {WEEKS.map((week) => {
              const isActive = week.id === selectedWeekId;
              return (
                <button
                  key={week.id}
                  type="button"
                  disabled={disabled}
                  onClick={() => handleWeekChange(week.id)}
                  className={`flex items-center justify-center px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                    isActive
                      ? 'bg-indigo-600 text-white shadow-sm ring-1 ring-indigo-400/30'
                      : 'bg-slate-800/60 hover:bg-slate-800 text-slate-300 hover:text-white'
                  } ${disabled ? 'opacity-50 cursor-not-allowed' : ''}`}
                >
                  {week.title}
                </button>
              );
            })}
          </div>
        </div>

        {/* Select Session */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 px-2 py-1 text-xs font-semibold text-slate-400 uppercase tracking-wider shrink-0 sm:w-28">
            <Layers className="w-4 h-4 text-indigo-400" />
            <span>Select Session</span>
          </div>

          <div className="grid grid-cols-2 gap-1.5 flex-1">
            {currentWeekSessions.map((session) => {
              const isActive = session.id === selectedSessionId;
              return (
                <button
                  key={session.id}
                  type="button"
                  disabled={disabled}
                  onClick={() => handleSessionChange(session.id)}
                  className={`flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-2 px-3 py-2 rounded-xl text-xs font-medium transition-all cursor-pointer ${
                    isActive
                      ? 'bg-indigo-600 text-white shadow-sm ring-1 ring-indigo-400/30'
                      : 'bg-slate-800/60 hover:bg-slate-800 text-slate-300 hover:text-white'
                  } ${disabled ? 'opacity-50 cursor-not-allowed' : ''}`}
                >
                  <span className="font-bold">{session.title}</span>
                  <span
                    className={`text-[11px] truncate ${
                      isActive ? 'text-indigo-100' : 'text-slate-400'
                    }`}
                  >
                    — {session.theme}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Sentence Navigation Bar */}
      <div className="bg-slate-900/70 border border-slate-800/80 rounded-2xl p-2.5 flex flex-col gap-2">
        <div className="flex items-center justify-between gap-2">
          {/* Previous Button */}
          <button
            type="button"
            onClick={handlePrev}
            disabled={disabled || currentIndex <= 0}
            className={`flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
              currentIndex > 0
                ? 'bg-slate-800 hover:bg-slate-750 text-slate-200 border border-slate-700'
                : 'bg-slate-900/50 text-slate-600 border border-slate-800/60 opacity-40 cursor-not-allowed'
            }`}
            title="Previous sentence (Left Arrow)"
          >
            <ChevronLeft className="w-4 h-4" />
            <span className="hidden sm:inline">Prev</span>
          </button>

          {/* Quick-Jump Dropdown */}
          <div className="flex-1 max-w-md">
            <select
              aria-label="Select sentence"
              value={selectedSentence.id}
              disabled={disabled}
              onChange={(e) => {
                const found = currentSessionSentences.find((s) => s.id === e.target.value);
                if (found) onSelectSentence(found);
              }}
              className="w-full bg-slate-950 border border-slate-800 text-slate-200 text-xs font-medium rounded-xl px-3 py-2 focus:outline-none focus:ring-1 focus:ring-indigo-500 cursor-pointer text-center truncate"
            >
              <optgroup label="Statements (1–9)">
                {currentSessionSentences
                  .filter((s) => s.category === 'Statement')
                  .map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.number}. {item.text}
                    </option>
                  ))}
              </optgroup>
              <optgroup label="Yes–no questions (10–12)">
                {currentSessionSentences
                  .filter((s) => s.category === 'Yes–no question')
                  .map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.number}. {item.text}
                    </option>
                  ))}
              </optgroup>
              <optgroup label="Wh-questions (13–15)">
                {currentSessionSentences
                  .filter((s) => s.category === 'Wh-question')
                  .map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.number}. {item.text}
                    </option>
                  ))}
              </optgroup>
            </select>
          </div>

          {/* Next Button */}
          <button
            type="button"
            onClick={handleNext}
            disabled={disabled || currentIndex >= currentSessionSentences.length - 1}
            className={`flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
              currentIndex < currentSessionSentences.length - 1
                ? 'bg-slate-800 hover:bg-slate-750 text-slate-200 border border-slate-700'
                : 'bg-slate-900/50 text-slate-600 border border-slate-800/60 opacity-40 cursor-not-allowed'
            }`}
            title="Next sentence (Right Arrow)"
          >
            <span className="hidden sm:inline">Next</span>
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        {/* 15 Numbered Jump Buttons with category groupings */}
        <div className="flex items-center justify-center gap-1 sm:gap-1.5 pt-1 overflow-x-auto pb-0.5">
          {currentSessionSentences.map((item) => {
            const isSelected = item.id === selectedSentence.id;
            const isYesNo = item.category === 'Yes–no question';
            const isWh = item.category === 'Wh-question';

            return (
              <button
                key={item.id}
                type="button"
                disabled={disabled}
                onClick={() => onSelectSentence(item)}
                title={`${item.number}. ${item.category}: ${item.text}`}
                className={`w-7 h-7 sm:w-8 sm:h-8 rounded-lg text-xs font-bold transition-all flex items-center justify-center cursor-pointer ${
                  isSelected
                    ? 'bg-indigo-600 text-white ring-2 ring-indigo-400 shadow-sm'
                    : isYesNo
                    ? 'bg-slate-800/90 text-amber-300 hover:bg-slate-700 border border-amber-900/40'
                    : isWh
                    ? 'bg-slate-800/90 text-cyan-300 hover:bg-slate-700 border border-cyan-900/40'
                    : 'bg-slate-800/90 text-slate-300 hover:bg-slate-700 border border-slate-700/60'
                } ${disabled ? 'opacity-50 cursor-not-allowed' : ''}`}
              >
                {item.number}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
