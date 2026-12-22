import React, { useRef, useState, useEffect } from 'react';

export const VirtualLineCanvas = ({
  streamUrl,
  line = [100, 240, 540, 240],
  entryDirection = 'TOP_TO_BOTTOM',
  onChange,
}) => {
  const containerRef = useRef(null);
  const [coords, setCoords] = useState(line);
  const [draggingPoint, setDraggingPoint] = useState(null); // 'start' or 'end'

  useEffect(() => {
    setCoords(line);
  }, [line]);

  const handleMouseDown = (e, point) => {
    e.stopPropagation();
    setDraggingPoint(point);
  };

  const handleMouseMove = (e) => {
    if (!draggingPoint || !containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const x = Math.max(0, Math.min(640, Math.round(((e.clientX - rect.left) / rect.width) * 640)));
    const y = Math.max(0, Math.min(480, Math.round(((e.clientY - rect.top) / rect.height) * 480)));

    let newCoords;
    if (draggingPoint === 'start') {
      newCoords = [x, y, coords[2], coords[3]];
    } else {
      newCoords = [coords[0], coords[1], x, y];
    }
    setCoords(newCoords);
    if (onChange) onChange(newCoords);
  };

  const handleMouseUp = () => {
    setDraggingPoint(null);
  };

  const [x1, y1, x2, y2] = coords;
  const p1X = (x1 / 640) * 100;
  const p1Y = (y1 / 480) * 100;
  const p2X = (x2 / 640) * 100;
  const p2Y = (y2 / 480) * 100;
  const midX = (p1X + p2X) / 2;
  const midY = (p1Y + p2Y) / 2;

  return (
    <div
      ref={containerRef}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      onMouseLeave={handleMouseUp}
      className="relative w-full aspect-[4/3] max-w-xl mx-auto rounded-xl overflow-hidden border border-slate-700 bg-slate-900 select-none cursor-crosshair shadow-inner"
    >
      {/* Live Stream or background indicator */}
      {streamUrl ? (
        <img
          src={streamUrl}
          alt="Camera Live Stream"
          className="w-full h-full object-cover pointer-events-none"
        />
      ) : (
        <div className="w-full h-full flex flex-col items-center justify-center text-slate-500">
          <p className="text-sm font-medium">Virtual Line Calibration Canvas</p>
          <p className="text-xs text-slate-600 mt-1">Resolution: 640 x 480 px</p>
        </div>
      )}

      {/* SVG Overlay for Virtual Crossing Line */}
      <svg className="absolute inset-0 w-full h-full pointer-events-none">
        {/* Glow Line */}
        <line
          x1={`${p1X}%`}
          y1={`${p1Y}%`}
          x2={`${p2X}%`}
          y2={`${p2Y}%`}
          stroke="#06b6d4"
          strokeWidth="6"
          strokeOpacity="0.4"
        />
        {/* Sharp Line */}
        <line
          x1={`${p1X}%`}
          y1={`${p1Y}%`}
          x2={`${p2X}%`}
          y2={`${p2Y}%`}
          stroke="#22d3ee"
          strokeWidth="2.5"
          strokeDasharray="4 2"
        />
      </svg>

      {/* Draggable Handle P1 (Start Point) */}
      <div
        style={{ left: `${p1X}%`, top: `${p1Y}%` }}
        onMouseDown={(e) => handleMouseDown(e, 'start')}
        className="absolute -translate-x-1/2 -translate-y-1/2 w-6 h-6 rounded-full bg-cyan-400 border-2 border-white shadow-lg cursor-grab active:cursor-grabbing flex items-center justify-center pointer-events-auto hover:scale-125 transition-transform"
        title="Start of Virtual Crossing Line (Click & drag to reposition)"
      >
        <span className="w-2 h-2 rounded-full bg-slate-900" />
      </div>

      {/* Draggable Handle P2 (End Point) */}
      <div
        style={{ left: `${p2X}%`, top: `${p2Y}%` }}
        onMouseDown={(e) => handleMouseDown(e, 'end')}
        className="absolute -translate-x-1/2 -translate-y-1/2 w-6 h-6 rounded-full bg-emerald-400 border-2 border-white shadow-lg cursor-grab active:cursor-grabbing flex items-center justify-center pointer-events-auto hover:scale-125 transition-transform"
        title="End of Virtual Crossing Line (Click & drag to reposition)"
      >
        <span className="w-2 h-2 rounded-full bg-slate-900" />
      </div>

      {/* Direction & Coordinates Label */}
      <div
        style={{ left: `${midX}%`, top: `${midY}%` }}
        className="absolute -translate-x-1/2 -translate-y-7 px-2.5 py-1 rounded bg-slate-900/90 border border-cyan-500/40 text-[11px] font-mono font-semibold text-cyan-300 pointer-events-none whitespace-nowrap shadow-md"
      >
        VIRTUAL LINE | {entryDirection}
      </div>

      {/* Coordinate Badge in Corner */}
      <div className="absolute bottom-2 left-2 px-2.5 py-1 rounded bg-slate-950/80 border border-slate-800 text-[11px] font-mono text-slate-300 pointer-events-none">
        P1: ({x1}, {y1}) &rarr; P2: ({x2}, {y2})
      </div>
    </div>
  );
};
