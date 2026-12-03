import {
  Clock,
  HelpCircle,
  Home,
  Play,
  RotateCw,
  Settings,
  Shield,
  Sparkles,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import React, {useState} from 'react';
import {
  ARCH_SET_DEFS,
  BANNER_COLOR_ORDER,
  computeMatchFormatInfo,
  createSlotsForPreset,
  ERA_DEFS,
  EraIndex,
  FORMAT_PRESETS,
  FormatPresetId,
  GAME_MODE_DEFS,
  GAME_MODE_ORDER,
  GAME_SPEED_LABELS,
  GAME_SPEED_OPTIONS,
  GameModeId,
  GameSpeedPreset,
  HealthBarMode,
  HOUSE_DEFS,
  HOUSE_ORDER,
  HouseId,
  LobbySlot,
  clampCustomMapDim,
  MAP_DEFS,
  MAP_ORDER,
  MAP_SIZE_MAX,
  MAP_SIZE_MIN,
  MAP_SIZE_PRESET_ORDER,
  MAP_SIZE_PRESETS,
  MAP_SIZE_STEP,
  MapSizePresetId,
  MapTypeId,
  MatchSettings,
  POP_CAP_OPTIONS,
  RevealMapMode,
  SlotDifficulty,
  STARTING_RESOURCES_DEFS,
  StartingEraOption,
  StartingResourcesPreset,
  TEAM_COLOR_DEFS,
  TEAM_OPTIONS,
  TeamColorId,
  TeamId,
  THEME,
  TIME_LIMIT_OPTIONS,
  TREATY_OPTIONS,
  VICTORY_DEFS,
  VictoryConditionId,
} from './constants';
import {FullscreenIcon, HouseCrest} from './HudConsole';
import {SavedMatchSummary} from './matchStorage';
import {
  buildInviteUrl,
  MpChatEntry,
  MpConnectionStatus,
  MpPeerInfo,
  MpRole,
} from './multiplayer';
import {formatTime, MenuOverlay} from './utils/helper';

// ============================================================================
// PRE-GAME MULTI-FACTION SKIRMISH LOBBY (2-6 SLOTS, REAL TEAMS & DYNAMIC CTA)
// ============================================================================

interface PreGameLobbyProps {
  settings: MatchSettings;
  onUpdateSettings: (patch: Partial<MatchSettings>) => void;
  onSelectGameModePreset: (mode: GameModeId) => void;
  savedMatch: SavedMatchSummary | null;
  onStartMatch: () => void;
  onResumeSavedMatch: () => void;
  onOpenHowToPlay: () => void;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
  mpRole: MpRole;
  mpStatus: MpConnectionStatus;
  mpRoomCode: string;
  mpPeers: MpPeerInfo[];
  mpLocalSlotIndex: number;
  mpChat: MpChatEntry[];
  mpError: string | null;
  mpPlayerName: string;
  mpJoinCode: string;
  onMpPlayerNameChange: (name: string) => void;
  onMpJoinCodeChange: (code: string) => void;
  onMpHostRoom: () => void;
  onMpJoinRoom: () => void;
  onMpLeaveRoom: () => void;
  onMpSendChat: (text: string) => void;
  onMpClientSlotUpdate: (patch: {
    house?: HouseId;
    color?: TeamColorId;
    team?: TeamId;
  }) => void;
}

export const PreGameLobbyModal: React.FC<PreGameLobbyProps> = ({
  settings,
  onUpdateSettings,
  onSelectGameModePreset,
  savedMatch,
  onStartMatch,
  onResumeSavedMatch,
  onOpenHowToPlay,
  isFullscreen,
  onToggleFullscreen,
  mpRole,
  mpStatus,
  mpRoomCode,
  mpPeers,
  mpLocalSlotIndex,
  mpChat,
  mpError,
  mpPlayerName,
  mpJoinCode,
  onMpPlayerNameChange,
  onMpJoinCodeChange,
  onMpHostRoom,
  onMpJoinRoom,
  onMpLeaveRoom,
  onMpSendChat,
  onMpClientSlotUpdate,
}) => {
  const [copiedNotice, setCopiedNotice] = useState(false);
  const [chatDraft, setChatDraft] = useState('');
  const isMpClient = mpRole === 'client';
  const isMpHost = mpRole === 'host';
  const slots = settings.slots;
  const formatInfo = computeMatchFormatInfo(slots, settings.gameMode);
  const playerHouse: HouseId = slots[mpLocalSlotIndex]?.house ?? slots[0]?.house ?? 'veridia';

  const startEraNum: EraIndex =
    settings.startingEra === 'max_sovereign' ? 3 : settings.startingEra;

  const commitSlots = (nextSlots: LobbySlot[]) => {
    if (isMpClient) return;
    const normalized = nextSlots.map((s, idx) => ({
      ...s,
      id: idx,
      isHuman: idx === 0 ? true : Boolean(s.isHuman),
    }));
    onUpdateSettings({
      slots: normalized,
      playerColor: normalized[0]?.color ?? 'teal',
      aiColor: normalized[1]?.color ?? 'amber',
    });
  };

  const handleCopyInvite = () => {
    const link = buildInviteUrl(mpRoomCode);
    if (navigator.clipboard && navigator.clipboard.writeText) {
      void navigator.clipboard.writeText(link).catch(() => {});
    }
    setCopiedNotice(true);
    window.setTimeout(() => setCopiedNotice(false), 2000);
  };

  const handleChatSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatDraft.trim()) return;
    onMpSendChat(chatDraft);
    setChatDraft('');
  };

  const handleApplyFormatPreset = (preset: FormatPresetId) => {
    commitSlots(createSlotsForPreset(preset, slots));
  };

  const handleAddAiSlot = () => {
    if (slots.length >= 6) return;
    const usedColors = new Set(slots.map((s) => s.color));
    const nextColor: TeamColorId =
      BANNER_COLOR_ORDER.find((c) => !usedColors.has(c)) ??
      BANNER_COLOR_ORDER[slots.length % BANNER_COLOR_ORDER.length];
    const usedHouses = new Set(slots.map((s) => s.house));
    const nextHouse: HouseId =
      HOUSE_ORDER.find((h) => !usedHouses.has(h)) ??
      HOUSE_ORDER[slots.length % HOUSE_ORDER.length];
    const allFfa = slots.every((s) => s.team === 'FFA');
    const t1Count = slots.filter((s) => s.team === 1).length;
    const t2Count = slots.filter((s) => s.team === 2).length;
    const nextTeam: TeamId = allFfa ? 'FFA' : t1Count <= t2Count ? 1 : 2;
    const baseDiff: SlotDifficulty =
      slots.find((s) => !s.isHuman)?.difficulty ?? 'moderate';

    commitSlots([
      ...slots,
      {
        id: slots.length,
        isHuman: false,
        house: nextHouse,
        team: nextTeam,
        color: nextColor,
        difficulty: baseDiff,
      },
    ]);
  };

  const handleRemoveAiSlot = (idx: number) => {
    if (idx === 0 || slots.length <= 2) return;
    commitSlots(slots.filter((_, i) => i !== idx));
  };

  const handleSlotHouseChange = (idx: number, house: HouseId) => {
    if (isMpClient) {
      if (idx === mpLocalSlotIndex) onMpClientSlotUpdate({house});
      return;
    }
    commitSlots(slots.map((s, i) => (i === idx ? {...s, house} : s)));
  };

  const handleSlotTeamChange = (idx: number, team: TeamId) => {
    if (isMpClient) {
      if (idx === mpLocalSlotIndex) onMpClientSlotUpdate({team});
      return;
    }
    commitSlots(slots.map((s, i) => (i === idx ? {...s, team} : s)));
  };

  const handleSlotDifficultyChange = (idx: number, difficulty: SlotDifficulty) => {
    if (isMpClient) return;
    commitSlots(slots.map((s, i) => (i === idx ? {...s, difficulty} : s)));
  };

  // Automatically prevent duplicate banner colors by cleanly swapping with any slot currently holding targetColor!
  const handleSlotColorChange = (idx: number, targetColor: TeamColorId) => {
    if (isMpClient) {
      if (idx === mpLocalSlotIndex) onMpClientSlotUpdate({color: targetColor});
      return;
    }
    const currentSlot = slots[idx];
    if (!currentSlot || currentSlot.color === targetColor) return;
    const oldColor = currentSlot.color;
    const swapIdx = slots.findIndex((s, i) => i !== idx && s.color === targetColor);
    const next = slots.map((s, i) => {
      if (i === idx) return {...s, color: targetColor};
      if (i === swapIdx) return {...s, color: oldColor};
      return s;
    });
    commitSlots(next);
  };

  const handleStartingEraChange = (val: StartingEraOption) => {
    const num: EraIndex = val === 'max_sovereign' ? 3 : val;
    const nextEnd: EraIndex =
      settings.endingEraCap < num ? num : settings.endingEraCap;
    onUpdateSettings({startingEra: val, endingEraCap: nextEnd});
  };

  const handleEndingEraChange = (val: EraIndex) => {
    const clamped: EraIndex = val < startEraNum ? startEraNum : val;
    onUpdateSettings({endingEraCap: clamped});
  };

  const matchesPreset = (preset: FormatPresetId): boolean => {
    if (preset === '1v1') {
      return slots.length === 2 && slots[0].team === 1 && slots[1].team === 2;
    }
    if (preset === '2v2') {
      return (
        slots.length === 4 &&
        slots[0].team === 1 &&
        slots[1].team === 1 &&
        slots[2].team === 2 &&
        slots[3].team === 2
      );
    }
    if (preset === '3v3') {
      return (
        slots.length === 6 &&
        slots[0].team === 1 &&
        slots[1].team === 1 &&
        slots[2].team === 1 &&
        slots[3].team === 2 &&
        slots[4].team === 2 &&
        slots[5].team === 2
      );
    }
    if (preset === '4p_ffa') {
      return slots.length === 4 && slots.every((s) => s.team === 'FFA');
    }
    return slots.length === 6 && slots.every((s) => s.team === 'FFA');
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Sovereign Vale Skirmish Setup"
      data-overlay-container=""
      data-playground-modal="true"
      style={{touchAction: 'pan-y'}}
      className="absolute inset-0 z-40 bg-black/75 overflow-y-auto">
      <div className="min-h-full flex flex-col items-center p-2 sm:p-4">
        <div
          style={{touchAction: 'pan-y'}}
          className="m-auto w-full max-w-5xl max-h-[calc(100dvh-16px)] overflow-y-auto flex flex-col bg-[#111827] border-2 border-[#B48A3E] rounded-xl p-3 sm:p-4 [@media(max-height:450px)]:p-2.5 gap-2.5 [@media(max-height:450px)]:gap-1.5 shadow-2xl">
          {/* Header + Primary Dynamic Action Bar (always visible above scroll fold on 800x360!) */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-[#B48A3E]/50">
            <div className="min-w-0">
              <h1
                className="text-xl sm:text-2xl [@media(max-height:450px)]:text-lg leading-tight font-black tracking-wider text-[#F5E6C8]"
                style={{fontFamily: THEME.fontDisplay}}>
                SOVEREIGN VALE
              </h1>
              <p className="text-[10px] sm:text-xs text-slate-300 line-clamp-1 [@media(max-height:450px)]:hidden">
                Configure 2–6 Highland factions, team alliances, battlefield maps &amp; victory rules.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 shrink-0">
              <button
                onClick={onStartMatch}
                disabled={!formatInfo.isValid || isMpClient}
                autoFocus
                data-testid="start-button"
                title={
                  isMpClient
                    ? 'Waiting for Host to start the match'
                    : formatInfo.invalidReason ?? formatInfo.playButtonLabel
                }
                className={`min-h-[44px] sm:min-h-[48px] px-4 py-2 rounded-lg font-black text-xs sm:text-sm tracking-wide transition-colors flex items-center justify-center gap-1.5 shadow-lg ${
                  formatInfo.isValid && !isMpClient
                    ? 'bg-[#14B8A6] hover:bg-[#2DD4BF] text-slate-950'
                    : 'bg-slate-700 text-slate-300 cursor-not-allowed'
                }`}>
                <Play size={16} />
                {isMpClient
                  ? 'Waiting for Host...'
                  : isMpHost
                    ? `Launch Online (${formatInfo.formatLabel})`
                    : formatInfo.playButtonLabel}
              </button>
              {savedMatch && (
                <button
                  onClick={onResumeSavedMatch}
                  className="min-h-[44px] sm:min-h-[48px] bg-[#B48A3E] hover:bg-[#CA9A45] text-slate-950 px-3 py-1.5 rounded-lg font-black text-xs flex flex-col items-start justify-center leading-tight shadow-md transition-colors">
                  <span className="flex items-center gap-1">
                    <RotateCw size={13} />
                    RESUME SAVED
                  </span>
                  <span className="text-[9px] font-semibold text-slate-900">
                    {savedMatch.formatLabel} · {MAP_DEFS[savedMatch.mapType].shortName} ({savedMatch.mapWidth}×{savedMatch.mapHeight}) ·{' '}
                    {formatTime(savedMatch.elapsedTime)}
                  </span>
                </button>
              )}
              <button
                type="button"
                onClick={onOpenHowToPlay}
                className="min-h-[44px] sm:min-h-[48px] bg-[#1E293B] hover:bg-[#334155] border border-[#B48A3E]/70 text-[#F5E6C8] px-3 py-2 rounded-lg font-bold text-xs transition-colors flex items-center justify-center gap-1.5">
                <HelpCircle size={15} />
                <span className="max-[400px]:hidden">Manual</span>
              </button>
              <button
                type="button"
                onClick={onToggleFullscreen}
                aria-label={isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'}
                title={isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'}
                className={`min-w-[44px] min-h-[44px] sm:min-h-[48px] px-2.5 py-2 rounded-lg border font-bold text-xs transition-colors flex items-center justify-center gap-1.5 active:scale-95 ${
                  isFullscreen
                    ? 'bg-[#B48A3E] border-[#FEF08A] text-slate-950'
                    : 'bg-[#1E293B] hover:bg-[#334155] border-[#B48A3E]/70 text-[#FDE68A]'
                }`}>
                <FullscreenIcon active={isFullscreen} size={16} />
                <span className="hidden sm:inline">
                  {isFullscreen ? 'Exit' : 'Full'}
                </span>
              </button>
            </div>
          </div>

          {!formatInfo.isValid && formatInfo.invalidReason && (
            <div className="w-full px-3 py-1.5 rounded-lg bg-amber-950/75 border border-amber-400/80 text-amber-200 text-xs font-bold text-center">
              {formatInfo.invalidReason}
            </div>
          )}

          {/* ONLINE MULTIPLAYER (WEBRTC P2P — ZERO SERVER NEEDED) */}
          <div className="w-full flex flex-col gap-2 bg-[#0F172A]/90 border border-[#14B8A6]/55 rounded-lg p-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1.5 text-[10px] uppercase tracking-widest text-[#5EEAD4] font-black">
                  <span
                    className={`w-2 h-2 rounded-full ${
                      mpStatus === 'hosting' || mpStatus === 'connected'
                        ? 'bg-emerald-400 animate-pulse'
                        : mpStatus === 'connecting'
                          ? 'bg-amber-400 animate-pulse'
                          : mpStatus === 'error'
                            ? 'bg-rose-500'
                            : 'bg-slate-500'
                    }`}
                  />
                  Online Multiplayer (P2P)
                </span>
                {mpRole !== 'offline' && mpRoomCode && (
                  <span className="px-2 py-0.5 rounded bg-[#162032] border border-[#EAB308]/70 text-[#FDE047] font-mono text-xs font-black tracking-widest">
                    ROOM: {mpRoomCode}
                  </span>
                )}
                {mpRole !== 'offline' && (
                  <span className="text-[10px] text-slate-300 font-semibold">
                    {mpPeers.length} Human{mpPeers.length === 1 ? '' : 's'} Connected
                  </span>
                )}
              </div>

              {mpRole === 'offline' ? (
                <div className="flex flex-wrap items-center gap-1.5">
                  <input
                    type="text"
                    value={mpPlayerName}
                    onChange={(e) => onMpPlayerNameChange(e.target.value)}
                    placeholder="Your Name"
                    maxLength={18}
                    aria-label="Player Display Name"
                    className="w-28 sm:w-32 min-h-[34px] rounded bg-[#162032] border border-slate-600 text-[#F5E6C8] text-xs font-semibold px-2 focus:outline-none focus:border-[#5EEAD4]"
                  />
                  <button
                    type="button"
                    onClick={onMpHostRoom}
                    disabled={mpStatus === 'connecting'}
                    className="min-h-[34px] px-3 py-1 rounded-lg bg-[#14B8A6]/25 hover:bg-[#14B8A6]/40 border border-[#5EEAD4] text-[#5EEAD4] text-xs font-black transition-colors">
                    {mpStatus === 'connecting' ? 'Opening...' : 'Host Online Room'}
                  </button>
                  <div className="flex items-center gap-1">
                    <input
                      type="text"
                      value={mpJoinCode}
                      onChange={(e) => onMpJoinCodeChange(e.target.value.toUpperCase())}
                      placeholder="Room Code"
                      maxLength={8}
                      aria-label="Room Code to Join"
                      className="w-24 sm:w-28 min-h-[34px] rounded bg-[#162032] border border-[#B48A3E]/70 text-[#FDE047] font-mono uppercase text-xs font-bold px-2 focus:outline-none focus:border-[#FDE047]"
                    />
                    <button
                      type="button"
                      onClick={onMpJoinRoom}
                      disabled={mpStatus === 'connecting' || mpJoinCode.trim().length < 4}
                      className="min-h-[34px] px-3 py-1 rounded-lg bg-[#B48A3E] hover:bg-[#CA9A45] disabled:bg-slate-700 disabled:text-slate-400 text-slate-950 text-xs font-black transition-colors">
                      Join
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex flex-wrap items-center gap-1.5">
                  {isMpHost && (
                    <button
                      type="button"
                      onClick={handleCopyInvite}
                      className="min-h-[32px] px-2.5 py-1 rounded-lg bg-[#B48A3E] hover:bg-[#CA9A45] text-slate-950 text-xs font-black transition-colors">
                      {copiedNotice ? 'Copied!' : 'Copy Invite Link'}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={onMpLeaveRoom}
                    className="min-h-[32px] px-2.5 py-1 rounded-lg bg-[#2D1619] hover:bg-red-900/70 border border-red-600/70 text-red-200 text-xs font-bold transition-colors">
                    {isMpHost ? 'Close Room' : 'Leave Room'}
                  </button>
                </div>
              )}
            </div>

            {mpError && (
              <div className="text-[11px] font-bold text-rose-300 bg-rose-950/60 border border-rose-500/50 rounded px-2.5 py-1">
                {mpError}
              </div>
            )}

            {mpRole !== 'offline' && (
              <div className="flex flex-col gap-1.5 pt-1 border-t border-slate-700/60">
                <div className="max-h-20 overflow-y-auto flex flex-col gap-0.5 text-[11px] bg-[#0B111C] rounded px-2 py-1 border border-slate-800">
                  {mpChat.length === 0 ? (
                    <span className="text-slate-500 italic">Lobby chat ready — say hello!</span>
                  ) : (
                    mpChat.slice(-6).map((c) => (
                      <div key={c.id} className="leading-snug">
                        <span className="font-bold" style={{color: c.color}}>
                          {c.sender}:
                        </span>{' '}
                        <span className="text-slate-200">{c.text}</span>
                      </div>
                    ))
                  )}
                </div>
                <form onSubmit={handleChatSubmit} className="flex items-center gap-1.5">
                  <input
                    type="text"
                    value={chatDraft}
                    onChange={(e) => setChatDraft(e.target.value)}
                    placeholder="Type a message to the lobby..."
                    maxLength={180}
                    className="flex-1 min-h-[30px] rounded bg-[#162032] border border-slate-700 text-[#F5E6C8] text-xs px-2 focus:outline-none focus:border-[#5EEAD4]"
                  />
                  <button
                    type="submit"
                    className="min-h-[30px] px-3 rounded bg-[#1E293B] hover:bg-[#334155] border border-[#B48A3E]/60 text-[#FDE68A] text-xs font-bold">
                    Send
                  </button>
                </form>
              </div>
            )}
          </div>

          {/* MULTI-FACTION SLOTS TABLE (2 TO 6 SLOTS) + QUICK FORMAT PRESETS */}
          <div className="w-full flex flex-col gap-2 bg-[#0F172A]/80 border border-[#B48A3E]/50 rounded-lg p-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[10px] uppercase tracking-widest text-[#B48A3E] font-bold">
                  Factions ({slots.length}/6)
                </span>
                <div className="flex flex-wrap items-center gap-1">
                  {FORMAT_PRESETS.map((preset) => {
                    const active = matchesPreset(preset.id);
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => handleApplyFormatPreset(preset.id)}
                        className={`min-h-[30px] px-2 py-0.5 rounded border text-[10px] font-bold transition-colors ${
                          active
                            ? 'bg-[#B48A3E] border-[#FEF08A] text-slate-950'
                            : 'bg-[#162032] border-slate-700 text-slate-200 hover:border-[#B48A3E]'
                        }`}>
                        {preset.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => onUpdateSettings({lockTeams: !settings.lockTeams})}
                  className={`min-h-[30px] px-2 py-0.5 rounded border text-[10px] font-bold ${
                    settings.lockTeams
                      ? 'bg-[#14B8A6]/20 border-[#5EEAD4] text-[#5EEAD4]'
                      : 'bg-[#162032] border-slate-600 text-slate-300'
                  }`}>
                  Lock Teams: {settings.lockTeams ? 'On' : 'Off'}
                </button>
                <button
                  type="button"
                  onClick={handleAddAiSlot}
                  disabled={slots.length >= 6}
                  className={`min-h-[32px] px-2.5 py-1 rounded-lg border text-[10px] sm:text-xs font-bold transition-colors ${
                    slots.length < 6
                      ? 'bg-[#14B8A6]/25 hover:bg-[#14B8A6]/40 border-[#5EEAD4] text-[#5EEAD4]'
                      : 'bg-slate-800 border-slate-700 text-slate-500 cursor-not-allowed'
                  }`}>
                  + Add AI Player
                </button>
              </div>
            </div>

            {/* Responsive Touch-Friendly Slots Rows */}
            <div className="flex flex-col gap-1.5">
              {slots.map((slot, idx) => {
                const colDef = TEAM_COLOR_DEFS[slot.color];
                const isMySlot = idx === mpLocalSlotIndex;
                const canEditThisSlot = !isMpClient || isMySlot;
                const slotLabel = slot.isHuman
                  ? slot.playerName || (idx === 0 ? 'You' : `Player ${idx + 1}`)
                  : `AI ${idx}`;
                return (
                  <div
                    key={idx}
                    className={`flex flex-wrap lg:flex-nowrap items-center gap-1.5 bg-[#162032] border rounded-lg px-2 py-1.5 ${
                      isMySlot && mpRole !== 'offline' ? 'ring-1 ring-[#5EEAD4]' : ''
                    }`}
                    style={{borderColor: `${colDef.primary}70`}}>
                    {/* Slot Identity + Crest */}
                    <div className="flex items-center gap-1.5 min-w-[92px] shrink-0">
                      <span
                        className="w-2.5 h-6 rounded-full shrink-0"
                        style={{backgroundColor: colDef.primary}}
                      />
                      <HouseCrest house={slot.house} size={20} />
                      <span
                        className="text-xs font-black whitespace-nowrap truncate max-w-[95px]"
                        style={{color: slot.isHuman ? colDef.light : '#F5E6C8'}}
                        title={slotLabel}>
                        {slotLabel}
                      </span>
                    </div>

                    {/* House Selector with Regional Architecture Style Label */}
                    <div className="flex-1 min-w-[150px] flex items-center gap-1.5">
                      <select
                        aria-label={`Slot ${idx + 1} House`}
                        disabled={!canEditThisSlot}
                        value={slot.house}
                        onChange={(e) =>
                          handleSlotHouseChange(idx, e.target.value as HouseId)
                        }
                        className="flex-1 min-w-[116px] min-h-[34px] rounded bg-[#0F172A] border border-slate-600 disabled:opacity-60 text-[#F5E6C8] text-xs font-semibold px-2">
                        {HOUSE_ORDER.map((hid) => (
                          <option key={hid} value={hid}>
                            {HOUSE_DEFS[hid].name} ({ARCH_SET_DEFS[HOUSE_DEFS[hid].archSet].shortName})
                          </option>
                        ))}
                      </select>
                      {(() => {
                        const arch = ARCH_SET_DEFS[HOUSE_DEFS[slot.house].archSet];
                        return (
                          <span
                            title={`Architecture Style: ${arch.name}`}
                            style={{
                              backgroundColor: arch.badgeBg,
                              borderColor: arch.badgeBorder,
                              color: arch.badgeText,
                            }}
                            className="hidden sm:inline-flex items-center px-1.5 py-0.5 rounded border text-[9px] font-bold whitespace-nowrap shrink-0">
                            {arch.shortName}
                          </span>
                        );
                      })()}
                    </div>

                    {/* Team Selector */}
                    <select
                      aria-label={`Slot ${idx + 1} Team`}
                      disabled={!canEditThisSlot}
                      value={String(slot.team)}
                      onChange={(e) => {
                        const raw = e.target.value;
                        handleSlotTeamChange(
                          idx,
                          raw === 'FFA' ? 'FFA' : (Number(raw) as TeamId),
                        );
                      }}
                      className="min-w-[82px] min-h-[34px] rounded bg-[#0F172A] border border-[#B48A3E]/60 disabled:opacity-60 text-[#FDE68A] text-xs font-bold px-2">
                      {TEAM_OPTIONS.map((t) => (
                        <option key={String(t)} value={String(t)}>
                          {t === 'FFA' ? 'FFA' : `Team ${t}`}
                        </option>
                      ))}
                    </select>

                    {/* AI Difficulty (or Human badge) */}
                    {slot.isHuman ? (
                      <div className="min-w-[88px] min-h-[34px] rounded bg-[#0F172A]/70 border border-[#14B8A6]/40 text-[#5EEAD4] text-[10px] font-bold px-2 flex items-center justify-center uppercase tracking-wider">
                        {mpRole === 'offline'
                          ? 'Commander'
                          : idx === 0
                            ? 'Host'
                            : isMySlot
                              ? 'You'
                              : 'Human'}
                      </div>
                    ) : (
                      <select
                        aria-label={`Slot ${idx + 1} AI Difficulty`}
                        disabled={isMpClient}
                        value={slot.difficulty}
                        onChange={(e) =>
                          handleSlotDifficultyChange(
                            idx,
                            e.target.value as SlotDifficulty,
                          )
                        }
                        className="min-w-[88px] min-h-[34px] rounded bg-[#0F172A] border border-slate-600 disabled:opacity-60 text-slate-200 text-xs font-semibold px-2">
                        <option value="easy">Easy</option>
                        <option value="moderate">Moderate</option>
                        <option value="hard">Hard</option>
                      </select>
                    )}

                    {/* 6 Unique Banner Color Swatches (auto-swaps with any slot holding that color!) */}
                    <div className="flex items-center gap-1 bg-[#0F172A]/80 border border-slate-700 rounded px-1.5 py-1 shrink-0">
                      {BANNER_COLOR_ORDER.map((cid) => {
                        const c = TEAM_COLOR_DEFS[cid];
                        const active = slot.color === cid;
                        return (
                          <button
                            key={cid}
                            type="button"
                            disabled={!canEditThisSlot}
                            title={`${c.name} Banner (auto-swaps if in use)`}
                            onClick={() => handleSlotColorChange(idx, cid)}
                            className={`w-5 h-5 rounded-full border-2 transition-transform disabled:cursor-not-allowed ${
                              active
                                ? 'border-white scale-110 ring-1 ring-white/60'
                                : 'border-slate-900 opacity-65 hover:opacity-100'
                            }`}
                            style={{backgroundColor: c.primary}}
                          />
                        );
                      })}
                    </div>

                    {/* Remove Button (for AI slots when >2 total slots) */}
                    {!isMpClient && !slot.isHuman && slots.length > 2 ? (
                      <button
                        type="button"
                        onClick={() => handleRemoveAiSlot(idx)}
                        title={`Remove AI ${idx}`}
                        className="min-w-[34px] min-h-[34px] px-2 rounded bg-[#2D1619] hover:bg-red-900/70 border border-red-700/70 text-red-200 text-[10px] font-bold flex items-center justify-center shrink-0">
                        Remove
                      </button>
                    ) : (
                      <div className="w-[54px] shrink-0 hidden lg:block" />
                    )}
                  </div>
                );
              })}
            </div>

            {/* Active Player House Bonus & Regional Architecture Summary Strip */}
            <div className="bg-[#162032] border border-[#B48A3E]/40 rounded px-2.5 py-1.5 text-[10px] text-slate-200 flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
              <span className="font-bold text-[#5EEAD4]">
                Your House — {HOUSE_DEFS[playerHouse].name}
              </span>
              {(() => {
                const arch = ARCH_SET_DEFS[HOUSE_DEFS[playerHouse].archSet];
                return (
                  <span
                    style={{
                      backgroundColor: arch.badgeBg,
                      borderColor: arch.badgeBorder,
                      color: arch.badgeText,
                    }}
                    className="px-1.5 py-0.5 rounded border text-[9px] font-bold whitespace-nowrap">
                    Architecture: {arch.name}
                  </span>
                );
              })()}
              <span>
                {HOUSE_DEFS[playerHouse].bonuses[0]} &amp; {HOUSE_DEFS[playerHouse].bonuses[1]}.{' '}
                <span className="text-amber-200 font-semibold">
                  {HOUSE_DEFS[playerHouse].uniqueUnitSummary}
                </span>
              </span>
            </div>
          </div>

          {/* TWO-COLUMN SKIRMISH CONFIGURATION GRID */}
          <div className="w-full grid grid-cols-1 md:grid-cols-2 gap-3">
            {/* LEFT COLUMN: GAME MODE, MAP & MAP SIZE */}
            <div className="flex flex-col gap-2.5 bg-[#0F172A]/70 border border-slate-700/80 rounded-lg p-2.5">
              {/* Game Mode Presets */}
              <div className="flex flex-col gap-1">
                <div className="flex items-center justify-between text-[10px]">
                  <span className="uppercase tracking-widest text-[#B48A3E] font-bold">
                    Game Mode Preset
                  </span>
                  <span className="text-[#FDE68A] font-semibold">
                    {GAME_MODE_DEFS[settings.gameMode].name}
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-1">
                  {GAME_MODE_ORDER.map((gmId) => {
                    const gm = GAME_MODE_DEFS[gmId];
                    const active = settings.gameMode === gmId;
                    return (
                      <button
                        key={gmId}
                        onClick={() => onSelectGameModePreset(gmId)}
                        className={`min-h-[38px] px-1.5 py-1 rounded-lg border text-center flex flex-col items-center justify-center transition-colors ${
                          active
                            ? 'bg-[#B48A3E] border-[#FEF08A] text-slate-950 font-black'
                            : 'bg-[#162032] border-slate-700 text-slate-200 hover:border-[#B48A3E]'
                        }`}>
                        <span className="text-[10px] font-bold leading-tight truncate w-full">
                          {gm.shortName}
                        </span>
                        <span
                          className={`text-[8px] leading-none truncate w-full ${
                            active ? 'text-slate-900 font-semibold' : 'text-slate-400'
                          }`}>
                          {gm.tag}
                        </span>
                      </button>
                    );
                  })}
                </div>
                <div className="text-[10px] text-slate-300 bg-[#162032] border border-slate-700/70 rounded px-2 py-1">
                  {GAME_MODE_DEFS[settings.gameMode].description}
                </div>
              </div>

              {/* Battlefield Map */}
              <div className="flex flex-col gap-1">
                <div className="flex items-center justify-between text-[10px]">
                  <span className="uppercase tracking-widest text-[#B48A3E] font-bold">
                    Battlefield Map
                  </span>
                  <span className="text-[#5EEAD4] font-semibold">
                    {MAP_DEFS[settings.mapType].name} · {MAP_DEFS[settings.mapType].tag}
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-1">
                  {MAP_ORDER.map((mid) => {
                    const mDef = MAP_DEFS[mid];
                    const active = settings.mapType === mid;
                    return (
                      <button
                        key={mid}
                        onClick={() => onUpdateSettings({mapType: mid})}
                        className={`min-h-[36px] px-1.5 py-1 rounded-lg border text-center flex flex-col items-center justify-center transition-colors ${
                          active
                            ? 'bg-[#B48A3E]/30 border-[#FDE68A] text-[#FEF3C7]'
                            : 'bg-[#162032] border-slate-700 text-slate-300 hover:border-[#B48A3E]'
                        }`}>
                        <span className="text-[10px] font-bold leading-tight truncate w-full">
                          {mDef.shortName}
                        </span>
                        <span className="text-[8px] text-slate-400 leading-none truncate w-full">
                          {mDef.tag}
                        </span>
                      </button>
                    );
                  })}
                </div>
                <div className="text-[10px] text-slate-300 bg-[#162032] border border-slate-700/70 rounded px-2 py-1">
                  {MAP_DEFS[settings.mapType].description}
                </div>
              </div>

              {/* Map Size Presets (80×80 to 320×320 + Custom 64–400, step 16) */}
              <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between text-[10px] gap-1">
                  <span className="uppercase tracking-widest text-[#B48A3E] font-bold">
                    Map Size
                  </span>
                  <span className="text-[#5EEAD4] font-bold truncate">
                    {MAP_SIZE_PRESETS[settings.mapSizePreset].name} • {settings.mapWidth}×{settings.mapHeight}
                  </span>
                </div>
                <div className="grid grid-cols-4 gap-1">
                  {MAP_SIZE_PRESET_ORDER.map((presetId: MapSizePresetId) => {
                    const def = MAP_SIZE_PRESETS[presetId];
                    const active = settings.mapSizePreset === presetId;
                    const tileSub =
                      presetId === 'custom'
                        ? `${settings.customMapWidth}×${settings.customMapHeight}`
                        : def.tag;
                    return (
                      <button
                        key={presetId}
                        type="button"
                        onClick={() => {
                          if (presetId === 'custom') {
                            onUpdateSettings({
                              mapSizePreset: 'custom',
                              mapWidth: settings.customMapWidth,
                              mapHeight: settings.customMapHeight,
                            });
                          } else {
                            onUpdateSettings({
                              mapSizePreset: presetId,
                              mapWidth: def.width,
                              mapHeight: def.height,
                            });
                          }
                        }}
                        className={`min-h-[38px] px-1 py-1 rounded-lg border text-center flex flex-col items-center justify-center transition-colors ${
                          active
                            ? 'bg-[#14B8A6]/25 border-[#5EEAD4] text-white'
                            : 'bg-[#162032] border-slate-700 text-slate-300 hover:border-[#B48A3E]'
                        }`}>
                        <span className="text-[10px] font-bold leading-tight truncate w-full">
                          {def.name}
                        </span>
                        <span className="text-[8px] text-slate-300 leading-none">
                          {tileSub}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {settings.mapSizePreset === 'custom' && (
                  <div className="bg-[#162032] border border-[#5EEAD4]/60 rounded-lg p-2 flex flex-col gap-1.5">
                    <div className="flex items-center justify-between text-[10px]">
                      <span className="font-bold text-[#FDE68A]">
                        Custom Grid (64–400)
                      </span>
                      <span className="font-mono font-bold text-[#5EEAD4]">
                        {settings.customMapWidth} × {settings.customMapHeight} ({(settings.customMapWidth * settings.customMapHeight).toLocaleString()} tiles)
                      </span>
                    </div>
                    <div className="flex items-center gap-2 text-[10px]">
                      <span className="w-11 text-slate-300 font-semibold">Width</span>
                      <input
                        type="range"
                        aria-label="Custom Map Width"
                        min={MAP_SIZE_MIN}
                        max={MAP_SIZE_MAX}
                        step={MAP_SIZE_STEP}
                        value={settings.customMapWidth}
                        onChange={(e) => {
                          const w = clampCustomMapDim(Number(e.target.value));
                          onUpdateSettings({
                            mapSizePreset: 'custom',
                            customMapWidth: w,
                            mapWidth: w,
                            mapHeight: settings.customMapHeight,
                          });
                        }}
                        className="flex-1 accent-[#14B8A6]"
                      />
                      <span className="w-8 text-right font-mono font-bold text-[#F5E6C8]">
                        {settings.customMapWidth}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 text-[10px]">
                      <span className="w-11 text-slate-300 font-semibold">Height</span>
                      <input
                        type="range"
                        aria-label="Custom Map Height"
                        min={MAP_SIZE_MIN}
                        max={MAP_SIZE_MAX}
                        step={MAP_SIZE_STEP}
                        value={settings.customMapHeight}
                        onChange={(e) => {
                          const h = clampCustomMapDim(Number(e.target.value));
                          onUpdateSettings({
                            mapSizePreset: 'custom',
                            customMapHeight: h,
                            mapWidth: settings.customMapWidth,
                            mapHeight: h,
                          });
                        }}
                        className="flex-1 accent-[#EAB308]"
                      />
                      <span className="w-8 text-right font-mono font-bold text-[#F5E6C8]">
                        {settings.customMapHeight}
                      </span>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* RIGHT COLUMN: REVEAL, RESOURCES, ERAS, POP, SPEED, VICTORY, TREATY & MODIFIERS */}
            <div className="flex flex-col gap-2.5 bg-[#0F172A]/70 border border-slate-700/80 rounded-lg p-2.5">
              {/* Reveal Map (3 modes) */}
              <div className="flex flex-col gap-1">
                <span className="text-[10px] uppercase tracking-widest text-[#B48A3E] font-bold">
                  Reveal Map
                </span>
                <div className="grid grid-cols-3 gap-1">
                  {(
                    [
                      ['normal', 'Normal', 'Shroud + Fog'],
                      ['explored', 'Explored', 'Terrain Visible'],
                      ['all_visible', 'All Visible', 'No Fog of War'],
                    ] as Array<[RevealMapMode, string, string]>
                  ).map(([mode, label, sub]) => {
                    const active = settings.revealMode === mode;
                    return (
                      <button
                        key={mode}
                        onClick={() => onUpdateSettings({revealMode: mode})}
                        className={`min-h-[38px] px-1.5 py-1 rounded-lg border text-center flex flex-col items-center justify-center ${
                          active
                            ? 'bg-[#14B8A6]/25 border-[#5EEAD4] text-white'
                            : 'bg-[#162032] border-slate-700 text-slate-300 hover:border-[#B48A3E]'
                        }`}>
                        <span className="text-[10px] font-bold">{label}</span>
                        <span className="text-[8px] text-slate-400">{sub}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Starting Resources */}
              <div className="flex flex-col gap-1">
                <div className="flex items-center justify-between text-[10px]">
                  <span className="uppercase tracking-widest text-[#B48A3E] font-bold">
                    Starting Resources
                  </span>
                  <span className="text-amber-200 font-semibold">
                    {STARTING_RESOURCES_DEFS[settings.startingResources].summary}
                  </span>
                </div>
                <div className="grid grid-cols-5 gap-1">
                  {(
                    [
                      'standard',
                      'medium',
                      'high',
                      'total_war',
                      'infinite',
                    ] as StartingResourcesPreset[]
                  ).map((preset) => {
                    const active = settings.startingResources === preset;
                    return (
                      <button
                        key={preset}
                        onClick={() =>
                          onUpdateSettings({startingResources: preset})
                        }
                        className={`min-h-[34px] px-1 rounded-lg border text-[9px] sm:text-[10px] font-bold truncate ${
                          active
                            ? 'bg-[#B48A3E] border-[#FDE68A] text-slate-950'
                            : 'bg-[#162032] border-slate-700 text-slate-300 hover:border-[#B48A3E]'
                        }`}>
                        {STARTING_RESOURCES_DEFS[preset].name}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Starting Era & Ending Era Cap */}
              <div className="grid grid-cols-2 gap-2">
                <div className="flex flex-col gap-1">
                  <span className="text-[10px] uppercase tracking-widest text-[#B48A3E] font-bold">
                    Starting Era
                  </span>
                  <select
                    value={String(settings.startingEra)}
                    onChange={(e) => {
                      const raw = e.target.value;
                      handleStartingEraChange(
                        raw === 'max_sovereign'
                          ? 'max_sovereign'
                          : (Number(raw) as EraIndex),
                      );
                    }}
                    className="min-h-[36px] rounded-lg bg-[#162032] border border-slate-600 text-[#F5E6C8] text-xs font-semibold px-2">
                    <option value="0">Settlement Era (I)</option>
                    <option value="1">Frontier Era (II)</option>
                    <option value="2">Bastion Era (III)</option>
                    <option value="3">Sovereign Era (IV)</option>
                    <option value="max_sovereign">Max Sovereign (All Tech)</option>
                  </select>
                </div>
                <div className="flex flex-col gap-1">
                  <span className="text-[10px] uppercase tracking-widest text-[#B48A3E] font-bold">
                    Ending Era Cap
                  </span>
                  <select
                    value={String(settings.endingEraCap)}
                    onChange={(e) =>
                      handleEndingEraChange(Number(e.target.value) as EraIndex)
                    }
                    className="min-h-[36px] rounded-lg bg-[#162032] border border-slate-600 text-[#F5E6C8] text-xs font-semibold px-2">
                    {([0, 1, 2, 3] as EraIndex[]).map((eraIdx) => (
                      <option
                        key={eraIdx}
                        value={String(eraIdx)}
                        disabled={eraIdx < startEraNum}>
                        {ERA_DEFS[eraIdx].name} ({ERA_DEFS[eraIdx].roman})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Population Limit & Game Speed */}
              <div className="grid grid-cols-2 gap-2">
                <div className="flex flex-col gap-1">
                  <span className="text-[10px] uppercase tracking-widest text-[#B48A3E] font-bold">
                    Population Limit
                  </span>
                  <div className="grid grid-cols-3 gap-1">
                    {POP_CAP_OPTIONS.map((cap) => (
                      <button
                        key={cap}
                        onClick={() => onUpdateSettings({popCap: cap})}
                        className={`min-h-[32px] rounded border text-[10px] font-bold ${
                          settings.popCap === cap
                            ? 'bg-[#14B8A6] border-[#5EEAD4] text-slate-950'
                            : 'bg-[#162032] border-slate-700 text-slate-300 hover:border-[#B48A3E]'
                        }`}>
                        {cap}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="flex flex-col gap-1">
                  <span className="text-[10px] uppercase tracking-widest text-[#B48A3E] font-bold">
                    Game Speed
                  </span>
                  <div className="grid grid-cols-3 gap-1">
                    {GAME_SPEED_OPTIONS.map((spd: GameSpeedPreset) => (
                      <button
                        key={spd}
                        onClick={() => onUpdateSettings({gameSpeed: spd})}
                        className={`min-h-[32px] px-1 rounded border text-[9px] sm:text-[10px] font-bold leading-tight ${
                          settings.gameSpeed === spd
                            ? 'bg-[#B48A3E] border-[#FDE68A] text-slate-950'
                            : 'bg-[#162032] border-slate-700 text-slate-300 hover:border-[#B48A3E]'
                        }`}>
                        {GAME_SPEED_LABELS[spd]}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Victory Conditions + Time Limit Sub-Selector */}
              <div className="flex flex-col gap-1">
                <span className="text-[10px] uppercase tracking-widest text-[#B48A3E] font-bold">
                  Victory Condition
                </span>
                <div className="grid grid-cols-4 gap-1">
                  {(
                    [
                      'conquest',
                      'standard',
                      'time_limit',
                      'crown_guard',
                    ] as VictoryConditionId[]
                  ).map((vc) => {
                    const active = settings.victoryCondition === vc;
                    return (
                      <button
                        key={vc}
                        onClick={() =>
                          onUpdateSettings({
                            victoryCondition: vc,
                            gameMode:
                              vc === 'crown_guard'
                                ? 'crown_guard'
                                : settings.gameMode === 'crown_guard'
                                  ? 'standard_skirmish'
                                  : settings.gameMode,
                          })
                        }
                        className={`min-h-[34px] px-1 rounded-lg border text-[9px] sm:text-[10px] font-bold truncate ${
                          active
                            ? 'bg-[#B48A3E] border-[#FDE68A] text-slate-950'
                            : 'bg-[#162032] border-slate-700 text-slate-300 hover:border-[#B48A3E]'
                        }`}>
                        {VICTORY_DEFS[vc].shortName}
                      </button>
                    );
                  })}
                </div>
                <div className="flex flex-wrap items-center justify-between gap-1 bg-[#162032] border border-slate-700/80 rounded px-2 py-1 text-[10px] text-slate-300">
                  <span className="flex-1 min-w-[140px]">
                    {VICTORY_DEFS[settings.victoryCondition].description}
                  </span>
                  {settings.victoryCondition === 'time_limit' && (
                    <div className="flex items-center gap-1 shrink-0">
                      {TIME_LIMIT_OPTIONS.map((mins) => (
                        <button
                          key={mins}
                          onClick={() =>
                            onUpdateSettings({timeLimitMinutes: mins})
                          }
                          className={`px-2 py-0.5 rounded border text-[10px] font-bold ${
                            settings.timeLimitMinutes === mins
                              ? 'bg-[#14B8A6] border-[#5EEAD4] text-slate-950'
                              : 'bg-[#0F172A] border-slate-600 text-slate-200'
                          }`}>
                          {mins}m
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Peace Treaty Length */}
              <div className="flex flex-col gap-1">
                <div className="flex items-center justify-between text-[10px]">
                  <span className="uppercase tracking-widest text-[#B48A3E] font-bold">
                    Treaty Length
                  </span>
                  <span className="text-slate-400">
                    {settings.treatyMinutes === 0
                      ? 'Open War from 0:00'
                      : `${settings.treatyMinutes}m peaceful boom`}
                  </span>
                </div>
                <div className="grid grid-cols-4 gap-1">
                  {TREATY_OPTIONS.map((mins) => (
                    <button
                      key={mins}
                      onClick={() => onUpdateSettings({treatyMinutes: mins})}
                      className={`min-h-[34px] rounded-lg border text-[10px] font-bold ${
                        settings.treatyMinutes === mins
                          ? 'bg-[#14B8A6]/25 border-[#5EEAD4] text-[#5EEAD4]'
                          : 'bg-[#162032] border-slate-700 text-slate-300 hover:border-[#B48A3E]'
                      }`}>
                      {mins === 0 ? 'None' : `${mins} min`}
                    </button>
                  ))}
                </div>
              </div>

              {/* Gameplay Modifiers Toggles */}
              <div className="flex flex-col gap-1 pt-1 border-t border-slate-800">
                <span className="text-[10px] uppercase tracking-widest text-[#B48A3E] font-bold">
                  Gameplay Modifiers
                </span>
                <div className="grid grid-cols-3 gap-1.5">
                  <button
                    onClick={() =>
                      onUpdateSettings({allTechs: !settings.allTechs})
                    }
                    className={`min-h-[40px] px-2 py-1 rounded-lg border text-left flex flex-col justify-center ${
                      settings.allTechs
                        ? 'bg-[#14B8A6]/25 border-[#5EEAD4] text-white'
                        : 'bg-[#162032] border-slate-700 text-slate-300 hover:border-[#B48A3E]'
                    }`}>
                    <span className="text-[10px] font-bold">All Techs</span>
                    <span className="text-[8px] text-slate-400">
                      {settings.allTechs ? 'ON · All Uniques' : 'OFF · House Only'}
                    </span>
                  </button>
                  <button
                    onClick={() =>
                      onUpdateSettings({turboMode: !settings.turboMode})
                    }
                    className={`min-h-[40px] px-2 py-1 rounded-lg border text-left flex flex-col justify-center ${
                      settings.turboMode
                        ? 'bg-[#B48A3E]/35 border-[#FDE68A] text-[#FEF08A]'
                        : 'bg-[#162032] border-slate-700 text-slate-300 hover:border-[#B48A3E]'
                    }`}>
                    <span className="text-[10px] font-bold">Turbo Mode</span>
                    <span className="text-[8px] text-slate-400">
                      {settings.turboMode ? 'ON · 2.5× Speed' : 'OFF · Standard'}
                    </span>
                  </button>
                  <button
                    onClick={() =>
                      onUpdateSettings({allowCheats: !settings.allowCheats})
                    }
                    className={`min-h-[40px] px-2 py-1 rounded-lg border text-left flex flex-col justify-center ${
                      settings.allowCheats
                        ? 'bg-purple-600/30 border-purple-300 text-purple-100'
                        : 'bg-[#162032] border-slate-700 text-slate-300 hover:border-[#B48A3E]'
                    }`}>
                    <span className="text-[10px] font-bold">Allow Cheats</span>
                    <span className="text-[8px] text-slate-400">
                      {settings.allowCheats ? 'ON · Console' : 'OFF · Fair Play'}
                    </span>
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* BOTTOM LAUNCH BAR WITH DYNAMIC PLAY BUTTON LABEL */}
          <div className="w-full flex flex-col sm:flex-row items-center justify-between gap-2 pt-2 border-t border-[#B48A3E]/50">
            <div className="text-[11px] text-slate-300 text-center sm:text-left">
              {formatInfo.isValid ? (
                <span>
                  Ready:{' '}
                  <span className="font-bold text-[#FDE68A]">
                    {formatInfo.modeLabel} ({formatInfo.formatLabel})
                  </span>{' '}
                  on{' '}
                  <span className="font-bold text-[#5EEAD4]">
                    {MAP_DEFS[settings.mapType].name}
                  </span>{' '}
                  ({settings.mapWidth}×{settings.mapHeight})
                </span>
              ) : (
                <span className="font-bold text-amber-300">
                  {formatInfo.invalidReason}
                </span>
              )}
            </div>
            <button
              onClick={onStartMatch}
              disabled={!formatInfo.isValid}
              className={`w-full sm:w-auto min-h-[48px] px-6 py-2 rounded-lg font-black text-sm tracking-wide transition-colors flex items-center justify-center gap-2 shadow-lg ${
                formatInfo.isValid
                  ? 'bg-[#14B8A6] hover:bg-[#2DD4BF] text-slate-950'
                  : 'bg-slate-700 text-slate-400 cursor-not-allowed'
              }`}>
              <Play size={17} />
              {formatInfo.playButtonLabel}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// IN-GAME CHEAT CONSOLE (NON-BLOCKING OVERLAY WITH ONE-TAP MOBILE CHIPS)
// ============================================================================

const QUICK_CHEAT_COMMANDS: Array<{
  cmd: string;
  label: string;
  sub: string;
  toggleKey?: 'reveal' | 'fog' | 'swift';
}> = [
  {cmd: 'revealmap', label: 'revealmap', sub: 'Terrain', toggleKey: 'reveal'},
  {cmd: 'clearfog', label: 'clearfog', sub: 'No Fog', toggleKey: 'fog'},
  {cmd: 'swiftbuild', label: 'swiftbuild', sub: 'Instant', toggleKey: 'swift'},
  {cmd: 'feast', label: 'feast', sub: '+1k Food'},
  {cmd: 'timber', label: 'timber', sub: '+1k Wood'},
  {cmd: 'treasury', label: 'treasury', sub: '+1k Gold'},
  {cmd: 'quarry', label: 'quarry', sub: '+1k Stone'},
  {cmd: 'ironchariot', label: 'ironchariot', sub: 'Roadster'},
  {cmd: 'crowntriumph', label: 'crowntriumph', sub: 'Win Now'},
];

interface CheatConsoleProps {
  onExecute: (cmd: string) => {ok: boolean; message: string};
  onClose: () => void;
  revealActive: boolean;
  fogClearActive: boolean;
  swiftBuildActive: boolean;
}

export const CheatConsolePanel: React.FC<CheatConsoleProps> = ({
  onExecute,
  onClose,
  revealActive,
  fogClearActive,
  swiftBuildActive,
}) => {
  const [inputVal, setInputVal] = useState('');
  const [feedback, setFeedback] = useState<{ok: boolean; text: string} | null>(
    null,
  );

  const runCommand = (cmd: string) => {
    const res = onExecute(cmd);
    setFeedback({ok: res.ok, text: res.message});
    setInputVal('');
  };

  return (
    <div className="absolute top-12 left-1/2 -translate-x-1/2 z-30 w-[94%] max-w-md bg-[#0F172A]/95 border-2 border-[#B48A3E] rounded-xl p-3 shadow-2xl text-[#F5E6C8] flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <Sparkles size={15} className="text-[#EAB308]" />
          <span
            className="text-xs font-black tracking-wider uppercase text-[#FDE68A]"
            style={{fontFamily: THEME.fontDisplay}}>
            Sovereign Command Console
          </span>
        </div>
        <button
          onClick={onClose}
          aria-label="Close Cheat Console"
          className="w-8 h-8 rounded bg-[#1E293B] hover:bg-slate-700 border border-slate-600 flex items-center justify-center text-white">
          <X size={15} />
        </button>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          runCommand(inputVal);
        }}
        className="flex items-center gap-1.5">
        <input
          type="text"
          value={inputVal}
          onChange={(e) => setInputVal(e.target.value)}
          placeholder="Type command (e.g. ironchariot, feast)..."
          autoFocus
          className="flex-1 min-w-0 min-h-[38px] px-2.5 py-1 rounded-lg bg-[#162032] border border-[#B48A3E]/70 text-xs text-white placeholder-slate-400 focus:outline-none focus:border-[#5EEAD4]"
        />
        <button
          type="submit"
          className="min-h-[38px] px-3 rounded-lg bg-[#14B8A6] hover:bg-[#2DD4BF] text-slate-950 font-black text-xs shrink-0">
          Run
        </button>
      </form>

      {/* One-Tap Mobile-Friendly Command Chips */}
      <div className="grid grid-cols-3 gap-1">
        {QUICK_CHEAT_COMMANDS.map((item) => {
          const isActive =
            (item.toggleKey === 'reveal' && revealActive) ||
            (item.toggleKey === 'fog' && fogClearActive) ||
            (item.toggleKey === 'swift' && swiftBuildActive);
          return (
            <button
              key={item.cmd}
              type="button"
              onClick={() => runCommand(item.cmd)}
              className={`min-h-[36px] px-1.5 py-1 rounded-lg border text-left flex flex-col justify-center transition-colors active:scale-95 ${
                isActive
                  ? 'bg-[#B48A3E] border-[#FEF08A] text-slate-950'
                  : 'bg-[#162032] hover:bg-[#1E293B] border-slate-700 text-[#F5E6C8]'
              }`}>
              <span className="text-[10px] font-bold leading-tight truncate">
                {item.label}
              </span>
              <span
                className={`text-[8px] leading-none truncate ${
                  isActive ? 'text-slate-900 font-semibold' : 'text-slate-400'
                }`}>
                {item.sub}
              </span>
            </button>
          );
        })}
      </div>

      {feedback && (
        <div
          className={`text-[10px] px-2 py-1 rounded border ${
            feedback.ok
              ? 'bg-emerald-950/70 border-emerald-500/60 text-emerald-200'
              : 'bg-red-950/70 border-red-500/60 text-red-200'
          }`}>
          {feedback.text}
        </div>
      )}
    </div>
  );
};

// ============================================================================
// IN-GAME PAUSE & OPTIONS MENU (QOL TOGGLES, AUDIO SLIDERS, SAVE/RESUME)
// ============================================================================

export type UiLayoutMode = 'auto' | 'mobile' | 'desktop';

interface PauseOptionsModalProps {
  onResume: () => void;
  mapType: MapTypeId;
  mapWidth: number;
  mapHeight: number;
  uiMode: UiLayoutMode;
  onChangeUiMode: (mode: UiLayoutMode) => void;
  healthBarMode: HealthBarMode;
  onChangeHealthBarMode: (mode: HealthBarMode) => void;
  autoReseedCroplands: boolean;
  onToggleAutoReseed: () => void;
  showTerrainGrid: boolean;
  onToggleTerrainGrid: () => void;
  edgePanEnabled: boolean;
  onToggleEdgePan: () => void;
  onTriggerAutoScout: () => void;
  allowCheats: boolean;
  fullMapRevealed: boolean;
  onToggleFullMapReveal: () => void;
  sfxVolume: number;
  onChangeSfxVolume: (v: number) => void;
  isSfxMuted: boolean;
  onToggleSfxMute: () => void;
  musicVolume: number;
  onChangeMusicVolume: (v: number) => void;
  isMusicMuted: boolean;
  onToggleMusicMute: () => void;
  assistOn: boolean;
  onToggleAssist: () => void;
  savedMatch: SavedMatchSummary | null;
  saveStatusMsg: string | null;
  onSaveMatch: () => void;
  onResumeSavedMatch: () => void;
  onTryAgain: () => void;
  onOpenHowToPlay: () => void;
  onQuitToMenu: () => void;
}

export const PauseOptionsModal: React.FC<PauseOptionsModalProps> = ({
  onResume,
  mapType,
  mapWidth,
  mapHeight,
  uiMode,
  onChangeUiMode,
  healthBarMode,
  onChangeHealthBarMode,
  autoReseedCroplands,
  onToggleAutoReseed,
  showTerrainGrid,
  onToggleTerrainGrid,
  edgePanEnabled,
  onToggleEdgePan,
  onTriggerAutoScout,
  allowCheats,
  fullMapRevealed,
  onToggleFullMapReveal,
  sfxVolume,
  onChangeSfxVolume,
  isSfxMuted,
  onToggleSfxMute,
  musicVolume,
  onChangeMusicVolume,
  isMusicMuted,
  onToggleMusicMute,
  assistOn,
  onToggleAssist,
  savedMatch,
  saveStatusMsg,
  onSaveMatch,
  onResumeSavedMatch,
  onTryAgain,
  onOpenHowToPlay,
  onQuitToMenu,
}) => {
  return (
    <MenuOverlay tone="neutral" zIndex={45}>
      <div
        style={{touchAction: 'pan-y'}}
        className="w-full max-w-md max-h-[calc(100dvh-16px)] overflow-y-auto flex flex-col items-center bg-[#111827] border-2 border-[#B48A3E] rounded-xl p-4 [@media(max-height:450px)]:p-2.5 gap-2.5 [@media(max-height:450px)]:gap-1.5 shadow-2xl">
        <div className="w-full flex flex-col items-center gap-1">
          <div className="flex items-center gap-2">
            <Settings size={18} className="text-[#EAB308]" />
            <h2
              className="text-xl sm:text-2xl [@media(max-height:450px)]:text-lg font-bold tracking-wider text-[#F5E6C8]"
              style={{fontFamily: THEME.fontDisplay}}>
              OPTIONS &amp; PAUSE
            </h2>
          </div>
          <div className="px-2.5 py-0.5 rounded-full bg-[#162032] border border-[#B48A3E]/70 text-[11px] font-bold text-[#5EEAD4]">
            Map: <span className="text-[#FDE68A]">{MAP_DEFS[mapType].name}</span> • {mapWidth}×{mapHeight}
          </div>
        </div>

        {/* ONLY Resume is full-width */}
        <button
          autoFocus
          onClick={onResume}
          className="w-full min-h-[48px] px-4 py-2 rounded-lg font-black text-sm sm:text-base bg-[#14B8A6] hover:bg-[#2DD4BF] text-slate-950 transition-colors flex items-center justify-center gap-2">
          <Play size={18} />
          RESUME MATCH
        </button>

        {/* Health Bars & UI Mode 3-Way Selectors */}
        <div className="w-full bg-[#162032] border border-slate-700 rounded-lg p-2 flex flex-col gap-1.5">
          <div className="flex items-center justify-between text-[10px]">
            <span className="uppercase tracking-wider font-bold text-[#B48A3E]">
              Health Bars
            </span>
            <span className="text-slate-300 font-semibold">
              {healthBarMode === 'always'
                ? 'Always Show'
                : healthBarMode === 'selected'
                  ? 'Selected Only'
                  : 'Smart (Selected / Damaged)'}
            </span>
          </div>
          <div className="grid grid-cols-3 gap-1">
            {(
              [
                ['damaged', 'Smart'],
                ['always', 'Always Show'],
                ['selected', 'Selected Only'],
              ] as Array<[HealthBarMode, string]>
            ).map(([m, label]) => (
              <button
                key={m}
                onClick={() => onChangeHealthBarMode(m)}
                className={`min-h-[34px] rounded border text-[10px] font-bold ${
                  healthBarMode === m
                    ? 'bg-[#B48A3E] border-[#FDE68A] text-slate-950'
                    : 'bg-[#0F172A] border-slate-600 text-slate-300 hover:border-[#B48A3E]'
                }`}>
                {label}
              </button>
            ))}
          </div>

          {/* UI Mode: Auto / Mobile / Desktop */}
          <div className="flex items-center justify-between text-[10px] pt-1 border-t border-slate-700/70">
            <span className="uppercase tracking-wider font-bold text-[#5EEAD4]">
              UI Mode
            </span>
            <span className="text-slate-300 font-semibold">
              {uiMode === 'auto'
                ? 'Auto (Detect Input)'
                : uiMode === 'mobile'
                  ? 'Mobile Touch UI'
                  : 'Desktop Hotkeys UI'}
            </span>
          </div>
          <div className="grid grid-cols-3 gap-1">
            {(
              [
                ['auto', 'Auto'],
                ['mobile', 'Mobile'],
                ['desktop', 'Desktop'],
              ] as Array<[UiLayoutMode, string]>
            ).map(([mode, label]) => (
              <button
                key={mode}
                onClick={() => onChangeUiMode(mode)}
                className={`min-h-[34px] rounded border text-[10px] font-bold ${
                  uiMode === mode
                    ? 'bg-[#14B8A6] border-[#5EEAD4] text-slate-950'
                    : 'bg-[#0F172A] border-slate-600 text-slate-300 hover:border-[#14B8A6]'
                }`}>
                {label}
              </button>
            ))}
          </div>

          {/* Quality-of-Life Toggles */}
          <div className="grid grid-cols-2 gap-1.5 pt-1">
            <button
              onClick={onToggleAutoReseed}
              className={`min-h-[36px] px-2 py-1 rounded-lg border text-[10px] font-bold ${
                autoReseedCroplands
                  ? 'bg-[#14B8A6]/25 border-[#5EEAD4] text-[#5EEAD4]'
                  : 'bg-[#0F172A] border-slate-600 text-slate-300'
              }`}>
              Auto-Reseed Crops: {autoReseedCroplands ? 'On' : 'Off'}
            </button>
            <button
              onClick={onToggleTerrainGrid}
              className={`min-h-[36px] px-2 py-1 rounded-lg border text-[10px] font-bold ${
                showTerrainGrid
                  ? 'bg-[#14B8A6]/25 border-[#5EEAD4] text-[#5EEAD4]'
                  : 'bg-[#0F172A] border-slate-600 text-slate-300'
              }`}>
              Terrain Grid: {showTerrainGrid ? 'On' : 'Off'}
            </button>
            <button
              onClick={onToggleEdgePan}
              className={`min-h-[36px] px-2 py-1 rounded-lg border text-[10px] font-bold ${
                edgePanEnabled
                  ? 'bg-[#B48A3E]/30 border-[#FDE68A] text-[#FEF08A]'
                  : 'bg-[#0F172A] border-slate-600 text-slate-300'
              }`}>
              Edge Pan: {edgePanEnabled ? 'ON' : 'OFF'}
            </button>
            <button
              onClick={onTriggerAutoScout}
              className="min-h-[36px] px-2 py-1 rounded-lg border bg-[#1E293B] hover:bg-[#334155] border-[#B48A3E]/70 text-[#FDE68A] text-[10px] font-bold flex items-center justify-center gap-1">
              <Zap size={12} />
              Auto-Scout Outriders
            </button>
            {allowCheats && (
              <button
                onClick={onToggleFullMapReveal}
                className={`min-h-[36px] px-2 py-1 rounded-lg border text-[10px] font-bold ${
                  fullMapRevealed
                    ? 'bg-[#B48A3E] border-[#FEF08A] text-slate-950'
                    : 'bg-[#1E293B] border-purple-400/70 text-purple-200'
                }`}>
                {fullMapRevealed ? 'Hide Full Map' : 'Reveal Full Map'}
              </button>
            )}
            <button
              onClick={onToggleAssist}
              className={`min-h-[36px] px-2 py-1 rounded-lg border text-[10px] font-bold ${
                !allowCheats ? 'col-span-2 ' : ''
              }${
                assistOn
                  ? 'bg-[#14B8A6]/25 border-[#5EEAD4] text-[#5EEAD4]'
                  : 'bg-[#1E293B] border-slate-600 text-[#F5E6C8]'
              }`}>
              Assist: {assistOn ? 'On' : 'Off'}
            </button>
          </div>
        </div>

        {/* Independent SFX & Music Volume Sliders */}
        <div className="w-full bg-[#162032] border border-slate-700 rounded-lg p-2 flex flex-col gap-1.5">
          <div className="flex items-center gap-2">
            <button
              onClick={onToggleSfxMute}
              className="min-w-[68px] min-h-[32px] px-2 rounded bg-[#0F172A] border border-slate-600 text-[10px] font-bold flex items-center justify-center gap-1 text-[#F5E6C8]">
              {isSfxMuted ? <VolumeX size={13} /> : <Volume2 size={13} />}
              SFX
            </button>
            <input
              type="range"
              min={0}
              max={100}
              value={Math.round(sfxVolume * 100)}
              onChange={(e) => onChangeSfxVolume(Number(e.target.value) / 100)}
              className="flex-1 accent-[#14B8A6]"
              aria-label="SFX Volume"
            />
            <span className="text-[10px] w-8 text-right text-slate-300 font-semibold">
              {isSfxMuted ? 'Off' : `${Math.round(sfxVolume * 100)}%`}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={onToggleMusicMute}
              className="min-w-[68px] min-h-[32px] px-2 rounded bg-[#0F172A] border border-slate-600 text-[10px] font-bold flex items-center justify-center gap-1 text-[#F5E6C8]">
              {isMusicMuted ? <VolumeX size={13} /> : <Volume2 size={13} />}
              Music
            </button>
            <input
              type="range"
              min={0}
              max={100}
              value={Math.round(musicVolume * 100)}
              onChange={(e) =>
                onChangeMusicVolume(Number(e.target.value) / 100)
              }
              className="flex-1 accent-[#EAB308]"
              aria-label="Music Volume"
            />
            <span className="text-[10px] w-8 text-right text-slate-300 font-semibold">
              {isMusicMuted ? 'Off' : `${Math.round(musicVolume * 100)}%`}
            </span>
          </div>
        </div>

        {/* Save/Resume Confirmation Toast */}
        {saveStatusMsg && (
          <div className="w-full text-center text-[10px] font-bold text-[#5EEAD4] bg-[#0F2429] border border-[#14B8A6]/60 rounded px-2 py-1">
            {saveStatusMsg}
          </div>
        )}

        {/* Secondary Match Actions in Compact 2-Column Grid */}
        <div className="w-full grid grid-cols-2 gap-1.5">
          <button
            onClick={onSaveMatch}
            className="min-h-[44px] px-2.5 py-1.5 rounded-lg bg-[#14B8A6]/20 hover:bg-[#14B8A6]/35 border border-[#14B8A6] text-[#5EEAD4] text-xs font-bold flex items-center justify-center gap-1.5">
            <Shield size={14} />
            Save Match
          </button>
          <button
            disabled={!savedMatch}
            onClick={onResumeSavedMatch}
            className={`min-h-[44px] px-2.5 py-1.5 rounded-lg border text-xs font-bold flex items-center justify-center gap-1.5 ${
              savedMatch
                ? 'bg-[#231D12] hover:bg-[#382E1C] border-[#B48A3E] text-[#FDE68A]'
                : 'bg-[#162032] border-slate-700 text-slate-500 cursor-not-allowed'
            }`}>
            <Clock size={14} />
            Resume Save
          </button>

          <button
            onClick={onTryAgain}
            className="min-h-[44px] px-2.5 py-1.5 rounded-lg bg-[#231D12] hover:bg-[#382E1C] border border-[#B48A3E]/80 text-[#FDE68A] text-xs font-bold flex items-center justify-center gap-1.5">
            <RotateCw size={14} />
            Try Level Again
          </button>

          <button
            onClick={onOpenHowToPlay}
            className="min-h-[44px] px-2.5 py-1.5 rounded-lg bg-[#1E293B] hover:bg-[#334155] border border-slate-600 text-[#F5E6C8] text-xs font-bold flex items-center justify-center gap-1.5">
            <HelpCircle size={14} />
            How to Play
          </button>

          <button
            onClick={onQuitToMenu}
            className="min-h-[44px] px-2.5 py-1.5 rounded-lg bg-[#2D1619] hover:bg-red-900/60 border border-red-700/70 text-red-200 text-xs font-bold flex items-center justify-center gap-1.5">
            <Home size={14} />
            Quit to Menu
          </button>
        </div>
      </div>
    </MenuOverlay>
  );
};
