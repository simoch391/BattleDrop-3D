import React, { useState, useEffect } from 'react';
import { Shield, Target, Award, Skull, LogOut, RefreshCw } from 'lucide-react';
import { WeaponType, MatchMode } from '../types';

interface GameHUDProps {
  kills: number;
  health: number;
  enemiesRemaining: number;
  matchMode: MatchMode;
  opponentName?: string;
  currentWeapon: WeaponType;
  invertJoystick: boolean;
  onInvertToggle: (checked: boolean) => void;
  onExit: () => void;
  onShoot: () => void;
  onJump: () => void;
  isDead: boolean;
  onRespawn: () => void;
  shieldActive?: boolean;
}

export default function GameHUD({
  kills,
  health,
  enemiesRemaining,
  matchMode,
  opponentName,
  currentWeapon,
  invertJoystick,
  onInvertToggle,
  onExit,
  onShoot,
  onJump,
  isDead,
  onRespawn,
  shieldActive = false
}: GameHUDProps) {
  const [bloodFlash, setBloodFlash] = useState(false);
  const [prevHealth, setPrevHealth] = useState(health);

  // Trigger brief dramatic blood splatter screen flash when damaged
  useEffect(() => {
    if (health < prevHealth) {
      setBloodFlash(true);
      const timer = setTimeout(() => {
        setBloodFlash(false);
      }, 250);
      return () => clearTimeout(timer);
    }
    setPrevHealth(health);
  }, [health, prevHealth]);

  // Determine health bar utility classes
  const getHealthColorClass = (hp: number) => {
    if (hp > 55) return 'bg-emerald-500';
    if (hp > 25) return 'bg-amber-500';
    return 'bg-rose-600 animate-pulse';
  };

  return (
    <div className="absolute inset-0 z-40 pointer-events-none select-none flex flex-col justify-between p-4 md:p-6 font-sans">
      {/* 1. Blood Splatter Flash Layer */}
      <div 
        className={`absolute inset-0 bg-red-600/30 transition-opacity duration-150 pointer-events-none ${
          bloodFlash ? 'opacity-100' : 'opacity-0'
        }`} 
      />

      {/* 2. Top Banner Header */}
      <div className="flex justify-between items-start w-full pointer-events-auto">
        {/* Left Side: Battle Stats */}
        <div className="flex flex-col gap-2 rounded-xl bg-[#0a0a0b]/90 border-2 border-white/10 p-3 md:p-4 backdrop-blur-md">
          {/* Active Mode */}
          <div className="flex items-center gap-1.5 text-xs text-[#fbff00] font-bold uppercase tracking-wider">
            <span className="w-1.5 h-1.5 rounded-full bg-[#fbff00] animate-pulse" />
            {matchMode === 'offline' ? 'Offline Battle Royale' : '1v1 Online Duel'}
          </div>

          <div className="flex flex-wrap gap-4 text-white">
            {/* Kills */}
            <div className="flex items-center gap-1.5 font-oswald text-lg md:text-xl font-bold">
              <Skull className="w-5 h-5 text-neutral-400" />
              KILLS: <span className="text-[#fbff00] font-black">{kills}</span>
            </div>

            {/* Remaining */}
            <div className="flex items-center gap-1.5 font-oswald text-lg md:text-xl font-bold border-l border-white/20 pl-4">
              <Target className="w-5 h-5 text-cyan-400" />
              {matchMode === 'offline' ? (
                <>ENEMIES: <span className="text-cyan-400">{enemiesRemaining}</span></>
              ) : (
                <><span className="text-cyan-400">DUEL ACTIVE</span></>
              )}
            </div>
          </div>

          {matchMode === 'duel' && opponentName && (
            <div className="text-xs text-zinc-300 font-semibold mt-1">
              TARGET: <span className="text-rose-400 font-bold">{opponentName.toUpperCase()}</span>
            </div>
          )}
        </div>

        {/* Right Side: Navigation & In-Game Options */}
        <div className="flex items-center gap-2">
          {/* Quick HUD config option */}
          <div className="hidden sm:flex items-center gap-2 bg-black/65 border border-white/10 px-3 py-2 rounded-xl text-xs font-semibold backdrop-blur-md text-zinc-300">
            <label htmlFor="hud-invert-ws" className="cursor-pointer">INVERT STICK</label>
            <input 
              id="hud-invert-ws"
              type="checkbox"
              checked={invertJoystick}
              onChange={(e) => onInvertToggle(e.target.checked)}
              className="w-4 h-4 accent-amber-400 cursor-pointer rounded"
            />
          </div>

          <button
            onClick={onExit}
            className="flex items-center gap-1 bg-red-600 hover:bg-red-700 font-oswald font-bold tracking-wider text-sm px-4 py-2.5 rounded-xl border border-red-500 text-white shadow-lg shadow-red-950/40 pointer-events-auto cursor-pointer transition-all active:scale-95"
          >
            <LogOut className="w-4 h-4" />
            EXIT TO LOBBY
          </button>
        </div>
      </div>

      {/* 3. Center Crosshair (Target Lock-On) */}
      {!isDead && (
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 flex items-center justify-center">
          {/* Outer circle */}
          <div className="w-8 h-8 rounded-full border border-white/40 ring-4 ring-black/15 flex items-center justify-center">
            {/* Center core dot */}
            <div className="w-1.5 h-1.5 rounded-full bg-white shadow shadow-black" />
          </div>
        </div>
      )}

      {/* 4. Bottom Controls / Health Deck */}
      <div className="flex flex-col gap-4 w-full">
        {/* PC Guide Info Box (only visible on large viewports or to state keys) */}
        {!isDead && (
          <div className="hidden lg:flex justify-center w-full">
            <div className="bg-black/60 border border-white/10 rounded-full px-4 py-1.5 text-[11px] font-medium text-zinc-400 backdrop-blur-md flex items-center gap-4">
              <span>🖰 Click Window to Lock Mouse Control</span>
              <span className="w-1 h-1 rounded-full bg-zinc-600" />
              <span>⌨ Move: <b className="text-white">WASD / ARROWS</b></span>
              <span className="w-1 h-1 rounded-full bg-zinc-600" />
              <span>🔥 Shoot: <b className="text-white">LEFT CLICK</b></span>
              <span className="w-1 h-1 rounded-full bg-zinc-600" />
              <span>🦘 Jump: <b className="text-white">SPACEBAR</b></span>
            </div>
          </div>
        )}

        <div className="flex justify-between items-end w-full">
          {/* Left Corner Slot: Safe Pad for Touch Joystick inside parent, empty here */}
          <div className="w-32 h-32" />

          {/* Center Deck: Modern Floating Health Status Bar */}
          <div className="flex flex-col items-center gap-1.5 bg-[#0a0a0b]/90 border-2 border-white/10 rounded-2xl px-5 py-4 w-full max-w-[320px] md:max-w-[400px] backdrop-blur-md mx-4 pointer-events-auto shadow-2xl">
            <div className="flex justify-between items-center w-full font-oswald text-xs tracking-wider text-zinc-400 font-bold">
              <span className="flex items-center gap-1">
                <Shield className={shieldActive ? "w-4 h-4 text-cyan-400 animate-pulse animate-bounce" : "w-4 h-4 text-emerald-400"} />
                {shieldActive ? "SHIELD SYSTEM ACTIVE" : "PLAYER HEALTH"}
              </span>
              <span className={shieldActive ? "text-cyan-400 font-black animate-pulse" : (health > 25 ? 'text-white' : 'text-rose-500 animate-pulse')}>
                {shieldActive ? "INVINCIBLE" : `${health} / 100 HP`}
              </span>
            </div>

            {/* Health Track Tube */}
            <div className="w-full h-4 bg-neutral-950 border border-white/5 rounded-full overflow-hidden p-[2px]">
              <div 
                style={{ width: `${health}%` }}
                className={`h-full rounded-full transition-all duration-300 ${
                  shieldActive ? "bg-gradient-to-r from-cyan-400 to-cyan-200 animate-pulse shadow-[0_0_15px_rgba(6,182,212,0.8)]" : getHealthColorClass(health)
                }`}
              />
            </div>

            {/* Current equipped weapon chip */}
            <div className="text-[10px] uppercase font-bold tracking-widest text-[#fbff00] mt-1.5">
              LOADOUT SELECTED: <span className="text-white font-black underline">{currentWeapon}</span>
            </div>
          </div>

          {/* Right Corner Slot: Huge Action Action Buttons for Mobile */}
          {!isDead && (
            <div className="flex flex-col gap-3 pointer-events-auto mb-2 select-none">
              {/* SHOOT BUTTON */}
              <button
                onTouchStart={(e) => {
                  e.preventDefault();
                  onShoot();
                }}
                onMouseDown={(e) => {
                  e.preventDefault();
                  onShoot();
                }}
                className="w-24 h-24 rounded-full bg-red-600/80 active:bg-red-700 active:scale-95 border-4 border-red-500 flex flex-col justify-center items-center text-white font-oswald font-extrabold text-xl tracking-wider shadow-[0_8px_30px_rgb(220,38,38,0.4)] cursor-pointer select-none"
              >
                <div className="w-14 h-14 bg-red-500/30 rounded-full border border-dashed border-white/30 flex items-center justify-center">
                  FIRE
                </div>
              </button>

              {/* JUMP BUTTON */}
              <button
                onTouchStart={(e) => {
                  e.preventDefault();
                  onJump();
                }}
                onMouseDown={(e) => {
                  e.preventDefault();
                  onJump();
                }}
                className="w-16 h-16 self-center rounded-full bg-white/20 active:bg-white/35 active:scale-95 border-2 border-white/50 flex items-center justify-center text-white font-oswald font-bold tracking-wider text-sm cursor-pointer select-none"
              >
                JUMP
              </button>
            </div>
          )}
        </div>
      </div>

      {/* 5. Full Screen Death Overlay */}
      {isDead && (
        <div className="absolute inset-0 bg-red-950/90 flex flex-col items-center justify-center gap-6 p-6 backdrop-blur-sm pointer-events-auto z-50">
          <div className="w-16 h-16 rounded-full bg-red-600/30 flex items-center justify-center border border-red-500">
            <Skull className="w-8 h-8 text-red-500 animate-bounce" />
          </div>
          
          <div className="text-center">
            <h1 className="font-oswald text-4xl md:text-6xl text-red-500 font-extrabold tracking-widest uppercase mb-2 animate-pulse">
              ELIMINATED!
            </h1>
            <p className="text-zinc-400 font-medium text-sm md:text-base max-w-[280px] mx-auto leading-relaxed">
              You were killed in combat. Improve your strategies in training drills!
            </p>
          </div>

          <div className="flex flex-col sm:flex-row gap-3 w-full max-w-[320px]">
            <button
              onClick={onRespawn}
              className="flex-1 flex justify-center items-center gap-2 bg-yellow-400 hover:bg-yellow-500 active:scale-95 text-black font-oswald font-extrabold text-base px-6 py-3.5 rounded-xl border-b-4 border-yellow-600 shadow-lg cursor-pointer transition-all"
            >
              <RefreshCw className="w-5 h-5 text-black" />
              PLAY AGAIN
            </button>
            
            <button
              onClick={onExit}
              className="flex-1 flex justify-center items-center gap-2 bg-zinc-800 hover:bg-zinc-700 active:scale-95 text-white font-oswald font-extrabold text-base px-6 py-3.5 rounded-xl border border-zinc-700 shadow-lg cursor-pointer transition-all"
            >
              LOBBY
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
