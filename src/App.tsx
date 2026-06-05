import React, { useState, useEffect, useRef } from 'react';
import { io, Socket } from 'socket.io-client';
import { GameEngine } from './lib/gameEngine';
import MatchMaker from './components/MatchMaker';
import GameHUD from './components/GameHUD';
import Joystick from './components/Joystick';
import { LobbyPlayer, WeaponType, GameState, MatchMode, DuelInvite } from './types';
import { soundEffects } from './lib/soundEffects';

export default function App() {
  // Sockets & Networks
  const socketRef = useRef<Socket | null>(null);
  const [socketConnected, setSocketConnected] = useState(false);

  // General App State
  const [gameState, setGameState] = useState<GameState>('lobby');
  const [matchMode, setMatchMode] = useState<MatchMode>('offline');

  // Stats Counters
  const [kills, setKills] = useState(0);
  const [health, setHealth] = useState(100);
  const [enemiesRemaining, setEnemiesRemaining] = useState(0);
  const [shieldActive, setShieldActive] = useState(false);
  const shieldTimeoutRef = useRef<any>(null);

  const activateShield = (duration: number) => {
    setShieldActive(true);
    if (shieldTimeoutRef.current) clearTimeout(shieldTimeoutRef.current);
    shieldTimeoutRef.current = setTimeout(() => {
      setShieldActive(false);
    }, duration);
  };

  // Profile details
  const [displayName, setDisplayName] = useState(() => {
    return localStorage.getItem('battle_drop_callsign') || `Soldier_${Math.floor(1000 + Math.random() * 9000)}`;
  });

  // Dual Inviting registers
  const [playersList, setPlayersList] = useState<LobbyPlayer[]>([]);
  const [opponentDuelInput, setOpponentDuelInput] = useState('');
  const [incomingInvite, setIncomingInvite] = useState<DuelInvite | null>(null);
  const [activePartnerName, setActivePartnerName] = useState<string>('');

  // Loaded weapons and UI settings
  const [currentWeapon, setCurrentWeapon] = useState<WeaponType>('AR');
  const [invertJoystick, setInvertJoystick] = useState(false);

  // Container references
  const containerRef = useRef<HTMLDivElement>(null);
   const canvasRef = useRef<HTMLCanvasElement>(null);
  const gameEngineRef = useRef<GameEngine | null>(null);

  // Stable refs for websocket listeners to prevent recreation of the socket connection
  const displayNameRef = useRef(displayName);
  const activePartnerNameRef = useRef(activePartnerName);
  const matchModeRef = useRef(matchMode);
  const currentWeaponRef = useRef(currentWeapon);
  const invertJoystickRef = useRef(invertJoystick);
  const gameStateRef = useRef(gameState);

  useEffect(() => { displayNameRef.current = displayName; }, [displayName]);
  useEffect(() => { activePartnerNameRef.current = activePartnerName; }, [activePartnerName]);
  useEffect(() => { matchModeRef.current = matchMode; }, [matchMode]);
  useEffect(() => { currentWeaponRef.current = currentWeapon; }, [currentWeapon]);
  useEffect(() => { invertJoystickRef.current = invertJoystick; }, [invertJoystick]);
  useEffect(() => { gameStateRef.current = gameState; }, [gameState]);

  // 1. Establish full backend Socket.io connections
  useEffect(() => {
    // Connects directly to the origin serving host
    const socket = io();
    socketRef.current = socket;

    socket.on('connect', () => {
      setSocketConnected(true);
      // Synchronize player username with current saved callsign
      socket.emit('set-username', displayNameRef.current);
    });

    socket.on('disconnect', () => {
      setSocketConnected(false);
    });

    socket.on('online-players', (list: LobbyPlayer[]) => {
      // Exclude oneself from general active target selection
      const filtered = list.filter(p => p.id !== socket.id);
      setPlayersList(filtered);
    });

    socket.on('duel-invite', (data: DuelInvite) => {
      setIncomingInvite(data);
    });

    socket.on('duel-declined', (data: { by: string }) => {
      alert(`${data.by.toUpperCase()} declined your duel request.`);
    });

    socket.on('duel-error', (msg: string) => {
      alert(msg);
    });

    socket.on('start-duel', (payload: {
      role: 'challenger' | 'responder';
      opponentName: string;
      opponentId: string;
      roomId: string;
      spawnX: number;
      spawnZ: number;
    }) => {
      // Dismiss incoming match maker options
      setIncomingInvite(null);
      setActivePartnerName(payload.opponentName);
      setMatchMode('duel');
      setGameState('playing');
      activateShield(6000);

      // Boot 1v1 match environment
      setTimeout(() => {
        initializeGameEngine(payload.spawnX, payload.spawnZ);
      }, 100);
    });

    socket.on('opponent-update', (data: {
      id: string;
      x: number;
      y: number;
      z: number;
      rx: number;
      ry: number;
      hp: number;
      weapon: WeaponType;
    }) => {
      if (gameEngineRef.current) {
        gameEngineRef.current.updateOpponent({
          id: data.id,
          name: activePartnerNameRef.current,
          x: data.x,
          y: data.y,
          z: data.z,
          rx: data.rx,
          ry: data.ry,
          hp: data.hp,
          weapon: data.weapon,
          isDead: data.hp <= 0
        });
      }

      // Check if opponent is defeated in 1v1 duel mode
      if (data.hp <= 0 && gameStateRef.current === 'playing') {
        alert("Duel finished! Opponent was defeated.");
        exitToLobby();
      }
    });

    socket.on('opponent-shoot', (data: { tx: number; ty: number; tz: number; id: string }) => {
      if (gameEngineRef.current) {
        gameEngineRef.current.triggerOpponentShootVisual(data);
      }
    });

    socket.on('take-damage', (data: { amount: number }) => {
      if (gameEngineRef.current) {
        gameEngineRef.current.takeDamage(data.amount);
      }
    });

    socket.on('opponent-left', () => {
      alert("Opponent disconnected. Match completed!");
      exitToLobby();
    });

    return () => {
      socket.close();
    };
  }, []);

  // Synchronize on change of weapon loads
  const handleSelectWeapon = (weapon: WeaponType) => {
    setCurrentWeapon(weapon);
    if (gameEngineRef.current) {
      gameEngineRef.current.createGunWidget(weapon);
    }
  };

  // Synchronize dynamic name changes
  const handleSaveName = (name: string) => {
    const trimmed = name.trim();
    if (trimmed) {
      setDisplayName(trimmed);
      localStorage.setItem('battle_drop_callsign', trimmed);
      if (socketRef.current) {
        socketRef.current.emit('set-username', trimmed);
      }
      alert("Callsign registered!");
    }
  };

  // Dispatch live duel invitation
  const handleSendDuel = () => {
    if (!opponentDuelInput.trim()) {
      alert("Please specify a target callsign first.");
      return;
    }
    if (socketRef.current) {
      socketRef.current.emit('send-duel', {
        to: opponentDuelInput.trim(),
        from: displayName
      });
      alert(`Sent challenge challenge to ${opponentDuelInput.toUpperCase()}...`);
    }
  };

  // Accept duel
  const handleInviteAccept = () => {
    if (incomingInvite && socketRef.current) {
      socketRef.current.emit('duel-response', {
        fromId: incomingInvite.fromId,
        accepted: true
      });
      setIncomingInvite(null);
    }
  };

  // Decline duel
  const handleInviteDecline = () => {
    if (incomingInvite && socketRef.current) {
      socketRef.current.emit('duel-response', {
        fromId: incomingInvite.fromId,
        accepted: false
      });
      setIncomingInvite(null);
    }
  };

  // Initiate training practice
  const handleStartOffline = () => {
    setMatchMode('offline');
    setGameState('playing');
    activateShield(6000);

    setTimeout(() => {
      // Spawn at maps starting coordinator
      initializeGameEngine(0, 0);
      if (gameEngineRef.current) {
        gameEngineRef.current.spawnOfflineBots();
      }
    }, 100);
  };

  // Core physical engine initialization
  const initializeGameEngine = (startX: number, startZ: number) => {
    if (!containerRef.current || !canvasRef.current) return;

    // Destroy existing instances to avoid memory resource leaks
    if (gameEngineRef.current) {
      gameEngineRef.current.destroy();
    }

    gameEngineRef.current = new GameEngine(
      containerRef.current,
      canvasRef.current,
      {
        onKillsUpdate: (count) => setKills(count),
        onHealthUpdate: (hp) => setHealth(hp),
        onBotCountUpdate: (remaining) => {
          setEnemiesRemaining(remaining);
        },
        onNetworkUpdate: (payload) => {
          if (socketRef.current && matchModeRef.current === 'duel') {
            socketRef.current.emit('player-update', payload);
          }
        },
        onShootEvent: (payload) => {
          if (socketRef.current && matchModeRef.current === 'duel') {
            socketRef.current.emit('player-shoot', payload);
          }
        },
        onHitOpponent: (damage) => {
          if (socketRef.current && matchModeRef.current === 'duel') {
            socketRef.current.emit('hit-opponent', { damage });
          }
        }
      }
    );

    // Initial setup
    gameEngineRef.current.createGunWidget(currentWeaponRef.current);
    gameEngineRef.current.invertJoystick = invertJoystickRef.current;
    gameEngineRef.current.resetPlayerPosition(startX, startZ);
  };

  const handleJoystickMove = (data: { dx: number; dy: number }) => {
    if (gameEngineRef.current) {
      gameEngineRef.current.joystickValues.dx = data.dx;
      gameEngineRef.current.joystickValues.dy = data.dy;
    }
  };

  const handleJoystickEnd = () => {
    if (gameEngineRef.current) {
      gameEngineRef.current.joystickValues.dx = 0;
      gameEngineRef.current.joystickValues.dy = 0;
    }
  };

  const handleShootTrigger = () => {
    gameEngineRef.current?.shoot();
  };

  const handleJumpTrigger = () => {
    gameEngineRef.current?.jump();
  };

  const handleInvertCheck = (checked: boolean) => {
    setInvertJoystick(checked);
    if (gameEngineRef.current) {
      gameEngineRef.current.invertJoystick = checked;
    }
  };

  const exitToLobby = () => {
    if (shieldTimeoutRef.current) {
      clearTimeout(shieldTimeoutRef.current);
      shieldTimeoutRef.current = null;
    }
    setShieldActive(false);

    if (gameEngineRef.current) {
      gameEngineRef.current.destroy();
      gameEngineRef.current = null;
    }

    if (socketRef.current && matchMode === 'duel') {
      socketRef.current.emit('duel-end');
    }

    setKills(0);
    setHealth(100);
    setGameState('lobby');
    setOpponentDuelInput('');
    setActivePartnerName('');
  };

  const handleRespawn = () => {
    activateShield(6000);
    if (gameEngineRef.current) {
      if (matchMode === 'offline') {
        gameEngineRef.current.resetPlayerPosition(0, 0);
        gameEngineRef.current.spawnOfflineBots();
      } else {
        // Clear duel end triggers and set player coords standard Challenger/Responder positions
        const isChallenger = playersList.some(p => p.id === socketRef.current?.id); // check
        const xCoord = isChallenger ? -25 : 25;
        gameEngineRef.current.resetPlayerPosition(xCoord, 0);
      }
    }
  };

  // Manage viewport resizing listeners
  useEffect(() => {
    const handleWindowResize = () => {
      gameEngineRef.current?.handleResize();
    };

    window.addEventListener('resize', handleWindowResize);
    return () => {
      window.removeEventListener('resize', handleWindowResize);
    };
  }, []);

  return (
    <div className="relative w-full h-full select-none overflow-hidden touch-none bg-[#020203]">
      {/* 1. LOBBY MATCHMAKING DASHBOARD */}
      {gameState === 'lobby' && (
        <MatchMaker
          playersList={playersList}
          displayName={displayName}
          onSaveName={handleSaveProfile => handleSaveName(handleSaveProfile)}
          opponentDuelInput={opponentDuelInput}
          setOpponentDuelInput={setOpponentDuelInput}
          onSendDuel={handleSendDuel}
          onStartOffline={handleStartOffline}
          currentWeapon={currentWeapon}
          onSelectWeapon={handleSelectWeapon}
          invertJoystick={invertJoystick}
          onInvertToggle={handleInvertCheck}
          incomingInvite={incomingInvite}
          onInviteAccept={handleInviteAccept}
          onInviteDecline={handleInviteDecline}
          socketConnected={socketConnected}
        />
      )}

      {/* 2. THREE.JS 3D CANVAS WORLD VIEWPORT */}
      <div 
        ref={containerRef}
        className={`w-full h-full absolute inset-0 bg-[#131124] ${
          gameState === 'playing' ? 'block' : 'hidden md:opacity-0 md:pointer-events-none'
        }`}
      >
        <canvas ref={canvasRef} className="block w-full h-full" />
      </div>

      {/* 3. ACTIVE GAME HUD OVERLAYS */}
      {gameState === 'playing' && (
        <>
          <GameHUD
            kills={kills}
            health={health}
            enemiesRemaining={enemiesRemaining}
            matchMode={matchMode}
            opponentName={activePartnerName}
            currentWeapon={currentWeapon}
            invertJoystick={invertJoystick}
            onInvertToggle={handleInvertCheck}
            onExit={exitToLobby}
            onShoot={handleShootTrigger}
            onJump={handleJumpTrigger}
            isDead={health <= 0}
            onRespawn={handleRespawn}
            shieldActive={shieldActive}
          />

          {/* Fully touch integrated joystick rendered overlay container */}
          {health > 0 && (
            <div className="absolute bottom-12 left-12 z-50 pointer-events-auto">
              <Joystick onMove={handleJoystickMove} onEnd={handleJoystickEnd} />
            </div>
          )}
         </>
       )}
     </div>
   );
 }
