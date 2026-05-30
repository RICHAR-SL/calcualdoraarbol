import React, { useState, useRef, useEffect } from 'react';
import { createWorker } from 'tesseract.js';
import { buildTree, evalTree, assignPositions, buildSteps, sanitizeFormula } from './utils/mathParser';
import { TreeCanvas } from './components/TreeCanvas';

export default function App() {
  const [formula, setFormula] = useState('');
  const [status, setStatus] = useState('Iniciando...');
  const [resultado, setResultado] = useState(null);
  const [treeRoot, setTreeRoot] = useState(null);
  const [history, setHistory] = useState([]);
  
  // Estados para el reproductor de animación
  const [solveSteps, setSolveSteps] = useState([]);
  const [stepIdx, setStepIdx] = useState(-1);
  const [highlightNode, setHighlightNode] = useState(null);
  const [isPlaying, setIsPlaying] = useState(false);

  const videoRef = useRef(null);
  const fileInputRef = useRef(null);
  const workerRef = useRef(null);
  const playbackInterval = useRef(null);

  // Inicializar OCR e Historial local
  useEffect(() => {
    async function loadOCR() {
      try {
        setStatus('Cargando motor analítico offline...');
        const worker = await createWorker('eng');
        await worker.setParameters({ tessedit_char_whitelist: '0123456789+-*/().^ ' });
        workerRef.current = worker;
        setStatus('Motor analítico cargado 100% offline.');
      } catch (e) {
        setStatus('Error al inicializar OCR de forma local.');
      }
    }
    loadOCR();

    // Cargar historial local
    const saved = JSON.parse(localStorage.getItem('mathtree_history') || '[]');
    setHistory(saved);
  }, []);

  // Procesar imagen mediante Tesseract
  const processImage = async (canvasOrImg) => {
    if (!workerRef.current) return setStatus('OCR no listo.', 'error');
    setStatus('⏳ Reconociendo caracteres matemáticos...');
    
    const tmpCanvas = document.createElement('canvas');
    tmpCanvas.width = canvasOrImg.videoWidth || canvasOrImg.naturalWidth || canvasOrImg.width;
    tmpCanvas.height = canvasOrImg.videoHeight || canvasOrImg.naturalHeight || canvasOrImg.height;
    tmpCanvas.getContext('2d').drawImage(canvasOrImg, 0, 0);
    
    const { data: { text } } = await workerRef.current.recognize(tmpCanvas.toDataURL('image/png'));
    const clean = sanitizeFormula(text);
    setFormula(clean);
    setStatus(`✅ Detectado: "${clean}"`);
  };

  const activarCamara = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } } });
      if (videoRef.current) videoRef.current.srcObject = stream;
      setStatus('Cámara del dispositivo sincronizada.');
    } catch (err) {
      setStatus('Error de permisos en cámara nativa.');
    }
  };

  const capturarFrame = () => {
    if (videoRef.current && videoRef.current.srcObject) {
      processImage(videoRef.current);
    }
  };

  const handleFileUpload = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const img = new Image();
    img.src = URL.createObjectURL(file);
    img.onload = () => processImage(img);
  };

  // Construir Estructura de Árbol
  const procesarFormulaLocal = () => {
    if (!formula) return;
    try {
      const root = buildTree(formula);
      assignPositions(root, 0, 0);
      const res = evalTree(root);

      // Limpiar estados previos de animación
      setTreeRoot(root);
      setResultado(parseFloat(res.toFixed(6)));
      const steps = buildSteps(root);
      setSolveSteps(steps);
      setStepIdx(-1);
      setHighlightNode(null);
      if (playbackInterval.current) { clearInterval(playbackInterval.current); setIsPlaying(false); }

      setStatus(`✅ Árbol generado estructuralmente.`);

      // Guardar en historial local
      const entry = { formula, result: parseFloat(res.toFixed(6)), id: Date.now() };
      const updatedHistory = [entry, ...history.filter(h => h.formula !== formula)].slice(0, 20);
      setHistory(updatedHistory);
      localStorage.setItem('mathtree_history', JSON.stringify(updatedHistory));
    } catch (error) {
      setStatus('❌ Error: Estructura sintáctica inválida.');
    }
  };

  // Controles de la Animación Paso a Paso
  const ejecutarSiguientePaso = (currentIndex = stepIdx) => {
    const nextIndex = currentIndex + 1;
    if (nextIndex >= solveSteps.length) {
      setStatus('✅ Árbol completamente resuelto.');
      setIsPlaying(false);
      if (playbackInterval.current) clearInterval(playbackInterval.current);
      return;
    }

    const targetNode = solveSteps[nextIndex];
    targetNode._active = true;
    try {
      targetNode._result = evalTree(targetNode);
      targetNode._solved = true;
      targetNode._active = false;
      const desc = targetNode.op ? `Operación: ${targetNode.op}` : `Hoja: ${targetNode.val}`;
      setStatus(`Paso ${nextIndex + 1}: ${desc}`);
    } catch (e) {
      setStatus(`Error en simulación: ${e.message}`);
    }

    setHighlightNode(targetNode);
    setStepIdx(nextIndex);
  };

  const togglePlay = () => {
    if (isPlaying) {
      clearInterval(playbackInterval.current);
      setIsPlaying(false);
    } else {
      setIsPlaying(true);
      let currentIdx = stepIdx;
      playbackInterval.current = setInterval(() => {
        ejecutarSiguientePaso(currentIdx);
        currentIdx++;
        if (currentIdx >= solveSteps.length - 1) {
          clearInterval(playbackInterval.current);
          setIsPlaying(false);
        }
      }, 900);
    }
  };

  const reiniciarAnimacion = () => {
    if (playbackInterval.current) clearInterval(playbackInterval.current);
    setIsPlaying(false);
    const resetNodes = (node) => {
      if (!node) return;
      delete node._active; delete node._solved; delete node._result;
      resetNodes(node.left); resetNodes(node.right);
    };
    resetNodes(treeRoot);
    setStepIdx(-1);
    setHighlightNode(null);
    setStatus('Animación reiniciada.');
  };

  return (
    <div className="app-container">
      <header style={{ display: 'flex', alignItems: 'center', gap: '12px', borderBottom: '1px solid var(--border)', paddingBottom: '12px' }}>
        <h1 style={{ color: 'var(--accent)' }}>MATHTREE OCR 🌳</h1>
        <span style={{ color: 'var(--muted)', fontSize: '0.8rem' }}>// Arquitectura Limpia Local</span>
      </header>

      {/* PANEL 1: ENTRADA HARDWARE / OCR */}
      <section className="panel">
        <div className="panel-title">// 01 · Captura de Imagen Nativa</div>
        <video ref={videoRef} autoPlay playsInline style={{ width: '100%', maxHeight: '220px', background: '#000', borderRadius: '8px', objectFit: 'contain' }}></video>
        
        <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
          <button className="btn btn-primary" onClick={activarCamara}>📷 Sincronizar Cámara</button>
          <button className="btn btn-secondary" onClick={capturarFrame}>⚡ Escanear Expresión</button>
          <button className="btn" style={{ background: 'var(--border)', color: '#fff' }} onClick={() => fileInputRef.current.click()}>📁 Subir Archivo</button>
          <input type="file" ref={fileInputRef} style={{ display: 'none' }} accept="image/*" onChange={handleFileUpload} />
        </div>

        <div style={{ display: 'flex', gap: '10px', marginTop: '10px' }}>
          <input 
            type="text" 
            value={formula} 
            onChange={(e) => setFormula(e.target.value)}
            placeholder="Fórmula matemática (ej. 5*5/5-5(5+5)*2)" 
            style={{ flex: 1, padding: '12px', background: '#0d1525', border: '1px solid var(--border)', borderRadius: '8px', color: 'var(--accent)', fontFamily: 'inherit', fontSize: '1.1rem' }}
          />
          <button className="btn btn-success" onClick={procesarFormulaLocal}>Construir Árbol</button>
        </div>
        <div style={{ fontSize: '0.8rem', color: 'var(--muted)' }}>{status}</div>
      </section>

      {/* PANEL 2: CANVAS INTERACTIVO Y REPRODUCTOR */}
      <section className="panel">
        <div className="panel-title">// 02 · Renderizador Canvas Gráfico</div>
        <TreeCanvas treeRoot={treeRoot} highlightNode={highlightNode} />
        
        {resultado !== null && (
          <div style={{ textAlign: 'center', fontSize: '2rem', color: 'var(--green)', fontWeight: 'bold', margin: '10px 0' }}>
            <span style={{ color: 'var(--muted)', fontSize: '1rem' }}>Resultado Final = </span>{resultado}
          </div>
        )}

        <div style={{ display: 'flex', gap: '10px', alignItems: 'center', flexWrap: 'wrap' }}>
          <button className="btn btn-primary" onClick={togglePlay} disabled={!treeRoot}>{isPlaying ? '⏸ Pausar' : '▶ Resolver Paso a Paso'}</button>
          <button className="btn btn-secondary" onClick={() => ejecutarSiguientePaso()} disabled={!treeRoot || stepIdx >= solveSteps.length - 1}>⏭ Siguiente</button>
          <button className="btn" style={{ background: 'var(--border)', color: '#fff' }} onClick={reiniciarAnimacion} disabled={!treeRoot}>↺ Reiniciar</button>
        </div>
      </section>

      {/* PANEL 3: HISTORIAL LOCAL */}
      <section className="panel">
        <div className="panel-title">// 03 · Historial de Expresiones Guardadas</div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginTop: '8px', maxHeight: '180px', overflowY: 'auto' }}>
          {history.length === 0 ? (
            <div style={{ color: 'var(--muted)', fontSize: '0.8rem' }}>Sin registros locales en memoria.</div>
          ) : (
            history.map(item => (
              <div 
                key={item.id} 
                onClick={() => { setFormula(item.formula); }}
                style={{ display: 'flex', justifyContent: 'space-between', background: '#0d1525', padding: '8px 12px', borderRadius: '6px', cursor: 'pointer', border: '1px solid transparent' }}
                onMouseEnter={(e) => e.currentTarget.style.borderColor = 'var(--border)'}
                onMouseLeave={(e) => e.currentTarget.style.borderColor = 'transparent'}
              >
                <span style={{ color: 'var(--accent)' }}>{item.formula}</span>
                <span style={{ color: 'var(--green)' }}>= {item.result}</span>
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
}