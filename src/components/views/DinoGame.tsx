import React, { useState, useEffect, useRef } from 'react';

export function DinoGame() {
  const [isJumping, setIsJumping] = useState(false);
  const [gameOver, setGameOver] = useState(false);
  const [score, setScore] = useState(0);
  const dinoRef = useRef<HTMLDivElement>(null);
  const obstacleRef = useRef<HTMLDivElement>(null);

  const jump = () => {
    if (isJumping || gameOver) return;
    setIsJumping(true);
    setTimeout(() => {
      setIsJumping(false);
    }, 280); // Adjusted for slightly longer air time
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Prevent default scrolling for space and up arrow
      if (e.code === 'Space' || e.code === 'ArrowUp') {
        e.preventDefault();
        jump();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isJumping, gameOver]);

  // Collision detection and Scoring
  useEffect(() => {
    if (gameOver) return;

    const checkCollision = setInterval(() => {
      const dino = dinoRef.current;
      const obstacle = obstacleRef.current;

      if (dino && obstacle) {
        const dRect = dino.getBoundingClientRect();
        const oRect = obstacle.getBoundingClientRect();

        // Shrink hitboxes slightly to make it fair (transparent parts of emoji)
        const padding = 12;
        
        if (
          dRect.right - padding > oRect.left + padding &&
          dRect.left + padding < oRect.right - padding &&
          dRect.bottom - padding > oRect.top + padding
        ) {
          setGameOver(true);
        } else {
          setScore(s => s + 1);
        }
      }
    }, 50);

    return () => clearInterval(checkCollision);
  }, [gameOver]);

  const animStyles = `
    @keyframes slideLeft {
      0% { right: -50px; }
      100% { right: 100%; }
    }
    .animate-slide {
      animation: slideLeft 1.2s linear infinite;
    }
  `;

  return (
    <div 
      className="relative w-full h-full bg-slate-950 rounded-2xl overflow-hidden cursor-pointer border border-slate-800 shadow-inner group"
      onClick={jump}
    >
      <style>{animStyles}</style>
      
      {/* Background scenery */}
      <div className="absolute top-4 right-10 text-slate-800 text-2xl">☁️</div>
      <div className="absolute top-12 left-20 text-slate-800 text-xl">☁️</div>

      <div className="absolute top-4 left-4 text-slate-500 font-mono text-sm tracking-widest font-bold">
        SCORE {Math.max(Math.floor(score/10), 0).toString().padStart(5, '0')}
      </div>
      
      {/* Ground */}
      <div className="absolute bottom-8 w-full border-b-2 border-slate-800 border-dashed" />

      {/* Dinosaur Character */}
      <div 
        ref={dinoRef}
        className="absolute left-8 text-4xl will-change-transform"
        style={{
          bottom: '32px',
          transform: isJumping ? 'translateY(-90px) scaleX(-1)' : 'translateY(0) scaleX(-1)',
          transition: 'transform 250ms cubic-bezier(0.4, 0, 1, 1)' 
        }}
      >
        🦖
      </div>

      {/* Obstacle Character */}
      {!gameOver ? (
        <div 
          ref={obstacleRef}
          className="absolute bottom-8 text-4xl animate-slide will-change-transform"
          style={{ right: '-50px' }}
        >
          🌵
        </div>
      ) : (
        <div className="absolute inset-0 bg-slate-950/80 flex flex-col items-center justify-center backdrop-blur-sm z-10 transition-all">
          <p className="text-red-500 font-black text-xl mb-3 tracking-widest drop-shadow-md">GAME OVER</p>
          <button 
            onClick={(e) => { e.stopPropagation(); setGameOver(false); setScore(0); }}
            className="px-6 py-2 bg-slate-100 hover:bg-white text-slate-900 rounded-full font-bold text-sm shadow-xl transition-all"
          >
            Play Again
          </button>
        </div>
      )}
      
      {/* Starting Hint */}
      {!gameOver && score < 20 && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none mt-12">
          <p className="text-slate-600 font-medium animate-pulse text-sm">Press Space or Tap to Jump</p>
        </div>
      )}
    </div>
  );
}
