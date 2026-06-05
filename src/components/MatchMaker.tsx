import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Swords, ShoppingBag, Settings as SettingsIcon, Shield, Sparkles, User, HelpCircle, Gamepad2, Volume2, Activity, Play } from 'lucide-react';
import { LobbyPlayer, WeaponType, DuelInvite } from '../types';

interface MatchMakerProps {
  playersList: LobbyPlayer[];
  displayName: string;
  onSaveName: (name: string) => void;
  opponentDuelInput: string;
  setOpponentDuelInput: (val: string) => void;
  onSendDuel: () => void;
  onStartOffline: () => void;
  currentWeapon: WeaponType;
  onSelectWeapon: (type: WeaponType) => void;
  invertJoystick: boolean;
  onInvertToggle: (val: boolean) => void;
  incomingInvite: DuelInvite | null;
  onInviteAccept: () => void;
  onInviteDecline: () => void;
  socketConnected: boolean;
}

export default function MatchMaker({
  playersList,
  displayName,
  onSaveName,
  opponentDuelInput,
  setOpponentDuelInput,
  onSendDuel,
  onStartOffline,
  currentWeapon,
  onSelectWeapon,
  invertJoystick,
  onInvertToggle,
  incomingInvite,
  onInviteAccept,
  onInviteDecline,
  socketConnected
}: MatchMakerProps) {
  const [activeTab, setActiveTab] = useState<'lobby' | 'shop' | 'settings'>('lobby');
  const [tempName, setTempName] = useState(displayName);

  const handleSaveProfile = () => {
    onSaveName(tempName);
  };

  const getWeaponSpecs = (type: WeaponType) => {
    switch (type) {
      case 'Gold':
        return { damage: '35 HP', rate: 'Normal', range: 'Medium', desc: 'Sleek premium heavy assault shooter.' };
      case 'Sniper':
        return { damage: '75 HP', rate: 'Very Slow', range: 'Extreme', desc: 'Heavy bolt action zoom weapon.' };
      default:
        return { damage: '25 HP', rate: 'Fast', range: 'Medium', desc: 'Standard military field operations rifles.' };
    }
  };

  return (
    <div id="ui-layer" className="absolute inset-0 bg-[#0a0a0b] text-white font-sans overflow-y-auto flex flex-col relative select-none">
      {/* Background Decorative Grid */}
      <div className="absolute inset-0 bg-grid-pattern opacity-25 pointer-events-none z-0" />
      
      {/* 1. TOP HEADER NAVIGATION BAR */}
      <header className="h-20 bg-black/80 backdrop-blur-md border-b-4 border-[#fbff00] flex items-center justify-between px-6 md:px-12 z-20">
        <div className="flex items-center gap-4 md:gap-12">
          {/* Logo */}
          <div className="text-[#fbff00] font-black text-2xl tracking-tighter uppercase italic flex items-center gap-2">
            BATTLE<span className="text-white">ZONE</span>
          </div>

          {/* Navigation Items */}
          <nav className="flex gap-4 md:gap-8">
            <button
              onClick={() => setActiveTab('lobby')}
              className={`font-bold uppercase tracking-widest text-xs md:text-sm transition-colors cursor-pointer pb-1 ${
                activeTab === 'lobby' ? 'text-[#fbff00] border-b-2 border-[#fbff00]' : 'text-white/40 hover:text-white'
              }`}
            >
              Lobby
            </button>
            <button
              onClick={() => setActiveTab('shop')}
              className={`font-bold uppercase tracking-widest text-xs md:text-sm transition-colors cursor-pointer pb-1 ${
                activeTab === 'shop' ? 'text-[#fbff00] border-b-2 border-[#fbff00]' : 'text-white/40 hover:text-white'
              }`}
            >
              Locker
            </button>
            <button
              onClick={() => setActiveTab('settings')}
              className={`font-bold uppercase tracking-widest text-xs md:text-sm transition-colors cursor-pointer pb-1 ${
                activeTab === 'settings' ? 'text-[#fbff00] border-b-2 border-[#fbff00]' : 'text-white/40 hover:text-white'
              }`}
            >
              Settings
            </button>
          </nav>
        </div>

        {/* Status Indicators */}
        <div className="flex items-center gap-3 md:gap-6 ml-auto">
          <div className="flex items-center gap-2 bg-white/5 px-2 md:px-4 py-2 rounded-full border border-white/10">
            <div className={`w-2 h-2 rounded-full animate-pulse ${socketConnected ? 'bg-green-500' : 'bg-rose-500'}`} />
            <span className="text-[10px] md:text-xs font-bold tracking-tighter opacity-80 uppercase">
              {socketConnected ? 'EU-WEST : 24MS' : 'OFFLINE MODE'}
            </span>
          </div>

          <div className="hidden sm:flex flex-col items-end">
            <span className="text-[10px] text-white/40 font-bold uppercase leading-none">Currency</span>
            <span className="text-[#fbff00] font-black italic text-base md:text-lg">14,250 CR</span>
          </div>
        </div>
      </header>

      {/* 2. MAIN ACTIVE WINDOW CONTENT */}
      <main className="flex-1 max-w-7xl mx-auto w-full flex items-center justify-center p-4 md:p-8 z-10 relative">
        <AnimatePresence mode="wait">
          {activeTab === 'lobby' && (
            <motion.div
              key="lobby"
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -15 }}
              transition={{ duration: 0.25 }}
              className="flex flex-col lg:flex-row justify-between items-center w-full gap-8 md:gap-12 py-4 relative"
            >
              {/* Left Column: Splash & Branding */}
              <div className="flex-1 text-center lg:text-left select-none max-w-xl relative">
                <span className="inline-block bg-[#0084ff] text-white px-3 py-1 text-[10px] font-black uppercase tracking-[0.2em] mb-4">
                  Season 04 : Neon Hazard
                </span>
                
                <h1 className="font-oswald text-white font-black italic uppercase tracking-tighter text-6xl md:text-[100px] leading-[0.85] mb-6 text-stroke">
                  HARD<br/>
                  <span className="text-[#fbff00]">DROP</span>
                </h1>
                
                <p className="text-white/40 text-sm md:text-base leading-relaxed mb-6 font-medium max-w-md">
                  Standard Battle Royale. 100 heat-seeking bot crawlers. Last soldier standing takes the crown. Navigate dynamic cone-shaped mountain ranges and thick target forests! Or invite squad mates for direct real-time synchronized 1v1 dules.
                </p>

                <div className="flex flex-wrap items-center justify-center lg:justify-start gap-3">
                  <div className="flex items-center gap-2 bg-white/5 border border-white/10 py-1.5 px-3 rounded-full text-xs text-zinc-400">
                    <Shield className="w-3.5 h-3.5 text-[#fbff00]" />
                    <span>Loadout: <strong className="text-white uppercase">{currentWeapon}</strong></span>
                  </div>
                  <div className="flex items-center gap-2 bg-white/5 border border-white/10 py-1.5 px-3 rounded-full text-xs text-zinc-400">
                    <Activity className="w-3.5 h-3.5 text-cyan-400" />
                    <span>Control: <strong className="text-white">Active</strong></span>
                  </div>
                </div>

                {/* Abstract Geometric Character representation from Design HTML */}
                <div className="hidden lg:block absolute left-[380px] bottom-[-100px] w-[320px] h-[450px] opacity-20 pointer-events-none z-0">
                  <div className="w-full h-full bg-gradient-to-t from-[#fbff00]/20 to-transparent flex items-center justify-center">
                    <div className="w-40 h-full bg-neutral-900 border-x-4 border-white/10 relative overflow-hidden">
                       <div className="absolute top-16 left-1/2 -dash-x-1/2 -translate-x-1/2 w-20 h-20 bg-[#fbff00] rotate-45 opacity-40"></div>
                       <div className="absolute bottom-0 w-full h-1/2 bg-gradient-to-t from-black to-transparent"></div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Right Column: Matchmaking Card & Squad Controls */}
              <div className="w-full lg:w-[380px] flex flex-col gap-4 relative z-10">
                {/* Matchmaking Card */}
                <div className="bg-neutral-900/95 border-2 border-white/10 rounded-2xl p-6 flex flex-col gap-4 backdrop-blur-sm shadow-2xl">
                  <div className="flex justify-between items-center">
                    <span className="text-[10px] font-black uppercase tracking-widest text-white/40">Mode Selection</span>
                    <span className="text-[10px] font-black uppercase text-[#0084ff]">Squad / Offline</span>
                  </div>
                  
                  <div className="h-28 bg-white/5 rounded-xl border border-white/5 flex items-center justify-center relative overflow-hidden group">
                    <div className="absolute inset-0 bg-[url('https://images.unsplash.com/photo-1614850523296-d8c1af93d400?q=80&w=500')] bg-cover opacity-20"></div>
                    <span className="relative z-10 font-black italic uppercase text-lg text-[#fbff00] tracking-wider transition-transform duration-300 group-hover:scale-105">Storm Valley Arena</span>
                  </div>

                  <button
                    onClick={onStartOffline}
                    className="w-full bg-[#fbff00] text-black font-black py-4 rounded-xl text-xl uppercase italic shadow-[0_6px_0_#b8bc00] hover:translate-y-1 hover:shadow-[0_2px_0_#b8bc00] active:scale-95 transition-all cursor-pointer flex items-center justify-center gap-2"
                  >
                    <Play className="w-5 h-5 fill-black text-black" />
                    Deploy
                  </button>
                </div>

                {/* Squad/Dueling Card */}
                <div className="bg-black/60 border border-white/10 rounded-2xl p-6 flex flex-col gap-4 backdrop-blur-sm">
                  <div className="flex justify-between items-center">
                    <span className="text-[10px] font-black uppercase tracking-widest text-white/40">Active Squad / Duels</span>
                    <span className="text-[10px] font-black uppercase text-emerald-400">Online List</span>
                  </div>

                  {/* Direct Name Query Challenge */}
                  <div className="flex flex-col gap-1.5">
                    <div className="flex gap-2">
                      <input
                        type="text"
                        placeholder="Search callsign..."
                        value={opponentDuelInput}
                        onChange={(e) => setOpponentDuelInput(e.target.value)}
                        className="flex-1 bg-neutral-900/90 border border-white/10 focus:border-[#fbff00] text-white rounded-xl px-3.5 py-2.5 text-xs focus:outline-none transition-all placeholder-zinc-600 font-bold"
                      />
                      <button
                        onClick={onSendDuel}
                        className="bg-[#0084ff] hover:bg-blue-600 px-4 rounded-xl text-xs font-bold uppercase active:scale-95 cursor-pointer text-white transition-all border-b-2 border-blue-900"
                      >
                        Duel
                      </button>
                    </div>
                  </div>

                  {/* Connected Real-Time Lobby Players List */}
                  <div className="max-h-36 overflow-y-auto pr-1 flex flex-col gap-2 border border-white/5 bg-black/40 rounded-xl p-1.5">
                    {playersList.length === 0 ? (
                      <div className="text-center text-[11px] text-zinc-600 py-4 font-semibold italic">
                        Lobby is empty. Join from another tab to duel!
                      </div>
                    ) : (
                      playersList.map((player) => (
                        <div
                          key={player.id}
                          className="flex justify-between items-center bg-white/5 border border-white/10 rounded-lg px-2.5 py-2 text-xs"
                        >
                          <div className="flex items-center gap-1.5">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                            <span className="font-bold text-zinc-300 tracking-tight">{player.name}</span>
                          </div>
                          
                          <button
                            onClick={() => {
                              setOpponentDuelInput(player.name);
                              setTimeout(onSendDuel, 150);
                            }}
                            className="bg-[#fbff00] text-black font-bold uppercase tracking-wider px-2 py-1 rounded text-[9px] active:scale-95 cursor-pointer transition-all hover:bg-yellow-400"
                          >
                            Invite
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            </motion.div>
          )}

          {activeTab === 'shop' && (
            <motion.div
              key="shop"
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -15 }}
              transition={{ duration: 0.25 }}
              className="w-full flex flex-col gap-6 py-4 relative z-10"
            >
              <div className="text-center max-w-xl mx-auto mb-2 select-none">
                <span className="inline-block bg-[#0084ff] text-white px-3 py-1 text-[10px] font-black uppercase tracking-[0.2em] mb-4">
                  TACTICAL LOCKER
                </span>
                <h2 className="font-oswald text-3xl md:text-5xl font-black italic text-white uppercase mb-1">
                  ARMORY <span className="text-[#fbff00]">LOADOUTS</span>
                </h2>
                <p className="text-xs text-white/40 font-bold uppercase tracking-widest">
                  Equip tools below. The matching robust 3D model hot-swaps dynamically!
                </p>
              </div>

              {/* Weapon Choice cards */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6 w-full select-none">
                {(['AR', 'Gold', 'Sniper'] as WeaponType[]).map((type) => {
                  const specs = getWeaponSpecs(type);
                  const isSelected = currentWeapon === type;
                  return (
                    <div
                      key={type}
                      onClick={() => onSelectWeapon(type)}
                      className={`relative bg-neutral-900/90 backdrop-blur-md rounded-2xl p-6 border-2 flex flex-col justify-between h-72 cursor-pointer transition-all active:scale-98 ${
                        isSelected 
                          ? 'border-[#fbff00] shadow-[0_15px_30px_rgba(251,255,0,0.1)] bg-gradient-to-b from-neutral-800/40 to-neutral-900' 
                          : 'border-white/10 hover:border-white/20 hover:bg-white/5'
                      }`}
                    >
                      {/* Active tag */}
                      {isSelected && (
                        <div className="absolute top-4 right-4 bg-[#fbff00] text-black font-black text-[9px] uppercase py-1 px-3 rounded-full tracking-widest shadow-md">
                          EQUIPPED
                        </div>
                      )}

                      <div className="flex flex-col gap-2">
                        <span className="text-[10px] text-white/40 font-black tracking-widest uppercase">Class Loadout</span>
                        <h3 className="font-oswald text-2xl font-black italic uppercase text-white mt-1">
                          {type === 'AR' && 'Assault M4'}
                          {type === 'Gold' && 'Golden Avenger'}
                          {type === 'Sniper' && 'Predator AWP'}
                        </h3>
                        <p className="text-xs text-white/50 leading-relaxed font-medium mt-1">
                          {specs.desc}
                        </p>
                      </div>

                      {/* Specifications metrics */}
                      <div className="border-t border-white/10 pt-4 mt-4 grid grid-cols-3 gap-2">
                        <div>
                          <span className="block text-[8px] text-white/40 font-bold uppercase tracking-widest mb-0.5">DAMAGE</span>
                          <strong className="text-xs font-oswald text-[#fbff00] font-black">{specs.damage}</strong>
                        </div>
                        <div>
                          <span className="block text-[8px] text-white/40 font-bold uppercase tracking-widest mb-0.5">FIRE RATE</span>
                          <strong className="text-xs font-oswald text-white font-black">{specs.rate}</strong>
                        </div>
                        <div>
                          <span className="block text-[8px] text-white/40 font-bold uppercase tracking-widest mb-0.5">RANGE</span>
                          <strong className="text-xs font-oswald text-cyan-400 font-black">{specs.range}</strong>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </motion.div>
          )}

          {activeTab === 'settings' && (
            <motion.div
              key="settings"
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -15 }}
              transition={{ duration: 0.25 }}
              className="w-full max-w-xl mx-auto py-4 relative z-10"
            >
              <div className="bg-neutral-900/95 border-2 border-white/10 rounded-3xl p-6 md:p-8 backdrop-blur-sm flex flex-col gap-6 shadow-2xl">
                <div>
                  <h2 className="font-oswald text-2xl text-white font-black italic uppercase tracking-wider mb-1">
                    PROFILE OPERATIONS
                  </h2>
                  <p className="text-xs text-white/40 font-bold uppercase tracking-widest">
                    Configure your soldier callsign and joystick alignment
                  </p>
                </div>

                {/* Name Config */}
                <div className="flex flex-col gap-2">
                  <label className="text-[10px] text-white/40 font-black tracking-widest uppercase flex items-center gap-1">
                    <User className="w-3.5 h-3.5 text-[#fbff00]" />
                    SOLDIER CALLSIGN
                  </label>
                  <input
                    type="text"
                    placeholder="Enter custom callsign..."
                    maxLength={16}
                    value={tempName}
                    onChange={(e) => setTempName(e.target.value)}
                    className="bg-black/40 border border-white/10 focus:border-[#fbff00] focus:outline-none text-white rounded-xl px-4 py-3 placeholder-zinc-700 font-bold text-sm transition-all"
                  />
                  <p className="text-[10px] text-zinc-500 leading-tight">
                    Your name will be visible to friends and other online players on the duel network.
                  </p>
                </div>

                {/* Save button */}
                <button
                  onClick={handleSaveProfile}
                  className="bg-[#fbff00] hover:bg-yellow-400 text-black py-3 px-6 rounded-xl font-oswald text-base font-black uppercase transition-all shadow-lg border-b-4 border-yellow-600 active:scale-95 cursor-pointer"
                >
                  SAVE PROFILE STATE
                </button>

                <div className="h-[1px] bg-white/10" />

                {/* Invert axes configurations */}
                <div className="flex items-center justify-between py-2">
                  <div className="flex flex-col gap-0.5">
                    <label className="text-[10px] text-white/40 font-black tracking-widest uppercase flex items-center gap-1">
                      <Gamepad2 className="w-3.5 h-3.5 text-cyan-400" />
                      INVERT JOYSTICK AXIS
                    </label>
                    <span className="text-xs text-zinc-500 font-semibold uppercase">Inverts up/down movement</span>
                  </div>
                  
                  <label className="relative inline-flex items-center cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={invertJoystick}
                      onChange={(e) => onInvertToggle(e.target.checked)}
                      className="sr-only peer"
                    />
                    <div className="w-11 h-6 bg-zinc-850 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-zinc-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[#fbff00]"></div>
                  </label>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* 3. FOOTER */}
      <footer className="h-12 bg-black flex items-center justify-between px-6 md:px-12 border-t border-white/5 z-20 text-[10px] font-bold text-white/40 uppercase tracking-widest shrink-0 mt-auto select-none">
        <div className="flex gap-6">
          <span>Version 1.4.2-STABLE</span>
          <span>&copy; 2026 Battlezone Studios</span>
        </div>
        <div className="flex items-center gap-2 text-white/60">
          <div className="w-1.5 h-1.5 rounded-full bg-[#fbff00] animate-pulse"></div>
          <span>842,109 Players Online</span>
        </div>
      </footer>

      {/* 4. INCOMING CHALLENGE OVERLAY INVITATION CHIP */}
      <AnimatePresence>
        {incomingInvite && (
          <motion.div
            initial={{ opacity: 0, y: -50, x: '-50%' }}
            animate={{ opacity: 1, y: 0, x: '-50%' }}
            exit={{ opacity: 0, y: -50, x: '-50%' }}
            className="fixed top-8 left-1/2 -translate-x-1/2 bg-white text-black p-4 rounded-2xl flex flex-col sm:flex-row items-center gap-4 z-[999] shadow-[0_20px_50px_rgba(0,0,0,0.8)] border-2 border-[#fbff00] w-[90%] max-w-[450px]"
          >
            <div className="flex items-center gap-3">
              <span className="w-3 h-3 rounded-full bg-red-600 animate-ping" />
              <div className="font-sans">
                <div className="text-[10px] text-zinc-500 font-bold uppercase tracking-wider leading-none mb-1">
                  CHALLENGE RECEIVED
                </div>
                <div className="text-sm font-black text-slate-900 leading-tight">
                  <span className="text-blue-600">{incomingInvite.from.toUpperCase()}</span> OFFERS 1v1 DUEL!
                </div>
              </div>
            </div>

            <div className="flex gap-2 w-full sm:w-auto ml-auto">
              <button
                onClick={onInviteAccept}
                className="flex-1 sm:flex-initial bg-emerald-500 hover:bg-emerald-600 active:scale-95 text-white font-oswald text-xs font-bold uppercase py-2.5 px-4 rounded-xl cursor-pointer shadow-md transition-all"
              >
                ACCEPT
              </button>
              <button
                onClick={onInviteDecline}
                className="flex-1 sm:flex-initial bg-zinc-200 hover:bg-zinc-300 active:scale-95 text-black font-oswald text-xs font-bold uppercase py-2.5 px-4 rounded-xl cursor-pointer transition-all"
              >
                DECLINE
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
