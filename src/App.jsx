import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Upload, X, RefreshCw, Eye, Trophy, Timer, Move, Music, Volume2, User2 } from 'lucide-react';
import { useDropzone } from 'react-dropzone';

// --- Sound Effects ---
// Using a simple beep/click via Web Audio API for now as external assets might be tricky to load reliably without setup.
// But user asked for "seuk-seuk" (sliding sound).
// Let's create a synthesizer function for a sliding swoosh sound.

const SoundManager = {
  ctx: null,
  init: () => {
    if (!SoundManager.ctx) {
      SoundManager.ctx = new (window.AudioContext || window.webkitAudioContext)();
    }
  },
  playSlide: () => {
    if (!SoundManager.ctx) return;
    const ctx = SoundManager.ctx;
    if (ctx.state === 'suspended') ctx.resume();

    const osc = ctx.createOscillator();
    const gainNode = ctx.createGain();

    osc.connect(gainNode);
    gainNode.connect(ctx.destination);

    // "Seuk" sound: White noise or quick frequency sweep?
    // Let's do a soft frequency sweep to mimic sliding friction
    osc.type = 'sine';
    osc.frequency.setValueAtTime(400, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(100, ctx.currentTime + 0.15);

    gainNode.gain.setValueAtTime(0.1, ctx.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.1);

    osc.start();
    osc.stop(ctx.currentTime + 0.15);
  },
  playWin: () => {
    if (!SoundManager.ctx) return;
    const ctx = SoundManager.ctx;
    const now = ctx.currentTime;

    // Simple victory arpeggio
    [440, 554, 659, 880].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.1, now + i * 0.1);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.1 + 0.5);

      osc.start(now + i * 0.1);
      osc.stop(now + i * 0.1 + 0.5);
    });
  }
};


// --- Helper Functions ---

const shufflePuzzle = (size) => {
  const totalTiles = size * size;
  let tiles = Array.from({ length: totalTiles }, (_, i) => i);

  let emptyIdx = totalTiles - 1;
  let previousIdx = -1;
  const shuffleMoves = size * size * 15;

  for (let i = 0; i < shuffleMoves; i++) {
    const possibleMoves = [];
    const row = Math.floor(emptyIdx / size);
    const col = emptyIdx % size;

    if (row > 0) possibleMoves.push(emptyIdx - size);
    if (row < size - 1) possibleMoves.push(emptyIdx + size);
    if (col > 0) possibleMoves.push(emptyIdx - 1);
    if (col < size - 1) possibleMoves.push(emptyIdx + 1);

    const validMoves = possibleMoves.filter(m => m !== previousIdx);

    if (validMoves.length > 0) {
      const move = validMoves[Math.floor(Math.random() * validMoves.length)];
      [tiles[emptyIdx], tiles[move]] = [tiles[move], tiles[emptyIdx]];
      previousIdx = emptyIdx;
      emptyIdx = move;
    }
  }
  return tiles;
};

// --- Components ---

const ImageUploader = ({ onImageUpload }) => {
  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    accept: { 'image/*': [] },
    multiple: false,
    onDrop: (acceptedFiles) => {
      const file = acceptedFiles[0];
      if (file) {
        const url = URL.createObjectURL(file);
        onImageUpload(url);
      }
    }
  });

  return (
    <div
      {...getRootProps()}
      className={`
        border-4 border-dashed rounded-3xl p-12 py-16 flex flex-col items-center justify-center text-center cursor-pointer transition-all duration-300
        ${isDragActive ? 'border-indigo-500 bg-indigo-50 scale-105' : 'border-slate-300 hover:border-indigo-400 hover:bg-white bg-slate-50'}
      `}
    >
      <input {...getInputProps()} />
      <div className={`p-6 rounded-full mb-4 transition-colors ${isDragActive ? 'bg-indigo-200' : 'bg-indigo-100'}`}>
        <Upload size={32} className="text-indigo-600" />
      </div>
      <p className="text-xl font-bold text-slate-800 mb-2">
        {isDragActive ? 'Drop it here!' : 'Upload Your Character'}
      </p>
      <p className="text-slate-500 font-medium text-sm">Drag & drop or click to select</p>
    </div>
  );
};

const PuzzleBoard = ({ image, size, onReset, onChangeImage }) => {
  const [tiles, setTiles] = useState([]);
  const [moves, setMoves] = useState(0);
  const [solved, setSolved] = useState(false);
  const [startTime, setStartTime] = useState(null);
  const [elapsed, setElapsed] = useState(0);
  const [showOriginal, setShowOriginal] = useState(false);

  useEffect(() => {
    SoundManager.init(); // Initialize audio context on mount
    startNewGame();
  }, [size, image]);

  const startNewGame = () => {
    setTiles(shufflePuzzle(size));
    setMoves(0);
    setSolved(false);
    setElapsed(0);
    setStartTime(Date.now());
  };

  useEffect(() => {
    if (solved) {
      SoundManager.playWin();
      return;
    }
    const interval = setInterval(() => {
      setElapsed(e => e + 1);
    }, 1000);
    return () => clearInterval(interval);
  }, [solved, startTime]);

  const handleTileClick = (currentPos) => {
    if (solved) return;

    const emptyPos = tiles.indexOf(size * size - 1);
    const row = Math.floor(currentPos / size);
    const col = currentPos % size;
    const emptyRow = Math.floor(emptyPos / size);
    const emptyCol = emptyPos % size;

    const isAdjacent = Math.abs(row - emptyRow) + Math.abs(col - emptyCol) === 1;

    if (isAdjacent) {
      // Play Sliding Sound
      SoundManager.playSlide();

      const newTiles = [...tiles];
      [newTiles[currentPos], newTiles[emptyPos]] = [newTiles[emptyPos], newTiles[currentPos]];
      setTiles(newTiles);
      setMoves(m => m + 1);

      const isWin = newTiles.every((val, i) => val === i);
      if (isWin) setSolved(true);
    }
  };

  const getBackgroundStyle = (tileId) => {
    if (tileId === size * size - 1) return {};
    const x = (tileId % size) * (100 / (size - 1));
    const y = Math.floor(tileId / size) * (100 / (size - 1));
    return {
      backgroundImage: `url(${image})`,
      backgroundSize: `${size * 100}%`,
      backgroundPosition: `${x}% ${y}%`
    };
  };

  const tileIds = useMemo(() => Array.from({ length: size * size }, (_, i) => i), [size]);

  return (
    <div className="flex flex-col lg:flex-row gap-8 items-start w-full max-w-6xl mx-auto p-4 select-none animate-in fade-in slide-in-from-bottom-8 duration-500">

      {/* Sidebar Controls */}
      <div className="w-full lg:w-80 flex flex-col gap-6 bg-white p-6 rounded-[2rem] shadow-xl shadow-indigo-100/50 border border-indigo-50/50">
        <div className="flex justify-between items-center mb-2">
          <h2 className="text-xl font-bold text-slate-800 flex items-center gap-2">
            <Trophy size={20} className="text-yellow-500" />
            Stats
          </h2>
          <button onClick={onChangeImage} className="p-2 hover:bg-slate-100 rounded-full text-slate-400 hover:text-red-500 transition-colors" title="Change Image">
            <X size={20} />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div className="bg-gradient-to-br from-indigo-50 to-white border border-indigo-100 p-4 rounded-2xl flex flex-col items-center shadow-sm">
            <span className="text-xs text-indigo-400 uppercase font-black tracking-widest mb-1">Moves</span>
            <span className="text-3xl font-black text-slate-800">{moves}</span>
          </div>
          <div className="bg-gradient-to-br from-amber-50 to-white border border-amber-100 p-4 rounded-2xl flex flex-col items-center shadow-sm">
            <span className="text-xs text-amber-400 uppercase font-black tracking-widest mb-1">Time</span>
            <span className="text-3xl font-black text-slate-800">{new Date(elapsed * 1000).toISOString().substr(14, 5)}</span>
          </div>
        </div>

        <div
          className="relative group cursor-help rounded-2xl overflow-hidden shadow-lg border-4 border-white aspect-square"
          onMouseEnter={() => setShowOriginal(true)}
          onMouseLeave={() => setShowOriginal(false)}
        >
          <img src={image} alt="Original" className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110" />
          <div className="absolute inset-0 bg-black/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity duration-300">
            <div className="bg-white/90 backdrop-blur-md px-4 py-2 rounded-full font-bold text-sm shadow-xl flex items-center gap-2">
              <Eye size={16} /> Peek
            </div>
          </div>
        </div>

        <button
          onClick={startNewGame}
          className="w-full py-4 bg-slate-900 hover:bg-indigo-600 text-white rounded-2xl font-bold flex items-center justify-center gap-2 transition-all active:scale-95 shadow-xl shadow-slate-200"
        >
          <RefreshCw size={20} /> Restart
        </button>

        {solved && (
          <div className="p-4 bg-green-100 text-green-700 rounded-2xl text-center font-bold animate-bounce border border-green-200 shadow-lg">
            🎉 Solved! You're a Genius!
          </div>
        )}
      </div>

      {/* Game Grid Container */}
      <div className="flex-1 w-full bg-white p-4 sm:p-8 rounded-[2.5rem] shadow-2xl shadow-indigo-100 border border-slate-100 flex items-center justify-center relative min-h-[400px]">

        {/* Full Image Overlay */}
        <div
          className={`absolute inset-0 z-50 flex items-center justify-center bg-white/60 backdrop-blur-md transition-opacity duration-300 pointer-events-none ${showOriginal ? 'opacity-100' : 'opacity-0'}`}
        >
          <img src={image} className="w-[80%] h-[80%] object-contain rounded-2xl shadow-2xl scale-100" />
        </div>

        {/* The Grid */}
        <div
          className="relative bg-slate-100 rounded-xl"
          style={{
            width: '100%',
            maxWidth: '600px',
            aspectRatio: '1/1'
          }}
        >
          {tileIds.map((tileId) => {
            const currentPos = tiles.indexOf(tileId);
            const isEmpty = tileId === size * size - 1;

            const row = Math.floor(currentPos / size);
            const col = currentPos % size;
            const top = `${row * (100 / size)}%`;
            const left = `${col * (100 / size)}%`;

            return (
              <div
                key={tileId}
                onClick={() => handleTileClick(currentPos)}
                className={`
                  absolute overflow-hidden transition-all duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)]
                  ${isEmpty ? 'z-0' : 'z-10 cursor-pointer'}
                `}
                style={{
                  top: top,
                  left: left,
                  width: `${100 / size}%`,
                  height: `${100 / size}%`,
                  padding: '4px',
                }}
              >
                {!isEmpty && (
                  <div
                    className={`
                      w-full h-full rounded-xl shadow-[0_4px_10px_rgba(0,0,0,0.1)] border border-black/5
                      ${solved ? 'ring-4 ring-green-400' : 'hover:scale-[0.98]'}
                    `}
                    style={getBackgroundStyle(tileId)}
                  />
                )}
                {isEmpty && (
                  <div className="w-full h-full rounded-xl border-2 border-dashed border-slate-300 bg-slate-50/50" />
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export default function App() {
  const [image, setImage] = useState(null);
  const [size, setSize] = useState(3);

  const samples = [
    { name: "The President", path: "/assets/trump.png", color: "bg-blue-100 text-blue-700" },
    { name: "K-Pop Star", path: "/assets/rose.png", color: "bg-pink-100 text-pink-700" },
    { name: "Mars Visionary", path: "/assets/elon.png", color: "bg-purple-100 text-purple-700" }
  ];

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900 font-sans flex flex-col items-center py-12 px-4">
      {/* Brand */}
      <div className="mb-10 text-center space-y-2">
        <h1 className="text-5xl font-black text-slate-800 tracking-tighter flex items-center justify-center gap-3">
          <div className="bg-indigo-600 text-white px-3 py-1 rounded-xl shadow-lg -rotate-6">P</div>
          uzzle<span className="text-indigo-500">Mash</span>
        </h1>
        <p className="text-slate-400 font-medium">World Class Edition 🌍</p>
      </div>

      {/* Main Flow */}
      <main className="w-full max-w-6xl">
        {!image ? (
          <div className="max-w-screen-md mx-auto space-y-8 animate-in fade-in slide-in-from-bottom-8 duration-700">

            {/* Upload Area */}
            <div className="bg-white p-2 rounded-[3rem] shadow-2xl shadow-indigo-100/50">
              <ImageUploader onImageUpload={setImage} />
            </div>

            {/* Sample Characters */}
            <div className="space-y-4">
              <div className="flex items-center gap-4">
                <div className="h-px bg-slate-200 flex-1"></div>
                <span className="text-slate-400 font-bold text-sm bg-[#F8FAFC] px-2 uppercase tracking-wider">Or Pick a Star</span>
                <div className="h-px bg-slate-200 flex-1"></div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
                {samples.map((sample, idx) => (
                  <div
                    key={idx}
                    onClick={() => setImage(sample.path)}
                    className="group bg-white p-3 rounded-3xl shadow-lg border border-slate-100 hover:shadow-xl hover:-translate-y-1 transition-all cursor-pointer"
                  >
                    <div className="aspect-square rounded-2xl overflow-hidden mb-3 relative">
                      <img src={sample.path} alt={sample.name} className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110" />
                      <div className="absolute inset-0 bg-black/0 group-hover:bg-black/10 transition-colors" />
                    </div>
                    <div className={`py-2 px-4 rounded-xl font-bold text-center ${sample.color} group-hover:saturate-150 transition-all`}>
                      {sample.name}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Difficulty Selector */}
            <div className="flex flex-col items-center gap-4 pt-4">
              <span className="text-slate-400 font-bold uppercase tracking-widest text-xs">Set Difficulty</span>
              <div className="flex gap-4 p-2 bg-white rounded-2xl shadow-sm border border-slate-100">
                {[3, 4, 5].map((s) => (
                  <button
                    key={s}
                    onClick={() => setSize(s)}
                    className={`
                      w-16 h-16 rounded-xl font-black text-xl flex items-center justify-center transition-all
                      ${size === s
                        ? 'bg-slate-900 text-white shadow-lg scale-110'
                        : 'text-slate-400 hover:bg-slate-50'}
                    `}
                  >
                    {s}x{s}
                  </button>
                ))}
              </div>
            </div>

          </div>
        ) : (
          <PuzzleBoard
            image={image}
            size={size}
            onChangeImage={() => setImage(null)}
            onReset={() => { /* reset handled by key/effect */ }}
          />
        )}
      </main>

      <footer className="mt-16 text-center text-slate-400 text-sm">
        Made with ❤️ by Youngja
      </footer>
    </div>
  );
}
