import { CanvasLocal, Vertex } from './canvasLocal.js';

let canvas: HTMLCanvasElement;
let graphics: CanvasRenderingContext2D;
let miCanvas: CanvasLocal;

// Animation Loop State
let isAnimating = false;
let animDirection = 1;
let lastTime = 0;
let animationFrameId: number | null = null;

// DOM Cached Elements
const preloadedModels = <HTMLSelectElement | null>document.getElementById('preloadedModels');
const fileUploader = <HTMLInputElement>document.getElementById('fileUploader');
const zoomSlider = <HTMLInputElement>document.getElementById('zoomSlider');
const zoomVal = <HTMLSpanElement>document.getElementById('zoomVal');
const actionSlider = <HTMLInputElement>document.getElementById('actionSlider');
const actionVal = <HTMLSpanElement>document.getElementById('actionVal');
const actionSliderLabel = <HTMLSpanElement>document.getElementById('actionSliderLabel');
const animateBtn = <HTMLButtonElement>document.getElementById('animateBtn');
const animateIcon = <HTMLSpanElement>document.getElementById('animateIcon');
const animateText = <HTMLSpanElement>document.getElementById('animateText');
const resetBtn = <HTMLButtonElement>document.getElementById('resetBtn');
const resetCamBtn = <HTMLButtonElement | null>document.getElementById('resetCamBtn');
const viewportTitle = <HTMLSpanElement | null>document.getElementById('viewportTitle');
const modelStats = <HTMLSpanElement | null>document.getElementById('modelStats');
const coordsTableContainer = <HTMLDivElement>document.getElementById('coordsTableContainer');
const verticesConsole = <HTMLPreElement>document.getElementById('verticesConsole');

let showCoordsTable = true;

// Init Page
function init() {
  canvas = <HTMLCanvasElement>document.getElementById('circlechart');
  graphics = canvas.getContext('2d');
  
  if (!graphics) {
    console.error('Canvas context 2D not found.');
    return;
  }

  miCanvas = new CanvasLocal(graphics, canvas);

  // Sync zoom value on load
  syncZoomUI();

  // On camera scroll zoom or drag, update UI
  miCanvas.onCameraChange = () => {
    syncZoomUI();
    updateCoordinatesTable();
  };

  setupEvents();

  // Draw initial empty canvas waiting for file upload
  miCanvas.paint();
  updateCoordinatesTable();

}

// Bind HTML events
function setupEvents() {
  // Preloaded selector (if exists)
  if (preloadedModels) {
    preloadedModels.addEventListener('change', () => {
      loadModel(preloadedModels.value);
    });
  }

  // Local file uploader
  fileUploader.addEventListener('change', () => {
    const files = fileUploader.files;
    if (!files || files.length === 0) return;
    const file = files[0];
    
    const reader = new FileReader();
    reader.onload = (evt) => {
      const text = evt.target?.result as string;
      if (text) {
        stopAnimation();
        miCanvas.loadModelFromString(text, file.name);
        
        if (viewportTitle) {
          viewportTitle.textContent = `Archivo: ${file.name}`;
        }
        updateModelLabels();
        updateModelStats();
        syncZoomUI();
        updateCoordinatesTable();
      }
    };
    reader.readAsText(file);
  });

  // Zoom slider
  zoomSlider.addEventListener('input', () => {
    miCanvas.zoom = parseFloat(zoomSlider.value);
    zoomVal.textContent = `${Math.round(miCanvas.zoom * 100)}%`;
    miCanvas.paint();
  });

  // Action Slider (Open/Close)
  actionSlider.addEventListener('input', () => {
    miCanvas.actionProgress = parseFloat(actionSlider.value);
    actionVal.textContent = `${Math.round(miCanvas.actionProgress * 100)}%`;
    miCanvas.paint();
    updateCoordinatesTable();
  });

  // Animation Toggle Button
  animateBtn.addEventListener('click', () => {
    if (isAnimating) {
      stopAnimation();
    } else {
      startAnimation();
    }
  });

  // Reset Model & Camera
  resetBtn.addEventListener('click', () => {
    stopAnimation();
    miCanvas.resetView();
    actionSlider.value = '0';
    actionVal.textContent = '0%';
    syncZoomUI();
    updateCoordinatesTable();
  });

  // Reset Camera View (If button exists)
  if (resetCamBtn) {
    resetCamBtn.addEventListener('click', () => {
      miCanvas.resetView();
      syncZoomUI();
      updateCoordinatesTable();
    });
  }

}

// Fetch model text from folder
function loadModel(name: string) {
  stopAnimation();
  if (modelStats) {
    modelStats.textContent = 'Cargando...';
  }
  
  fetch(`./models/${name}.txt`)
    .then(res => {
      if (!res.ok) throw new Error(`Net error loading model: ${res.statusText}`);
      return res.text();
    })
    .then(text => {
      miCanvas.loadModelFromString(text, `${name}.txt`);
      
      let title = 'Puerta 3D';
      if (name === 'ventilador') title = 'Ventilador 3D';
      if (name === 'reloj') title = 'Reloj Cucu 3D';
      
      if (viewportTitle) {
        viewportTitle.textContent = `Lienzo 3D - ${title}`;
      }
      
      updateModelLabels();
      updateModelStats();
      syncZoomUI();
      actionSlider.value = '0';
      actionVal.textContent = '0%';
      updateCoordinatesTable();
    })
    .catch(err => {
      console.error(err);
      if (modelStats) {
        modelStats.textContent = 'Error';
      }
      alert(`No se pudo cargar el modelo "${name}".`);
    });
}

// Stats tag
function updateModelStats() {
  if (!modelStats) return;
  const vCount = miCanvas.vertices.size;
  const fCount = miCanvas.faces.length;
  modelStats.textContent = `Vértices: ${vCount} | Caras: ${fCount}`;
}

// Label updates
function updateModelLabels() {
  const type = miCanvas.currentModelType;
  if (type === 'puerta') {
    actionSliderLabel.textContent = 'Apertura de Puerta';
  } else if (type === 'ventana') {
    actionSliderLabel.textContent = 'Apertura de Ventana';
  } else if (type === 'ventilador') {
    actionSliderLabel.textContent = 'Rotación de Aspas';
  } else if (type === 'reloj') {
    actionSliderLabel.textContent = 'Giro de Manecillas';
  } else {
    actionSliderLabel.textContent = 'Acción / Movimiento';
  }
}

// Sync zoom slider
function syncZoomUI() {
  zoomSlider.value = miCanvas.zoom.toFixed(2);
  zoomVal.textContent = `${Math.round(miCanvas.zoom * 100)}%`;
}

function padLeft(str: string, len: number, char = ' '): string {
  let s = str;
  while (s.length < len) s = char + s;
  return s;
}

function padRight(str: string, len: number, char = ' '): string {
  let s = str;
  while (s.length < len) s = s + char;
  return s;
}

// Render dynamic coordinate list as monospaced terminal text. Optimized to prevent lagging
function updateCoordinatesTable() {
  if (!showCoordsTable || !verticesConsole) return;

  const verts = Array.from(miCanvas.vertices.values());
  const filtered = verts;

  if (filtered.length === 0) {
    verticesConsole.innerHTML = `<span style="color: #ef4444;">No hay vértices.</span>`;
    return;
  }

  const limit = 100;
  const items = filtered.slice(0, limit);
  
  let html = '';
  items.forEach(v => {
    const idStr = padLeft(v.id.toString(), 2, '0');
    const groupStr = padRight(v.group || 'default', 8, ' ');
    
    const ox = padLeft(v.origX.toFixed(2), 5);
    const oy = padLeft(v.origY.toFixed(2), 5);
    const oz = padLeft(v.origZ.toFixed(2), 5);
    
    const cx = padLeft(v.x.toFixed(2), 5);
    const cy = padLeft(v.y.toFixed(2), 5);
    const cz = padLeft(v.z.toFixed(2), 5);
    
    // Formatted matching the user's terminal screenshot style with beautiful syntax coloring
    html += `Vértice <span style="color: #38bdf8">${idStr}</span> [Grupo: <span style="color: #a78bfa">${groupStr}</span>] -> Original: <span style="color: #94a3b8">(${ox}, ${oy}, ${oz})</span> | Actual: <span style="color: #4ade80">(${cx}, ${cy}, ${cz})</span>\n`;
  });

  if (filtered.length > limit) {
    html += `\n<span style="color: #64748b;">-- Mostrando primeros ${limit} de ${filtered.length} vértices. --</span>`;
  }

  verticesConsole.innerHTML = html;
}

// Animation loop
function animate(timestamp: number) {
  if (!lastTime) lastTime = timestamp;
  const deltaSec = (timestamp - lastTime) / 1000;
  lastTime = timestamp;

  if (isAnimating) {
    const type = miCanvas.currentModelType;

    if (type === 'ventilador' || type === 'reloj') {
      // Continuous spinning (full turn every 4 seconds)
      miCanvas.actionProgress = (miCanvas.actionProgress + deltaSec * 0.25) % 1.0;
    } else {
      // Swings back and forth (completes swing in 2 seconds)
      let progress = miCanvas.actionProgress + animDirection * deltaSec * 0.5;

      if (progress >= 1.0) {
        progress = 1.0;
        animDirection = -1;
      } else if (progress <= 0.0) {
        progress = 0.0;
        animDirection = 1;
      }
      miCanvas.actionProgress = progress;
    }

    // Sync UI slider
    actionSlider.value = miCanvas.actionProgress.toString();
    actionVal.textContent = `${Math.round(miCanvas.actionProgress * 100)}%`;

    miCanvas.paint();
    updateCoordinatesTable();
  }

  animationFrameId = requestAnimationFrame(animate);
}

function startAnimation() {
  isAnimating = true;
  animateIcon.textContent = '⏸';
  animateText.textContent = 'Pausar';
  animateBtn.classList.remove('btn-outline-primary');
  animateBtn.classList.add('btn-primary');
  
  lastTime = 0;
  if (!animationFrameId) {
    animationFrameId = requestAnimationFrame(animate);
  }
}

function stopAnimation() {
  isAnimating = false;
  animateIcon.textContent = '▶';
  animateText.textContent = 'Animar';
  animateBtn.classList.remove('btn-primary');
  animateBtn.classList.add('btn-outline-primary');
  
  if (animationFrameId) {
    cancelAnimationFrame(animationFrameId);
    animationFrameId = null;
  }
}

window.addEventListener('DOMContentLoaded', init);