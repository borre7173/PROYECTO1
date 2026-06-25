export interface Vertex {
  id: number;
  origX: number;
  origY: number;
  origZ: number;
  x: number; // Action transformed
  y: number;
  z: number;
  screenX: number;
  screenY: number;
  camZ: number;
  group: string;
}

export interface Face {
  vertices: number[];
  color: string;
  group: string;
}

export interface Edge {
  v1: number;
  v2: number;
  color: string;
  group: string;
}

export class CanvasLocal {
  protected graphics: CanvasRenderingContext2D;
  protected canvas: HTMLCanvasElement;

  // Model Data
  public vertices: Map<number, Vertex> = new Map();
  public faces: Face[] = [];
  public edges: Edge[] = [];

  // Bounding Box
  protected minX = 0; protected maxX = 0;
  protected minY = 0; protected maxY = 0;
  protected minZ = 0; protected maxZ = 0;
  protected centerX = 0; protected centerY = 0; protected centerZ = 0;
  protected maxDim = 1.0;
  protected scaleFactor = 1.0;

  // Camera & Movement state (Yaw, Pitch, Zoom, Pan)
  public rotX = -20;
  public rotY = 45;
  public rotZ = 0;
  public zoom = 1.0;
  public panX = 0;
  public panY = 0;

  // Static visualization settings for clean look
  protected readonly shadingMode = 'mixed'; // Always mixed (Solid + Outlines)
  protected readonly projectionMode = 'perspective'; // Always Perspective
  protected readonly lightDir = { x: 0.5, y: 0.5, z: -1.0 }; // Optimal fixed light direction

  // Action variables
  public actionProgress = 0.0;
  public currentModelType: 'puerta' | 'ventilador' | 'reloj' | 'ventana' | 'custom' = 'puerta';

  // Dragging state
  protected isDragging = false;
  protected lastMouseX = 0;
  protected lastMouseY = 0;
  protected dragButton = 0;

  public onCameraChange: (() => void) | null = null;

  public constructor(g: CanvasRenderingContext2D, canvas: HTMLCanvasElement) {
    this.graphics = g;
    this.canvas = canvas;
    this.setupInteraction();
  }

  // Bind mouse interaction for orbiting and panning
  protected setupInteraction() {
    this.canvas.addEventListener('mousedown', (e: MouseEvent) => {
      this.isDragging = true;
      this.lastMouseX = e.clientX;
      this.lastMouseY = e.clientY;
      this.dragButton = e.button;
      e.preventDefault();
    });

    this.canvas.addEventListener('mousemove', (e: MouseEvent) => {
      if (!this.isDragging) return;

      const deltaX = e.clientX - this.lastMouseX;
      const deltaY = e.clientY - this.lastMouseY;

      this.lastMouseX = e.clientX;
      this.lastMouseY = e.clientY;

      if (this.dragButton === 0) {
        // Orbit: rotate Pitch and Yaw
        this.rotY = (this.rotY + deltaX * 0.5) % 360;
        this.rotX = Math.max(-90, Math.min(90, this.rotX + deltaY * 0.5));
      } else if (this.dragButton === 2) {
        // Pan: shift viewport coordinates
        this.panX += deltaX;
        this.panY -= deltaY;
      }

      if (this.onCameraChange) this.onCameraChange();
      this.paint();
    });

    this.canvas.addEventListener('contextmenu', (e: MouseEvent) => {
      e.preventDefault();
    });

    window.addEventListener('mouseup', () => {
      this.isDragging = false;
    });

    this.canvas.addEventListener('wheel', (e: WheelEvent) => {
      e.preventDefault();
      const zoomFactor = e.deltaY < 0 ? 1.05 : 0.95;
      this.zoom = Math.max(0.1, Math.min(5.0, this.zoom * zoomFactor));

      if (this.onCameraChange) this.onCameraChange();
      this.paint();
    });
  }

  // Load and classify file
  public loadModelFromString(content: string, filename: string) {
    this.vertices.clear();
    this.faces = [];
    this.edges = [];

    // Reset default parameters
    this.rotX = -20;
    this.rotY = 45;
    this.rotZ = 0;
    this.zoom = 1.0;
    this.panX = 0;
    this.panY = 0;
    this.actionProgress = 0.0;

    const lowerName = filename.toLowerCase();
    if (lowerName.includes('puerta')) {
      this.currentModelType = 'puerta';
    } else if (lowerName.includes('reloj')) {
      this.currentModelType = 'reloj';
    } else if (lowerName.includes('ventilador') || lowerName.includes('venti')) {
      this.currentModelType = 'ventilador';
    } else if (lowerName.includes('ventana')) {
      this.currentModelType = 'ventana';
    } else {
      this.currentModelType = 'custom';
    }

    const lines = content.split(/\r?\n/);
    const isVentiFormat = content.includes('--- VÉRTICES') || content.includes('--- CARAS');

    if (isVentiFormat) {
      this.parseVentiFormat(lines);
    } else {
      this.parseStructuredFormat(lines);
    }

    this.computeBoundingBox();
    this.paint();
  }

  // Parses venti.txt format (Vertice/Cara/Arista text lines)
  protected parseVentiFormat(lines: string[]) {
    const vertRegex = /Vértice\s+(\d+)\s+\[Grupo:\s*([a-zA-Z0-9_\s]*?)\s*\]\s*->\s*Original:\s*\(\s*(-?\d+\.?\d*)\s*,\s*(-?\d+\.?\d*)\s*,\s*(-?\d+\.?\d*)\s*\)/i;
    const faceRegex = /Cara\s+(\d+)\s+\[Grupo:\s*(.*?)\s*\]\s*->\s*Vértices:\s*\[(.*?)\]\s*(?:\|\s*Color:\s*([a-zA-Z0-9_#]+))?/i;
    const edgeRegex = /Arista\s+(\d+)\s+\[Grupo:\s*(.*?)\s*\]\s*->\s*Vértice\s+(\d+)\s+a\s+Vértice\s+(\d+)\s*(?:\|\s*Color:\s*([a-zA-Z0-9_#]+))?/i;

    for (let line of lines) {
      line = line.trim();
      if (!line) continue;

      if (vertRegex.test(line)) {
        const match = line.match(vertRegex);
        if (match) {
          const id = parseInt(match[1], 10);
          const group = match[2].trim();
          const ox = parseFloat(match[3]);
          const oy = parseFloat(match[4]);
          const oz = parseFloat(match[5]);
          this.vertices.set(id, {
            id,
            origX: ox, origY: oy, origZ: oz,
            x: ox, y: oy, z: oz,
            screenX: 0, screenY: 0, camZ: 0,
            group
          });
        }
      } else if (faceRegex.test(line)) {
        const match = line.match(faceRegex);
        if (match) {
          const group = match[2].trim();
          const vStr = match[3];
          const color = match[4] ? match[4].trim() : 'default';
          const vIds = vStr.split(',').map(s => parseInt(s.trim(), 10));
          this.faces.push({
            vertices: vIds,
            color,
            group
          });
        }
      } else if (edgeRegex.test(line)) {
        const match = line.match(edgeRegex);
        if (match) {
          const group = match[2].trim();
          const v1 = parseInt(match[3], 10);
          const v2 = parseInt(match[4], 10);
          const color = match[5] ? match[5].trim() : 'default';
          this.edges.push({
            v1, v2, color, group
          });
        }
      }
    }
  }

  // Parses puerta_estructurado_limpio.txt format (Indices + Coordinates, and Faces:)
  protected parseStructuredFormat(lines: string[]) {
    let inFaces = false;

    for (let line of lines) {
      line = line.trim();
      if (!line) continue;

      if (line.toLowerCase().startsWith('faces:')) {
        inFaces = true;
        continue;
      }

      if (!inFaces) {
        const tokens = line.split(/\s+/);
        if (tokens.length >= 4) {
          const id = parseInt(tokens[0], 10);
          const ox = parseFloat(tokens[1]);
          const oy = parseFloat(tokens[2]);
          const oz = parseFloat(tokens[3]);
          if (!isNaN(id) && !isNaN(ox) && !isNaN(oy) && !isNaN(oz)) {
            this.vertices.set(id, {
              id,
              origX: ox, origY: oy, origZ: oz,
              x: ox, y: oy, z: oz,
              screenX: 0, screenY: 0, camZ: 0,
              group: 'default'
            });
          }
        }
      } else {
        let cleanLine = line;
        if (cleanLine.endsWith('.')) {
          cleanLine = cleanLine.slice(0, -1);
        }
        const tokens = cleanLine.trim().split(/\s+/);
        if (tokens.length >= 3) {
          const vIds = tokens.map(s => parseInt(s, 10)).filter(id => !isNaN(id));
          if (vIds.length >= 3) {
            this.faces.push({
              vertices: vIds,
              color: 'default',
              group: 'default'
            });
          }
        }
      }
    }
  }

  // Centering calculations
  protected computeBoundingBox() {
    if (this.vertices.size === 0) return;

    let minX = Infinity; let maxX = -Infinity;
    let minY = Infinity; let maxY = -Infinity;
    let minZ = Infinity; let maxZ = -Infinity;

    this.vertices.forEach(v => {
      if (v.origX < minX) minX = v.origX;
      if (v.origX > maxX) maxX = v.origX;
      if (v.origY < minY) minY = v.origY;
      if (v.origY > maxY) maxY = v.origY;
      if (v.origZ < minZ) minZ = v.origZ;
      if (v.origZ > maxZ) maxZ = v.origZ;
    });

    this.minX = minX; this.maxX = maxX;
    this.minY = minY; this.maxY = maxY;
    this.minZ = minZ; this.maxZ = maxZ;

    this.centerX = (minX + maxX) / 2;
    this.centerY = (minY + maxY) / 2;
    this.centerZ = (minZ + maxZ) / 2;

    this.maxDim = Math.max(maxX - minX, maxY - minY, maxZ - minZ);
    if (this.maxDim === 0) this.maxDim = 1.0;

    const canvasMinDim = Math.min(this.canvas.width, this.canvas.height);
    this.scaleFactor = (canvasMinDim * 0.48) / this.maxDim;
  }

  // Open/Close movement calculations
  public applyActionTransformation() {
    if (this.vertices.size === 0) return;

    this.vertices.forEach(v => {
      let ax = v.origX;
      let ay = v.origY;
      let az = v.origZ;

      if (this.currentModelType === 'puerta') {
        // Door opens outwards around Y hinge
        if (Math.abs(v.origX) <= 0.42 && v.origY >= 0.0) {
          const pivotX = -0.418;
          const pivotZ = 0.005;
          const theta = this.actionProgress * (Math.PI / 2);

          const dx = ax - pivotX;
          const dz = az - pivotZ;

          ax = dx * Math.cos(theta) + dz * Math.sin(theta) + pivotX;
          az = -dx * Math.sin(theta) + dz * Math.cos(theta) + pivotZ;
        }
      } else if (this.currentModelType === 'ventana') {
        // Double sashes swing opposite ways
        const pivotLeftX = -0.545;
        const pivotRightX = 0.545;
        const pivotZ = 0.0;
        const maxAngle = 80 * (Math.PI / 180);

        if (v.origY > 0.055 && Math.abs(v.origX) < 0.545) {
          if (v.origX < 0) {
            const theta = this.actionProgress * maxAngle;
            const dx = ax - pivotLeftX;
            const dz = az - pivotZ;
            ax = dx * Math.cos(theta) + dz * Math.sin(theta) + pivotLeftX;
            az = -dx * Math.sin(theta) + dz * Math.cos(theta) + pivotZ;
          } else {
            const theta = -this.actionProgress * maxAngle;
            const dx = ax - pivotRightX;
            const dz = az - pivotZ;
            ax = dx * Math.cos(theta) + dz * Math.sin(theta) + pivotRightX;
            az = -dx * Math.sin(theta) + dz * Math.cos(theta) + pivotZ;
          }
        }
      } else if (this.currentModelType === 'ventilador') {
        // Blades spin in X-Y plane
        if (v.group === 'aspas' || v.id >= 9) {
          const pivotX = 0.0;
          const pivotY = 1.20;
          const theta = this.actionProgress * 2 * Math.PI;

          const dx = ax - pivotX;
          const dy = ay - pivotY;

          ax = dx * Math.cos(theta) - dy * Math.sin(theta) + pivotX;
          ay = dx * Math.sin(theta) + dy * Math.cos(theta) + pivotY;
        }
      } else if (this.currentModelType === 'reloj') {
        // Hands spin in X-Z plane
        if (v.id >= 1083) {
          const pivotX = 0.0;
          const pivotZ = 0.0;
          const theta = this.actionProgress * 2 * Math.PI;

          const dx = ax - pivotX;
          const dz = az - pivotZ;

          ax = dx * Math.cos(theta) - dz * Math.sin(theta) + pivotX;
          az = dx * Math.sin(theta) + dz * Math.cos(theta) + pivotZ;
        }
      }

      v.x = ax;
      v.y = ay;
      v.z = az;
    });
  }

  // Resets zoom, panning, and rotations
  public resetView() {
    this.rotX = -20;
    this.rotY = 45;
    this.rotZ = 0;
    this.zoom = 1.0;
    this.panX = 0;
    this.panY = 0;
    this.actionProgress = 0.0;
    this.paint();
  }

  // Draw coordinate axes
  protected drawAxes(radX: number, radY: number, radZ: number, scrCenterX: number, scrCenterY: number) {
    const axisLen = this.maxDim * this.scaleFactor * 0.75;
    const axes = [
      { x: axisLen, y: 0, z: 0, color: '#ef4444', label: 'X' },
      { x: 0, y: axisLen, z: 0, color: '#22c55e', label: 'Y' },
      { x: 0, y: 0, z: axisLen, color: '#3b82f6', label: 'Z' }
    ];

    axes.forEach(axis => {
      // 1. Rotate around X (pitch)
      const x1 = axis.x;
      const y1 = axis.y * Math.cos(radX) - axis.z * Math.sin(radX);
      const z1 = axis.y * Math.sin(radX) + axis.z * Math.cos(radX);

      // 2. Rotate around Y (yaw)
      const x2 = x1 * Math.cos(radY) + z1 * Math.sin(radY);
      const y2 = y1;
      const z2 = -x1 * Math.sin(radY) + z1 * Math.cos(radY);

      // 3. Rotate around Z (roll)
      const x3 = x2 * Math.cos(radZ) - y2 * Math.sin(radZ);
      const y3 = x2 * Math.sin(radZ) + y2 * Math.cos(radZ);
      const z3 = z2;

      // Scale X and Y by zoom, but DO NOT scale depth (Z) to prevent perspective distortion when zooming
      const cx = x3 * this.zoom;
      const cy = y3 * this.zoom;
      const cz = z3;

      const d = 800;
      const f = d / (d + cz);
      const sx = scrCenterX + cx * f + this.panX;
      const sy = scrCenterY - cy * f - this.panY;

      const originX = scrCenterX + this.panX;
      const originY = scrCenterY - this.panY;

      this.graphics.beginPath();
      this.graphics.moveTo(originX, originY);
      this.graphics.lineTo(sx, sy);
      this.graphics.strokeStyle = axis.color;
      this.graphics.lineWidth = 2;
      this.graphics.stroke();

      this.graphics.fillStyle = axis.color;
      this.graphics.font = 'bold 11px "Inter", sans-serif';
      this.graphics.fillText(axis.label, sx + 5, sy - 5);
    });
  }

  // Paint call
  public paint() {
    const ctx = this.graphics;
    const cw = this.canvas.width;
    const ch = this.canvas.height;

    // Viewport background
    const gradient = ctx.createLinearGradient(0, 0, 0, ch);
    gradient.addColorStop(0, '#0f172a');
    gradient.addColorStop(1, '#020617');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, cw, ch);

    if (this.vertices.size === 0) {
      ctx.fillStyle = '#94a3b8';
      ctx.font = '16px "Inter", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('Por favor, cargue un archivo local (.txt)', cw / 2, ch / 2);
      return;
    }

    // Apply rotations of active parts
    this.applyActionTransformation();

    const radX = this.rotX * Math.PI / 180;
    const radY = this.rotY * Math.PI / 180;
    const radZ = this.rotZ * Math.PI / 180;

    // Transform and Project vertices
    this.vertices.forEach(v => {
      const x0 = (v.x - this.centerX) * this.scaleFactor;
      const y0 = (v.y - this.centerY) * this.scaleFactor;
      const z0 = (v.z - this.centerZ) * this.scaleFactor;

      // 1. Rotate around X (pitch)
      const x1 = x0;
      const y1 = y0 * Math.cos(radX) - z0 * Math.sin(radX);
      const z1 = y0 * Math.sin(radX) + z0 * Math.cos(radX);

      // 2. Rotate around Y (yaw)
      const x2 = x1 * Math.cos(radY) + z1 * Math.sin(radY);
      const y2 = y1;
      const z2 = -x1 * Math.sin(radY) + z1 * Math.cos(radY);

      // 3. Rotate around Z (roll)
      const x3 = x2 * Math.cos(radZ) - y2 * Math.sin(radZ);
      const y3 = x2 * Math.sin(radZ) + y2 * Math.cos(radZ);
      const z3 = z2;

      // Scale X and Y by zoom, but DO NOT scale depth (Z) to prevent perspective distortion when zooming
      const x4 = x3 * this.zoom;
      const y4 = y3 * this.zoom;
      const z4 = z3;

      const cx = x4;
      const cy = y4;
      const cz = z4;

      const scrCenterX = cw / 2;
      const scrCenterY = ch / 2;

      // Perspective Projection
      const d = 800;
      const f = d / (d + cz);
      v.screenX = scrCenterX + cx * f + this.panX;
      v.screenY = scrCenterY - cy * f - this.panY;
      v.camZ = cz;
    });

    // Draw reference axes
    // this.drawAxes(radX, radY, radZ, cw / 2, ch / 2);

    // Draw solid shaded faces
    this.renderSolidFaces(ctx);
  }

  // Draw face geometries with Painter's Algorithm and Flat Shading
  protected renderSolidFaces(ctx: CanvasRenderingContext2D) {
    const facesToRender = this.faces
      .map(face => {
        let zSum = 0;
        let valid = true;
        const verts: Vertex[] = [];

        for (const vId of face.vertices) {
          const v = this.vertices.get(vId);
          if (!v) {
            valid = false;
            break;
          }
          zSum += v.camZ;
          verts.push(v);
        }

        return {
          face,
          avgZ: zSum / (face.vertices.length || 1),
          vertices: verts,
          valid
        };
      })
      .filter(f => f.valid);

    // Sort by depth (avgZ descending)
    facesToRender.sort((a, b) => b.avgZ - a.avgZ);

    // Static light direction
    const lx = this.lightDir.x;
    const ly = this.lightDir.y;
    const lz = this.lightDir.z;
    const lLen = Math.sqrt(lx*lx + ly*ly + lz*lz);
    const nlx = lx / (lLen || 1);
    const nly = ly / (lLen || 1);
    const nlz = lz / (lLen || 1);

    for (const fObj of facesToRender) {
      const verts = fObj.vertices;
      if (verts.length < 3) continue;

      // Calculate 3D normal vector
      const abX = verts[1].x - verts[0].x;
      const abY = verts[1].y - verts[0].y;
      const abZ = verts[1].z - verts[0].z;

      const acX = verts[2].x - verts[0].x;
      const acY = verts[2].y - verts[0].y;
      const acZ = verts[2].z - verts[0].z;

      const nx = abY * acZ - abZ * acY;
      const ny = abZ * acX - abX * acZ;
      const nz = abX * acY - abY * acX;

      const nLen = Math.sqrt(nx*nx + ny*ny + nz*nz);
      const nnx = nx / (nLen || 1);
      const nny = ny / (nLen || 1);
      const nnz = nz / (nLen || 1);

      // Back-face Winding check
      const a = verts[0];
      const b = verts[1];
      const c = verts[2];
      const area = (b.screenX - a.screenX) * (c.screenY - a.screenY) - (b.screenY - a.screenY) * (c.screenX - a.screenX);

      if (area <= 0) {
        continue; // Cull back-facing polygons
      }

      // Flat shading calculation
      const dot = nnx * nlx + nny * nly + nnz * nlz;
      const brightness = Math.max(0.2, 0.4 + 0.6 * Math.abs(dot));

      // Color mapping
      const baseColor = this.getModelFaceColor(fObj.face, verts);
      const shadedColor = this.shadeColor(baseColor, brightness);

      // Render polygon
      ctx.beginPath();
      ctx.moveTo(verts[0].screenX, verts[0].screenY);
      for (let i = 1; i < verts.length; i++) {
        ctx.lineTo(verts[i].screenX, verts[i].screenY);
      }
      ctx.closePath();
      ctx.fillStyle = shadedColor;
      ctx.fill();

      // Mixed outlines
      ctx.strokeStyle = 'rgba(2, 6, 23, 0.18)';
      ctx.lineWidth = 0.8;
      ctx.stroke();
    }
  }

  // Model-specific color palettes
  protected getModelFaceColor(face: Face, verts: Vertex[]): string {
    const isAspas = face.color === 'aspas' || face.group === 'aspas' || verts.some(v => v.group === 'aspas' || v.id >= 9);

    if (this.currentModelType === 'puerta') {
      const isDoorLeaf = verts.every(v => Math.abs(v.origX) <= 0.42 && v.origY >= 0.0);
      if (isDoorLeaf) {
        return '#b45309'; // Wood brown
      }
      const isKnob = verts.every(v => Math.abs(v.origX) < 0.35 && v.origY > 0.9 && v.origY < 1.1 && Math.abs(v.origZ) > 0.03);
      if (isKnob) {
        return '#cbd5e1'; // Metallic
      }
      return '#475569'; // Slate frame
    }

    if (this.currentModelType === 'ventilador') {
      if (isAspas) {
        return '#38bdf8'; // Sky blue blades
      }
      if (face.color === 'base' || face.group === 'base') {
        return '#1e293b'; // Heavy base slate
      }
      return '#64748b'; // Engine gray
    }

    if (this.currentModelType === 'reloj') {
      const isHand = verts.every(v => v.id >= 1083);
      if (isHand) {
        return '#ef4444'; // Red hand
      }
      const isFrame = verts.some(v => Math.abs(v.origY) < 0.05);
      if (isFrame) {
        return '#d97706'; // Gold border
      }
      return '#f8fafc'; // White dial
    }

    if (this.currentModelType === 'ventana') {
      const isGlass = verts.every(v => Math.abs(v.origZ) < 0.01 && v.origY > 0.1 && v.origY < 1.3 && Math.abs(v.origX) < 0.45);
      if (isGlass) {
        return '#bae6fd';
      }
      return '#f1f5f9';
    }

    return '#4f46e5';
  }

  // Shade helper
  protected shadeColor(colorStr: string, factor: number): string {
    if (colorStr.startsWith('#')) {
      let hex = colorStr.substring(1);
      if (hex.length === 3) {
        hex = hex[0] + hex[0] + hex[1] + hex[1] + hex[2] + hex[2];
      }
      const r = parseInt(hex.substring(0, 2), 16);
      const g = parseInt(hex.substring(2, 4), 16);
      const b = parseInt(hex.substring(4, 6), 16);

      const sr = Math.round(r * factor);
      const sg = Math.round(g * factor);
      const sb = Math.round(b * factor);

      return `rgb(${sr}, ${sg}, ${sb})`;
    }
    return colorStr;
  }
}