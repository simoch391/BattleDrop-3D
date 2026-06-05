import React, { useRef, useState, useEffect } from 'react';

interface JoystickProps {
  onMove: (values: { dx: number; dy: number }) => void;
  onEnd: () => void;
}

export default function Joystick({ onMove, onEnd }: JoystickProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [stickOffset, setStickOffset] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const activeTouchId = useRef<number | null>(null);

  const handleStart = (clientX: number, clientY: number, touchId: number | null) => {
    setIsDragging(true);
    activeTouchId.current = touchId;
    updateStickPosition(clientX, clientY);
  };

  const updateStickPosition = (clientX: number, clientY: number) => {
    if (!containerRef.current) return;

    const rect = containerRef.current.getBoundingClientRect();
    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;

    const dx = clientX - centerX;
    const dy = clientY - centerY;
    const distance = Math.sqrt(dx * dx + dy * dy);
    
    // Max movement radius for the joystick stick (in pixels)
    const maxRadius = 45;

    let targetX = dx;
    let targetY = dy;

    if (distance > maxRadius) {
      targetX = (dx / distance) * maxRadius;
      targetY = (dy / distance) * maxRadius;
    }

    setStickOffset({ x: targetX, y: targetY });

    // Output normalized direction vector [-1.0, 1.0]
    onMove({
      dx: targetX / maxRadius,
      dy: targetY / maxRadius
    });
  };

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    e.preventDefault();
    const touch = e.changedTouches[0];
    handleStart(touch.clientX, touch.clientY, touch.identifier);
  };

  const handleMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    e.preventDefault();
    handleStart(e.clientX, e.clientY, null);
  };

  useEffect(() => {
    const handleMove = (e: TouchEvent) => {
      if (!isDragging || activeTouchId.current === null) return;
      
      // Find the specific touch that started the joystick drag
      const touch = Array.from(e.touches).find(t => t.identifier === activeTouchId.current);
      if (touch) {
        updateStickPosition(touch.clientX, touch.clientY);
      }
    };

    const handleMouseDrag = (e: MouseEvent) => {
      if (!isDragging || activeTouchId.current !== null) return;
      updateStickPosition(e.clientX, e.clientY);
    };

    const handleRelease = () => {
      if (!isDragging) return;
      setIsDragging(false);
      activeTouchId.current = null;
      setStickOffset({ x: 0, y: 0 });
      onEnd();
    };

    if (isDragging) {
      window.addEventListener('touchmove', handleMove, { passive: false });
      window.addEventListener('mousemove', handleMouseDrag);
      window.addEventListener('touchend', handleRelease);
      window.addEventListener('mouseup', handleRelease);
    }

    return () => {
      window.removeEventListener('touchmove', handleMove);
      window.removeEventListener('mousemove', handleMouseDrag);
      window.removeEventListener('touchend', handleRelease);
      window.removeEventListener('mouseup', handleRelease);
    };
  }, [isDragging, onMove, onEnd]);

  return (
    <div
      ref={containerRef}
      id="joystick-zone"
      onTouchStart={handleTouchStart}
      onMouseDown={handleMouseDown}
      className="w-32 h-32 bg-white/10 border border-white/20 rounded-full flex items-center justify-center relative touch-none select-none cursor-pointer shadow-lg active:bg-white/15 transition-all"
    >
      {/* Outer subtle ticks for direction visual aid */}
      <div className="absolute w-[80%] h-[1px] bg-white/10" />
      <div className="absolute h-[80%] w-[1px] bg-white/10" />
      
      {/* Dynamic sliding joystick head */}
      <div
        id="stick-head"
        style={{
          transform: `translate(${stickOffset.x}px, ${stickOffset.y}px)`,
        }}
        className="w-14 h-14 bg-white hover:bg-neutral-100 rounded-full flex items-center justify-center absolute shadow-[0_10px_20px_rgba(0,0,0,0.4)] pointer-events-none transition-transform duration-75 border-2 border-neutral-300"
      >
        {/* Core tactile grip element */}
        <div className="w-6 h-6 border-2 border-dashed border-neutral-400 rounded-full opacity-60" />
      </div>
    </div>
  );
}
