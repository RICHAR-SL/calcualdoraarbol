import React, { useRef, useEffect, useState } from 'react';

const NODE_R = 26;

export function TreeCanvas({ treeRoot, highlightNode }) {
  const canvasRef = useRef(null);
  const [transform, setTransform] = useState({ scale: 1, offsetX: 0, offsetY: 0 });
  const [isPanning, setIsPanning] = useState(false);
  const lastPos = useRef({ x: 0, y: 0 });
  const lastPinchDist = useRef(null);

  // Redimensionar el canvas automáticamente
  useEffect(() => {
    const canvas = canvasRef.current;
    if (canvas) {
      canvas.width = canvas.offsetWidth;
      canvas.height = canvas.offsetHeight || 420;
      render();
    }
  }, [treeRoot, transform, highlightNode]);

  // Función principal de Renderizado en Canvas
  const render = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    
    if (!treeRoot) return;

    ctx.save();
    // Centramos el origen horizontalmente en el canvas y aplicamos el paneo/zoom
    ctx.translate(canvas.width / 2 + transform.offsetX, 60 + transform.offsetY);
    ctx.scale(transform.scale, transform.scale);

    // Dibujar Aristas primero
    const drawEdges = (node) => {
      if (!node) return;
      const connect = (child) => {
        if (!child) return;
        ctx.beginPath(); ctx.moveTo(node.x, node.y); ctx.lineTo(child.x, child.y);
        ctx.strokeStyle = '#1e3a5f'; ctx.lineWidth = 2; ctx.stroke();
        drawEdges(child);
      };
      connect(node.left); connect(node.right);
    };
    drawEdges(treeRoot);

    // Dibujar Nodos encima
    const drawNodes = (node) => {
      if (!node) return;
      const isHighlight = highlightNode && node === highlightNode;
      const isOp = node.op !== undefined;
      const label = isOp ? (node.op === 'neg' ? '−' : node.op) : String(node.val);

      let fill = isOp ? '#0f2540' : '#0a2010';
      if (isHighlight) fill = '#003355';
      if (node._solved) fill = '#004020';
      if (node._active) fill = '#552200';

      ctx.beginPath();
      ctx.arc(node.x, node.y, NODE_R, 0, Math.PI * 2);
      ctx.fillStyle = fill; ctx.fill();
      ctx.strokeStyle = isHighlight ? '#00d4ff' : (isOp ? '#ff6b35' : '#00ff88');
      ctx.lineWidth = isHighlight ? 3 : 1.5; ctx.stroke();

      ctx.fillStyle = isHighlight ? '#00d4ff' : (isOp ? '#ff6b35' : '#e2e8f0');
      ctx.font = `bold ${label.length > 4 ? 11 : 15}px 'Courier New', monospace`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(label.length > 6 ? label.slice(0, 5) + '…' : label, node.x, node.y);

      if (node._result !== undefined && node._solved) {
        ctx.fillStyle = '#00ff88';
        ctx.font = "bold 12px 'Courier New'";
        ctx.fillText(`= ${node._result}`, node.x, node.y + NODE_R + 14);
      }

      drawNodes(node.left); drawNodes(node.right);
    };
    drawNodes(treeRoot);

    ctx.restore();
  };

  // Eventos de Paneo y Zoom por Mouse
  const handleMouseDown = (e) => { setIsPanning(true); lastPos.current = { x: e.clientX, y: e.clientY }; };
  const handleMouseMove = (e) => {
    if (!isPanning) return;
    setTransform(prev => ({
      ...prev,
      offsetX: prev.offsetX + (e.clientX - lastPos.current.x),
      offsetY: prev.offsetY + (e.clientY - lastPos.current.y)
    }));
    lastPos.current = { x: e.clientX, y: e.clientY };
  };
  const handleWheel = (e) => {
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.1 : 0.9;
    setTransform(prev => ({ ...prev, scale: Math.min(Math.max(prev.scale * factor, 0.2), 4) }));
  };

  // Eventos Táctiles Móviles (Pinch to Zoom & Touch Pan)
  const handleTouchStart = (e) => {
    if (e.touches.length === 2) {
      lastPinchDist.current = Math.hypot(
        e.touches[0].clientX - e.touches[1].clientX,
        e.touches[0].clientY - e.touches[1].clientY
      );
    } else if (e.touches.length === 1) {
      setIsPanning(true);
      lastPos.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
    }
  };

  const handleTouchMove = (e) => {
    if (e.touches.length === 2 && lastPinchDist.current !== null) {
      const dist = Math.hypot(
        e.touches[0].clientX - e.touches[1].clientX,
        e.touches[0].clientY - e.touches[1].clientY
      );
      const factor = dist / lastPinchDist.current;
      setTransform(prev => ({ ...prev, scale: Math.min(Math.max(prev.scale * factor, 0.2), 4) }));
      lastPinchDist.current = dist;
    } else if (e.touches.length === 1 && isPanning) {
      setTransform(prev => ({
        ...prev,
        offsetX: prev.offsetX + (e.touches[0].clientX - lastPos.current.x),
        offsetY: prev.offsetY + (e.touches[0].clientY - lastPos.current.y)
      }));
      lastPos.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
    }
  };

  return (
    <canvas
      ref={canvasRef}
      id="treeCanvas"
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      onMouseUp={() => setIsPanning(false)}
      onMouseLeave={() => setIsPanning(false)}
      onWheel={handleWheel}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={() => { setIsPanning(false); lastPinchDist.current = null; }}
      style={{ width: '100%', height: '420px', background: '#070c18', borderRadius: '8px', cursor: isPanning ? 'grabbing' : 'grab', touchAction: 'none' }}
    />
  );
}