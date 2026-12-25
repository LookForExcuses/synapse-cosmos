import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import type {
  AgentDepartment,
  AgentNode,
  ClusterStats,
  GraphNode,
  GraphViewMode,
  ThemePreset,
  UiLanguage,
  VaultSnapshot,
  ZoomPreset,
} from '../core/types';
import {
  buildNoteSplineTracks,
  COMET_TRAIL_STEPS,
  computeArcControlPoints,
  createGlowTexture,
  createIridescentOrbMaterial,
  resolveScreenLabelCollisions,
  writeCometTrailVertices,
  type ScreenLabelBox,
  type SplinePulseTrack,
} from './cosmosShaders';
import { isLabelVisibleAtZoom } from '../core/vaultSearch';
import { UI_COPY } from './i18n';

interface PlanetaryCanvasProps {
  snapshot: VaultSnapshot;
  preset: ThemePreset;
  viewMode: GraphViewMode;
  zoomPreset: ZoomPreset;
  showAllLinks: boolean;
  autoOrbit: boolean;
  pulseNonce?: number;
  focusPoint?: [number, number, number] | null;
  lang: UiLanguage;
  selectedClusterId: string | null;
  selectedNodeId: string | null;
  selectedDepartmentId?: string | null;
  selectedAgentId?: string | null;
  onSelectCluster: (clusterId: string | null) => void;
  onSelectNode: (node: GraphNode | null) => void;
  onSelectDepartment?: (departmentId: string | null) => void;
  onSelectAgent?: (agent: AgentNode | null) => void;
}

interface LabelEntry {
  id: string;
  worldPos: THREE.Vector3;
  kind: 'cluster' | 'department' | 'agent';
  title: string;
  subtitle: string;
  accent: string;
  clusterId?: string;
  departmentId?: string;
  agent?: AgentNode;
}

const ZOOM_DISTANCES: Record<ZoomPreset, number> = {
  far: 54,
  mid: 32,
  close: 16.5,
};

function toEditorialColor(hex: string, isDark: boolean): THREE.Color {
  const c = new THREE.Color(hex);
  if (!isDark) {
    // Ground vibrant hexes into warm mineral ceramic ink tones on alabaster paper
    c.lerp(new THREE.Color('#2d2924'), 0.22);
  }
  return c;
}

function createCubicCurvePoints(
  from: [number, number, number],
  to: [number, number, number],
  segments = 20,
  liftFactor = 0.22,
): THREE.Vector3[] {
  const [p0, p1, p2, p3] = computeArcControlPoints(from, to, liftFactor);
  return new THREE.CubicBezierCurve3(p0, p1, p2, p3).getPoints(segments);
}

interface EngineState {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  controls: OrbitControls;
  glowTex: THREE.CanvasTexture | null;
  worldGroup: THREE.Group;
  highlightGroup: THREE.Group;
  // Dynamic objects updated inside the 60fps loop:
  orbShaderMat: THREE.ShaderMaterial | null;
  orbMesh: THREE.Mesh | null;
  innerMesh: THREE.Mesh | null;
  coronaSprite: THREE.Sprite | null;
  outerAuraSprite: THREE.Sprite | null;
  shockwaveRing: THREE.LineLoop | null;
  gyroRing1: THREE.Mesh | null;
  gyroRing2: THREE.Mesh | null;
  gyroRing3: THREE.Mesh | null;
  starField: THREE.Points | null;
  emberField: THREE.Points | null;
  mistPoints: THREE.Points | null;
  orbitalGroup: THREE.Group | null;
  animatedDepts: Array<{
    mesh: THREE.Mesh;
    halo: THREE.LineLoop;
    baseY: number;
    phase: number;
  }>;
  animatedAgentGlows: Array<{
    sprite: THREE.Sprite;
    baseScale: number;
    baseOpacity: number;
    phase: number;
  }>;
  reticleRing: THREE.LineLoop | null;
  packetGeo: THREE.BufferGeometry | null;
  pulseTracks: SplinePulseTrack[];
  clusterHitMeshes: THREE.Mesh[];
  deptHitMeshes: THREE.Mesh[];
  agentHitMeshes: THREE.Mesh[];
  noteInstancedMesh: THREE.InstancedMesh | null;
  nodeIndexLookup: GraphNode[];
  contentDisposables: { dispose: () => void }[];
}

export const PlanetaryCanvas: React.FC<PlanetaryCanvasProps> = React.memo(({
  snapshot,
  preset,
  viewMode,
  zoomPreset,
  showAllLinks,
  autoOrbit,
  pulseNonce = 0,
  focusPoint = null,
  lang,
  selectedClusterId,
  selectedNodeId,
  selectedDepartmentId = null,
  selectedAgentId = null,
  onSelectCluster,
  onSelectNode,
  onSelectDepartment,
  onSelectAgent,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const labelContainerRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<EngineState | null>(null);
  const [hoveredClusterId, setHoveredClusterId] = useState<string | null>(null);
  const [hoveredNodeId, setHoveredNodeId] = useState<string | null>(null);
  const [hoveredDeptId, setHoveredDeptId] = useState<string | null>(null);
  const [hoveredAgentId, setHoveredAgentId] = useState<string | null>(null);
  const [webglUnavailable, setWebglUnavailable] = useState(false);

  const copy = UI_COPY[lang];

  const nodeMap = useMemo(() => {
    const map = new Map<string, GraphNode>();
    snapshot.notes.forEach((n) => map.set(n.id, n));
    return map;
  }, [snapshot.notes]);

  const clusterMap = useMemo(() => {
    const map = new Map<string, ClusterStats>();
    snapshot.clusters.forEach((c) => map.set(c.id, c));
    return map;
  }, [snapshot.clusters]);

  const desiredZoomDistRef = useRef<number | null>(null);
  const desiredTargetRef = useRef<THREE.Vector3 | null>(null);
  const orbPulseRef = useRef<number>(0.45);
  const shockwaveRef = useRef<number>(0.02);
  const autoOrbitRef = useRef(autoOrbit);
  autoOrbitRef.current = autoOrbit;

  const viewModeRef = useRef(viewMode);
  viewModeRef.current = viewMode;
  const isDarkRef = useRef(preset.isDark);
  isDarkRef.current = preset.isDark;

  const onSelectClusterRef = useRef(onSelectCluster);
  onSelectClusterRef.current = onSelectCluster;
  const onSelectNodeRef = useRef(onSelectNode);
  onSelectNodeRef.current = onSelectNode;
  const onSelectDepartmentRef = useRef(onSelectDepartment);
  onSelectDepartmentRef.current = onSelectDepartment;
  const onSelectAgentRef = useRef(onSelectAgent);
  onSelectAgentRef.current = onSelectAgent;

  const activeFocusCluster = hoveredClusterId ?? selectedClusterId;
  const activeFocusNode = hoveredNodeId ?? selectedNodeId;
  const activeFocusDept = hoveredDeptId ?? selectedDepartmentId;
  const activeFocusAgent = hoveredAgentId ?? selectedAgentId;

  useEffect(() => {
    desiredZoomDistRef.current = ZOOM_DISTANCES[zoomPreset];
    orbPulseRef.current = Math.max(orbPulseRef.current, 0.55);
  }, [zoomPreset]);

  useEffect(() => {
    orbPulseRef.current = 1.0;
    shockwaveRef.current = 0.001;
  }, [pulseNonce, viewMode]);

  // Smooth camera target fly-to when user jumps to a node/agent via search or neighbor link
  useEffect(() => {
    if (focusPoint) {
      desiredTargetRef.current = new THREE.Vector3(...focusPoint);
    } else {
      desiredTargetRef.current = new THREE.Vector3(-4.2, 0, 0);
    }
  }, [focusPoint]);

  useEffect(() => {
    if (!autoOrbit || viewMode !== 'planetary' || snapshot.clusters.length === 0) {
      return;
    }
    let idx = 0;
    const timer = window.setInterval(() => {
      const next = snapshot.clusters[idx % snapshot.clusters.length];
      if (next) setHoveredClusterId(next.id);
      idx += 1;
    }, 3800);
    return () => window.clearInterval(timer);
  }, [autoOrbit, viewMode, snapshot.clusters]);

  const labels = useMemo<LabelEntry[]>(() => {
    if (viewMode === 'planetary') {
      return snapshot.clusters.map((c) => ({
        id: `cluster-${c.id}`,
        worldPos: new THREE.Vector3(c.position[0], c.position[1] + 2.35, c.position[2]),
        kind: 'cluster',
        title: c.label,
        subtitle: `${c.noteCount} ${copy.notesUnit} · ${c.islandCount} ${copy.islandsUnit}`,
        accent: c.color,
        clusterId: c.id,
      }));
    }

    const items: LabelEntry[] = [];
    snapshot.departments.forEach((dept: AgentDepartment) => {
      items.push({
        id: `dept-${dept.id}`,
        worldPos: new THREE.Vector3(dept.position[0], dept.position[1] + 1.9, dept.position[2]),
        kind: 'department',
        title: dept.label,
        subtitle: `${dept.agents.length} ${copy.agentsUnit}`,
        accent: dept.color,
        departmentId: dept.id,
      });
      dept.agents.forEach((agent) => {
        items.push({
          id: `agent-${agent.id}`,
          worldPos: new THREE.Vector3(agent.position[0], agent.position[1] + 1.15, agent.position[2]),
          kind: 'agent',
          title: agent.name,
          subtitle: `${agent.model} · ${agent.status}`,
          accent: agent.status === 'active' ? preset.accent : dept.color,
          departmentId: dept.id,
          agent,
        });
      });
    });
    return items;
  }, [viewMode, snapshot.clusters, snapshot.departments, copy, preset.accent]);

  const labelsRef = useRef<LabelEntry[]>(labels);
  labelsRef.current = labels;

  const labelSizesRef = useRef<Map<string, { w: number; h: number }>>(new Map());
  useEffect(() => {
    const labelRoot = labelContainerRef.current;
    if (!labelRoot) return;
    const nextSizes = new Map<string, { w: number; h: number }>();
    const ch = labelRoot.children;
    for (let i = 0; i < ch.length; i++) {
      const el = ch[i] as HTMLElement;
      const lbl = labels[i];
      if (lbl) {
        nextSizes.set(lbl.id, {
          w: Math.min(200, Math.max(95, el.offsetWidth || 135)),
          h: Math.max(24, el.offsetHeight || 30),
        });
      }
    }
    labelSizesRef.current = nextSizes;
  }, [labels]);

  // 1. Mount persistent WebGLRenderer ONCE (never recreate on UI toggles!)
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: false,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglUnavailable(true);
      return;
    }

    setWebglUnavailable(false);
    const width = container.clientWidth || 1280;
    const height = container.clientHeight || 800;

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.setSize(width, height);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(44, width / height, 0.1, 320);
    const initialDist = ZOOM_DISTANCES.far;
    camera.position.set(-4.2, initialDist * 0.54, initialDist * 0.85);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(-4.2, 0, 0);
    controls.enableDamping = true;
    controls.dampingFactor = 0.055;
    controls.minDistance = 8;
    controls.maxDistance = 88;
    controls.maxPolarAngle = Math.PI * 0.88;

    const cancelZoomLerp = () => {
      desiredZoomDistRef.current = null;
      desiredTargetRef.current = null;
    };
    controls.addEventListener('start', cancelZoomLerp);

    const glowTex = createGlowTexture(64);
    const worldGroup = new THREE.Group();
    const highlightGroup = new THREE.Group();
    scene.add(worldGroup);
    scene.add(highlightGroup);

    const engine: EngineState = {
      renderer,
      scene,
      camera,
      controls,
      glowTex,
      worldGroup,
      highlightGroup,
      orbShaderMat: null,
      orbMesh: null,
      innerMesh: null,
      coronaSprite: null,
      outerAuraSprite: null,
      shockwaveRing: null,
      gyroRing1: null,
      gyroRing2: null,
      gyroRing3: null,
      starField: null,
      emberField: null,
      mistPoints: null,
      orbitalGroup: null,
      animatedDepts: [],
      animatedAgentGlows: [],
      reticleRing: null,
      packetGeo: null,
      pulseTracks: [],
      clusterHitMeshes: [],
      deptHitMeshes: [],
      agentHitMeshes: [],
      noteInstancedMesh: null,
      nodeIndexLookup: [],
      contentDisposables: [],
    };
    engineRef.current = engine;

    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2(-999, -999);

    const handlePointerMove = (e: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

      raycaster.setFromCamera(pointer, camera);

      if (viewModeRef.current === 'agents') {
        const agentHits = raycaster.intersectObjects(engine.agentHitMeshes);
        if (agentHits.length > 0) {
          const agent = agentHits[0]?.object.userData.agent as AgentNode | undefined;
          const deptId = agentHits[0]?.object.userData.departmentId as string | undefined;
          setHoveredAgentId(agent?.id ?? null);
          setHoveredDeptId(deptId ?? null);
          renderer.domElement.style.cursor = 'pointer';
          return;
        }
        const deptHits = raycaster.intersectObjects(engine.deptHitMeshes);
        if (deptHits.length > 0) {
          const deptId = deptHits[0]?.object.userData.departmentId as string | undefined;
          setHoveredAgentId(null);
          setHoveredDeptId(deptId ?? null);
          renderer.domElement.style.cursor = 'pointer';
          return;
        }
        setHoveredAgentId(null);
        setHoveredDeptId(null);
        renderer.domElement.style.cursor = 'grab';
        return;
      }

      if (engine.noteInstancedMesh) {
        const noteHits = raycaster.intersectObject(engine.noteInstancedMesh);
        if (noteHits.length > 0 && noteHits[0]?.instanceId !== undefined) {
          const hitNode = engine.nodeIndexLookup[noteHits[0].instanceId];
          if (hitNode) {
            setHoveredNodeId(hitNode.id);
            setHoveredClusterId(hitNode.clusterId);
            renderer.domElement.style.cursor = 'pointer';
            return;
          }
        }
      }

      const clusterHits = raycaster.intersectObjects(engine.clusterHitMeshes);
      if (clusterHits.length > 0) {
        const cid = clusterHits[0]?.object.userData.clusterId as string | undefined;
        setHoveredNodeId(null);
        setHoveredClusterId(cid ?? null);
        renderer.domElement.style.cursor = 'pointer';
      } else {
        setHoveredNodeId(null);
        if (!autoOrbitRef.current) setHoveredClusterId(null);
        renderer.domElement.style.cursor = 'grab';
      }
    };

    const handleClick = () => {
      raycaster.setFromCamera(pointer, camera);

      if (viewModeRef.current === 'agents') {
        const agentHits = raycaster.intersectObjects(engine.agentHitMeshes);
        if (agentHits.length > 0) {
          const agent = agentHits[0]?.object.userData.agent as AgentNode | undefined;
          const deptId = agentHits[0]?.object.userData.departmentId as string | undefined;
          if (agent) {
            orbPulseRef.current = 0.95;
            shockwaveRef.current = 0.001;
            onSelectAgentRef.current?.(agent);
            if (deptId) onSelectDepartmentRef.current?.(deptId);
            return;
          }
        }
        const deptHits = raycaster.intersectObjects(engine.deptHitMeshes);
        if (deptHits.length > 0) {
          const deptId = deptHits[0]?.object.userData.departmentId as string | undefined;
          if (deptId) {
            orbPulseRef.current = 0.78;
            shockwaveRef.current = 0.001;
            onSelectDepartmentRef.current?.(deptId);
          }
        }
        return;
      }

      if (engine.noteInstancedMesh) {
        const noteHits = raycaster.intersectObject(engine.noteInstancedMesh);
        if (noteHits.length > 0 && noteHits[0]?.instanceId !== undefined) {
          const hitNode = engine.nodeIndexLookup[noteHits[0].instanceId];
          if (hitNode) {
            orbPulseRef.current = 0.9;
            shockwaveRef.current = 0.001;
            onSelectNodeRef.current(hitNode);
            onSelectClusterRef.current(hitNode.clusterId);
            return;
          }
        }
      }
      const clusterHits = raycaster.intersectObjects(engine.clusterHitMeshes);
      if (clusterHits.length > 0) {
        const cid = clusterHits[0]?.object.userData.clusterId as string | undefined;
        if (cid) {
          orbPulseRef.current = 0.78;
          shockwaveRef.current = 0.001;
          onSelectClusterRef.current(cid);
        }
      }
    };

    renderer.domElement.addEventListener('pointermove', handlePointerMove);
    renderer.domElement.addEventListener('click', handleClick);

    let lastResizeW = width;
    let lastResizeH = height;
    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth || 1280;
      const h = container.clientHeight || 800;
      if (w === lastResizeW && h === lastResizeH) return;
      lastResizeW = w;
      lastResizeH = h;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', handleResize);
    const resizeObserver =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(handleResize) : null;
    resizeObserver?.observe(container);

    let rafId = 0;
    const projVec = new THREE.Vector3();
    const tmpVec = new THREE.Vector3();
    const dirVec = new THREE.Vector3();
    const clock = new THREE.Clock();
    const smoothedPos = new Map<string, { x: number; y: number }>();
    const lastDomPos = new Map<string, { x: number; y: number }>();

    const animate = () => {
      rafId = window.requestAnimationFrame(animate);
      const dt = Math.min(clock.getDelta(), 0.05);
      const elapsed = clock.elapsedTime;

      orbPulseRef.current *= Math.exp(-3.4 * dt);
      if (engine.orbShaderMat) {
        engine.orbShaderMat.uniforms.uTime!.value = elapsed;
        engine.orbShaderMat.uniforms.uPulse!.value = orbPulseRef.current;
      }

      if (engine.orbMesh) {
        engine.orbMesh.rotation.y = elapsed * 0.22;
        const breathe = 1 + Math.sin(elapsed * 2.1) * 0.025 + orbPulseRef.current * 0.07;
        engine.orbMesh.scale.setScalar(breathe);
      }
      if (engine.innerMesh) {
        engine.innerMesh.rotation.y = -elapsed * 0.46;
        engine.innerMesh.rotation.x = Math.sin(elapsed * 0.6) * 0.28;
      }
      if (engine.coronaSprite) {
        const baseS = isDarkRef.current ? 12.8 : 9.4;
        const s = baseS + Math.sin(elapsed * 2.2) * 0.85 + orbPulseRef.current * 3.4;
        engine.coronaSprite.scale.set(s, s, 1);
      }
      if (engine.outerAuraSprite) {
        const baseS = isDarkRef.current ? 20.5 : 14.5;
        const s = baseS + Math.cos(elapsed * 1.35) * 1.15 + orbPulseRef.current * 4.2;
        engine.outerAuraSprite.scale.set(s, s, 1);
      }
      if (engine.shockwaveRing) {
        const mat = engine.shockwaveRing.material as THREE.LineBasicMaterial;
        if (shockwaveRef.current > 0 && shockwaveRef.current < 1) {
          shockwaveRef.current = Math.min(1, shockwaveRef.current + dt * 0.78);
          const p = shockwaveRef.current;
          const easeOut = 1 - Math.pow(1 - p, 3);
          engine.shockwaveRing.scale.setScalar(1 + easeOut * 9.5);
          mat.opacity = (1 - p) * (isDarkRef.current ? 0.72 : 0.45);
          engine.shockwaveRing.visible = true;
        } else {
          // Subtle ambient periodic ripple
          const ambientP = (elapsed * 0.22) % 1;
          const easeOut = 1 - Math.pow(1 - ambientP, 2.2);
          engine.shockwaveRing.scale.setScalar(1 + easeOut * 4.8);
          mat.opacity = (1 - ambientP) * (isDarkRef.current ? 0.34 : 0.18);
          engine.shockwaveRing.visible = true;
        }
      }

      if (engine.gyroRing1) engine.gyroRing1.rotation.z = elapsed * 0.38;
      if (engine.gyroRing2) engine.gyroRing2.rotation.z = -elapsed * 0.28;
      if (engine.gyroRing3) engine.gyroRing3.rotation.y = elapsed * 0.31;
      if (engine.starField) engine.starField.rotation.y = elapsed * 0.011;
      if (engine.emberField) {
        engine.emberField.rotation.y = -elapsed * 0.032;
        engine.emberField.position.y = Math.sin(elapsed * 0.55) * 0.35;
      }
      if (engine.mistPoints) engine.mistPoints.rotation.y = -elapsed * 0.018;
      if (engine.orbitalGroup) engine.orbitalGroup.rotation.y = Math.sin(elapsed * 0.11) * 0.038;

      for (let i = 0; i < engine.animatedDepts.length; i++) {
        const d = engine.animatedDepts[i]!;
        const bob = Math.sin(elapsed * 1.45 + d.phase) * 0.22;
        d.mesh.position.y = d.baseY + bob;
        d.mesh.rotation.y = elapsed * 0.55 + d.phase;
        d.mesh.rotation.z = Math.sin(elapsed * 0.7 + d.phase) * 0.16;
        d.halo.position.y = d.baseY + bob;
        d.halo.rotation.z = elapsed * 0.48 + d.phase;
      }

      for (let i = 0; i < engine.animatedAgentGlows.length; i++) {
        const g = engine.animatedAgentGlows[i]!;
        const pulse = 1 + Math.sin(elapsed * 2.6 + g.phase) * 0.18;
        g.sprite.scale.set(g.baseScale * pulse, g.baseScale * pulse, 1);
        (g.sprite.material as THREE.SpriteMaterial).opacity =
          g.baseOpacity * (0.82 + 0.18 * Math.sin(elapsed * 2.6 + g.phase));
      }

      if (engine.reticleRing) {
        engine.reticleRing.rotation.z = elapsed * 0.9;
        const rs = 1 + Math.sin(elapsed * 3.2) * 0.08;
        engine.reticleRing.scale.setScalar(rs);
      }

      if (engine.packetGeo && engine.pulseTracks.length > 0) {
        const posAttr = engine.packetGeo.getAttribute('position') as THREE.BufferAttribute;
        writeCometTrailVertices(
          engine.pulseTracks,
          elapsed,
          posAttr,
          tmpVec,
          COMET_TRAIL_STEPS,
          0.0135,
        );
      }

      if (desiredTargetRef.current !== null) {
        const targetDist = controls.target.distanceTo(desiredTargetRef.current);
        if (targetDist < 0.05) {
          controls.target.copy(desiredTargetRef.current);
          desiredTargetRef.current = null;
        } else {
          controls.target.lerp(desiredTargetRef.current, 1 - Math.exp(-6.0 * dt));
        }
      }

      if (desiredZoomDistRef.current !== null) {
        dirVec.subVectors(camera.position, controls.target);
        const curDist = dirVec.length();
        const targetDist = desiredZoomDistRef.current;
        if (Math.abs(curDist - targetDist) < 0.08) {
          dirVec.normalize().multiplyScalar(targetDist);
          camera.position.copy(controls.target).add(dirVec);
          desiredZoomDistRef.current = null;
        } else if (curDist > 0.01) {
          const nextDist = THREE.MathUtils.lerp(
            curDist,
            targetDist,
            1 - Math.exp(-7.0 * dt),
          );
          dirVec.normalize().multiplyScalar(nextDist);
          camera.position.copy(controls.target).add(dirVec);
        }
      }

      if (autoOrbitRef.current) {
        controls.autoRotate = true;
        controls.autoRotateSpeed = 0.65;
      } else {
        controls.autoRotate = false;
      }

      controls.update();

      renderer.render(scene, camera);

      const labelRoot = labelContainerRef.current;
      const curLabels = labelsRef.current;
      if (labelRoot && curLabels.length > 0) {
        const w = container.clientWidth || 1280;
        const h = container.clientHeight || 800;
        const children = labelRoot.children;
        const visibleBoxes: ScreenLabelBox[] = [];
        const labelVisibility = new Map<string, boolean>();

        for (let i = 0; i < children.length; i++) {
          const label = curLabels[i];
          if (!label) continue;

          projVec.copy(label.worldPos).project(camera);
          const behind = projVec.z > 1 || projVec.z < -1;
          labelVisibility.set(label.id, !behind);

          if (!behind) {
            const rawX = (projVec.x * 0.5 + 0.5) * w;
            const rawY = (-projVec.y * 0.5 + 0.5) * h;
            const size = labelSizesRef.current.get(label.id) ?? { w: 135, h: 30 };
            visibleBoxes.push({
              id: label.id,
              x: rawX,
              y: rawY,
              width: size.w,
              height: size.h,
            });
          }
        }

        const resolved = resolveScreenLabelCollisions(visibleBoxes, w, h, 3);
        const resolvedMap = new Map(resolved.map((b) => [b.id, b]));
        const smoothAlpha = 1 - Math.exp(-16 * dt);

        for (let i = 0; i < children.length; i++) {
          const el = children[i] as HTMLElement;
          const label = curLabels[i];
          if (!label) continue;

          const visible = labelVisibility.get(label.id);
          const box = resolvedMap.get(label.id);
          if (!visible || !box) {
            if (el.style.opacity !== '0') {
              el.style.opacity = '0';
              el.style.pointerEvents = 'none';
            }
            continue;
          }

          const prev = smoothedPos.get(label.id) ?? { x: box.x, y: box.y };
          const dx = box.x - prev.x;
          const dy = box.y - prev.y;
          const sx = Math.abs(dx) < 0.45 ? box.x : prev.x + dx * smoothAlpha;
          const sy = Math.abs(dy) < 0.45 ? box.y : prev.y + dy * smoothAlpha;
          smoothedPos.set(label.id, { x: sx, y: sy });

          if (el.style.opacity !== '') el.style.opacity = '';
          if (el.style.pointerEvents !== 'auto') el.style.pointerEvents = 'auto';

          const written = lastDomPos.get(label.id);
          if (!written || Math.abs(sx - written.x) > 0.15 || Math.abs(sy - written.y) > 0.15) {
            lastDomPos.set(label.id, { x: sx, y: sy });
            el.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -50%)`;
          }
        }
      }
    };
    animate();

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', handleResize);
      resizeObserver?.disconnect();
      controls.removeEventListener('start', cancelZoomLerp);
      renderer.domElement.removeEventListener('pointermove', handlePointerMove);
      renderer.domElement.removeEventListener('click', handleClick);
      engine.contentDisposables.forEach((d) => d.dispose());
      glowTex?.dispose();
      controls.dispose();
      renderer.dispose();
      engineRef.current = null;
    };
  }, []);

  // 2. Swap scene world geometry smoothly whenever mode, theme, links, or snapshot change
  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;

    const {
      renderer,
      scene,
      worldGroup,
      glowTex,
      contentDisposables,
    } = engine;

    // Clear previous world geometry safely
    while (worldGroup.children.length > 0) {
      worldGroup.remove(worldGroup.children[0]!);
    }
    contentDisposables.forEach((d) => d.dispose());
    contentDisposables.length = 0;

    engine.clusterHitMeshes = [];
    engine.deptHitMeshes = [];
    engine.agentHitMeshes = [];
    engine.animatedDepts = [];
    engine.animatedAgentGlows = [];
    engine.coronaSprite = null;
    engine.outerAuraSprite = null;
    engine.shockwaveRing = null;
    engine.gyroRing3 = null;
    engine.emberField = null;
    engine.noteInstancedMesh = null;
    engine.nodeIndexLookup = [];
    engine.pulseTracks = [];

    renderer.toneMappingExposure = preset.isDark ? 1.22 : 1.05;
    renderer.setClearColor(new THREE.Color(preset.bgCanvas), 1);
    scene.fog = new THREE.FogExp2(preset.bgCanvas, preset.isDark ? 0.0068 : 0.003);

    if (!preset.isDark) {
      // Daylight architectural studio lighting for soft matte ceramic spheres
      const hemi = new THREE.HemisphereLight('#fffdf8', '#c6bdb0', 1.45);
      const key = new THREE.DirectionalLight('#fff8eb', 1.55);
      key.position.set(18, 28, 16);
      const fill = new THREE.DirectionalLight('#e8e2d7', 0.55);
      fill.position.set(-16, 10, -14);
      worldGroup.add(hemi, key, fill);
      contentDisposables.push(hemi, key, fill);
    }

    // Starfield
    const starCount = 720;
    const starPos = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const r = 34 + ((i * 89) % 58);
      const theta = i * 2.39996;
      const phi = (((i * 23) % 100) / 100) * Math.PI;
      starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      starPos[i * 3 + 1] = r * Math.cos(phi) * 0.58;
      starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    const starMat = new THREE.PointsMaterial({
      color: preset.isDark ? '#e2e8f0' : '#64748b',
      size: 0.44,
      map: glowTex ?? undefined,
      transparent: true,
      depthWrite: false,
      blending: preset.isDark ? THREE.AdditiveBlending : THREE.NormalBlending,
      opacity: preset.isDark ? 0.48 : 0.3,
    });
    const starField = new THREE.Points(starGeo, starMat);
    worldGroup.add(starField);
    engine.starField = starField;
    contentDisposables.push(starGeo, starMat);

    // Floating orbital ember motes (adds depth & luminous scintillation in both light & dark themes)
    const emberCount = 140;
    const emberPos = new Float32Array(emberCount * 3);
    for (let i = 0; i < emberCount; i++) {
      const a = i * 2.39996;
      const rad = 5 + ((i * 7.3) % 26);
      emberPos[i * 3] = Math.cos(a) * rad;
      emberPos[i * 3 + 1] = (((i * 19) % 100) / 100 - 0.5) * 9.5;
      emberPos[i * 3 + 2] = Math.sin(a) * rad;
    }
    const emberGeo = new THREE.BufferGeometry();
    emberGeo.setAttribute('position', new THREE.BufferAttribute(emberPos, 3));
    const emberMat = new THREE.PointsMaterial({
      color: preset.accent,
      size: preset.isDark ? 0.65 : 0.42,
      map: glowTex ?? undefined,
      transparent: true,
      depthWrite: false,
      blending: preset.isDark ? THREE.AdditiveBlending : THREE.NormalBlending,
      opacity: preset.isDark ? 0.62 : 0.36,
    });
    const emberField = new THREE.Points(emberGeo, emberMat);
    worldGroup.add(emberField);
    engine.emberField = emberField;
    contentDisposables.push(emberGeo, emberMat);

    // Subtle atmospheric nebula mist (enhanced depth in dark themes; soft warm halo in daylight)
    if (preset.isDark) {
      const mistCount = 44;
      const mistPos = new Float32Array(mistCount * 3);
      for (let i = 0; i < mistCount; i++) {
        const a = i * 2.39996;
        const rad = 4 + ((i * 5) % 19);
        mistPos[i * 3] = Math.cos(a) * rad;
        mistPos[i * 3 + 1] = ((i % 5) - 2) * 1.1;
        mistPos[i * 3 + 2] = Math.sin(a) * rad;
      }
      const mistGeo = new THREE.BufferGeometry();
      mistGeo.setAttribute('position', new THREE.BufferAttribute(mistPos, 3));
      const mistMat = new THREE.PointsMaterial({
        color: preset.accent,
        size: 14.5,
        map: glowTex ?? undefined,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        opacity: 0.042,
      });
      const mistPoints = new THREE.Points(mistGeo, mistMat);
      worldGroup.add(mistPoints);
      engine.mistPoints = mistPoints;
      contentDisposables.push(mistGeo, mistMat);
    } else {
      engine.mistPoints = null;
    }

    // Concentric orbital rings + precision radar ticks
    const orbitalGroup = new THREE.Group();
    const ringRadii = viewMode === 'planetary' ? [11.5, 19.5, 27.5] : [14.5, 22.5];
    ringRadii.forEach((radius, idx) => {
      const pts: THREE.Vector3[] = [];
      const segments = 160;
      for (let i = 0; i < segments; i++) {
        const a = (i / segments) * Math.PI * 2;
        pts.push(new THREE.Vector3(Math.cos(a) * radius, 0, Math.sin(a) * radius));
      }
      const ringGeo = new THREE.BufferGeometry().setFromPoints(pts);
      const ringMat = new THREE.LineBasicMaterial({
        color: preset.ringColor,
        transparent: true,
        opacity: preset.isDark ? 0.34 - idx * 0.06 : 0.55 - idx * 0.1,
      });
      const loop = new THREE.LineLoop(ringGeo, ringMat);
      loop.rotation.x = idx % 2 === 0 ? 0.035 : -0.035;
      orbitalGroup.add(loop);
      contentDisposables.push(ringGeo, ringMat);

      const tickPts: THREE.Vector3[] = [];
      const tickCount = 36;
      for (let t = 0; t < tickCount; t++) {
        const a = (t / tickCount) * Math.PI * 2;
        const inner = radius - 0.18;
        const outer = radius + (t % 3 === 0 ? 0.42 : 0.18);
        tickPts.push(
          new THREE.Vector3(Math.cos(a) * inner, 0, Math.sin(a) * inner),
          new THREE.Vector3(Math.cos(a) * outer, 0, Math.sin(a) * outer),
        );
      }
      const tickGeo = new THREE.BufferGeometry().setFromPoints(tickPts);
      const tickMat = new THREE.LineBasicMaterial({
        color: preset.accent,
        transparent: true,
        opacity: preset.isDark ? 0.14 : 0.2,
      });
      const ticks = new THREE.LineSegments(tickGeo, tickMat);
      ticks.rotation.x = loop.rotation.x;
      orbitalGroup.add(ticks);
      contentDisposables.push(tickGeo, tickMat);
    });
    worldGroup.add(orbitalGroup);
    engine.orbitalGroup = orbitalGroup;

    // Central Iridescent Refractive Orb + Gyroscope Rings
    const coreGroup = new THREE.Group();
    const orbGeo = new THREE.SphereGeometry(2.05, 40, 28);
    const orbShaderMat = createIridescentOrbMaterial(
      preset.coreColor,
      preset.accentSecondary,
      preset.isDark,
    );
    const orbMesh = new THREE.Mesh(orbGeo, orbShaderMat);

    const innerGeo = new THREE.IcosahedronGeometry(1.18, 0);
    const innerMat = new THREE.MeshBasicMaterial({
      color: preset.coreColor,
      wireframe: true,
      transparent: true,
      opacity: preset.isDark ? 0.36 : 0.28,
    });
    const innerMesh = new THREE.Mesh(innerGeo, innerMat);

    const gyroGeo1 = new THREE.TorusGeometry(2.85, 0.014, 8, 96);
    const gyroMat1 = new THREE.MeshBasicMaterial({
      color: preset.isDark ? preset.accent : '#171614',
      transparent: true,
      opacity: preset.isDark ? 0.48 : 0.24,
    });
    const gyroRing1 = new THREE.Mesh(gyroGeo1, gyroMat1);
    gyroRing1.rotation.set(Math.PI * 0.38, 0.25, 0);

    const gyroGeo2 = new THREE.TorusGeometry(3.38, 0.013, 8, 96);
    const gyroMat2 = new THREE.MeshBasicMaterial({
      color: preset.isDark ? preset.accentSecondary : preset.accentSecondary,
      transparent: true,
      opacity: preset.isDark ? 0.44 : 0.28,
    });
    const gyroRing2 = new THREE.Mesh(gyroGeo2, gyroMat2);
    gyroRing2.rotation.set(-Math.PI * 0.28, -0.4, 0.1);

    const gyroGeo3 = new THREE.TorusGeometry(3.92, 0.009, 8, 96);
    const gyroMat3 = new THREE.MeshBasicMaterial({
      color: preset.isDark ? preset.coreColor : '#171614',
      transparent: true,
      opacity: preset.isDark ? 0.28 : 0.14,
    });
    const gyroRing3 = new THREE.Mesh(gyroGeo3, gyroMat3);
    gyroRing3.rotation.set(Math.PI * 0.16, 0.72, -0.3);

    const shockPts: THREE.Vector3[] = [];
    for (let i = 0; i < 84; i++) {
      const a = (i / 84) * Math.PI * 2;
      shockPts.push(new THREE.Vector3(Math.cos(a) * 2.32, 0, Math.sin(a) * 2.32));
    }
    const shockGeo = new THREE.BufferGeometry().setFromPoints(shockPts);
    const shockMat = new THREE.LineBasicMaterial({
      color: preset.accent,
      transparent: true,
      depthWrite: false,
      blending: preset.isDark ? THREE.AdditiveBlending : THREE.NormalBlending,
      opacity: 0.35,
    });
    const shockwaveRing = new THREE.LineLoop(shockGeo, shockMat);

    coreGroup.add(orbMesh, innerMesh, gyroRing1, gyroRing2, gyroRing3, shockwaveRing);
    if (glowTex) {
      const spriteMat = new THREE.SpriteMaterial({
        map: glowTex,
        color: preset.coreColor,
        transparent: true,
        opacity: preset.isDark ? 0.88 : 0.34,
        blending: preset.isDark ? THREE.AdditiveBlending : THREE.NormalBlending,
        depthWrite: false,
      });
      const corona = new THREE.Sprite(spriteMat);
      corona.scale.set(preset.isDark ? 14.0 : 9.4, preset.isDark ? 14.0 : 9.4, 1);
      coreGroup.add(corona);
      engine.coronaSprite = corona;
      contentDisposables.push(spriteMat);

      const auraMat = new THREE.SpriteMaterial({
        map: glowTex,
        color: preset.accentSecondary,
        transparent: true,
        opacity: preset.isDark ? 0.36 : 0.16,
        blending: preset.isDark ? THREE.AdditiveBlending : THREE.NormalBlending,
        depthWrite: false,
      });
      const outerAura = new THREE.Sprite(auraMat);
      outerAura.scale.set(preset.isDark ? 22.0 : 14.5, preset.isDark ? 22.0 : 14.5, 1);
      coreGroup.add(outerAura);
      engine.outerAuraSprite = outerAura;
      contentDisposables.push(auraMat);
    }
    worldGroup.add(coreGroup);
    engine.orbShaderMat = orbShaderMat;
    engine.orbMesh = orbMesh;
    engine.innerMesh = innerMesh;
    engine.gyroRing1 = gyroRing1;
    engine.gyroRing2 = gyroRing2;
    engine.gyroRing3 = gyroRing3;
    engine.shockwaveRing = shockwaveRing;
    contentDisposables.push(
      orbGeo,
      orbShaderMat,
      innerGeo,
      innerMat,
      gyroGeo1,
      gyroMat1,
      gyroGeo2,
      gyroMat2,
      gyroGeo3,
      gyroMat3,
      shockGeo,
      shockMat,
    );

    const pulseTracks: SplinePulseTrack[] = [];

    if (viewMode === 'planetary') {
      const notes = snapshot.notes;
      const sphereGeo = new THREE.SphereGeometry(preset.isDark ? 0.11 : 0.18, 12, 10);
      const sphereMat = preset.isDark
        ? new THREE.MeshBasicMaterial({ color: 0xffffff })
        : new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.36, metalness: 0.03 });
      const noteInstancedMesh = new THREE.InstancedMesh(
        sphereGeo,
        sphereMat,
        Math.max(notes.length, 1),
      );

      const haloPositions = new Float32Array(Math.max(notes.length, 1) * 3);
      const haloColors = new Float32Array(Math.max(notes.length, 1) * 3);
      const dummy = new THREE.Object3D();
      const color = new THREE.Color();

      notes.forEach((note, idx) => {
        engine.nodeIndexLookup.push(note);
        dummy.position.set(note.position[0], note.position[1], note.position[2]);
        const scale = note.dueForReview ? note.size * 1.45 : note.size;
        dummy.scale.setScalar(scale);
        dummy.updateMatrix();
        noteInstancedMesh.setMatrixAt(idx, dummy.matrix);

        const cluster = clusterMap.get(note.clusterId);
        const hex = note.dueForReview
          ? preset.accent
          : (cluster?.color ?? preset.textMuted);
        color.copy(toEditorialColor(hex, preset.isDark));
        if (note.dueForReview && preset.isDark) {
          color.multiplyScalar(1.55);
        }
        noteInstancedMesh.setColorAt(idx, color);

        haloPositions[idx * 3] = note.position[0];
        haloPositions[idx * 3 + 1] = note.position[1];
        haloPositions[idx * 3 + 2] = note.position[2];
        haloColors[idx * 3] = color.r;
        haloColors[idx * 3 + 1] = color.g;
        haloColors[idx * 3 + 2] = color.b;
      });
      noteInstancedMesh.instanceMatrix.needsUpdate = true;
      if (noteInstancedMesh.instanceColor) {
        noteInstancedMesh.instanceColor.needsUpdate = true;
      }
      worldGroup.add(noteInstancedMesh);
      engine.noteInstancedMesh = noteInstancedMesh;
      contentDisposables.push(sphereGeo, sphereMat);

      if (glowTex) {
        const haloGeo = new THREE.BufferGeometry();
        haloGeo.setAttribute('position', new THREE.BufferAttribute(haloPositions, 3));
        haloGeo.setAttribute('color', new THREE.BufferAttribute(haloColors, 3));
        const haloMat = new THREE.PointsMaterial({
          size: preset.isDark ? 1.85 : 0.95,
          map: glowTex,
          vertexColors: true,
          transparent: true,
          depthWrite: false,
          blending: preset.isDark ? THREE.AdditiveBlending : THREE.NormalBlending,
          opacity: preset.isDark ? 0.78 : 0.38,
        });
        worldGroup.add(new THREE.Points(haloGeo, haloMat));
        contentDisposables.push(haloGeo, haloMat);
      }

      snapshot.clusters.forEach((cluster) => {
        const ringPts: THREE.Vector3[] = [];
        for (let s = 0; s < 56; s++) {
          const a = (s / 56) * Math.PI * 2;
          ringPts.push(new THREE.Vector3(Math.cos(a) * 2.5, 0, Math.sin(a) * 2.5));
        }
        const haloLineGeo = new THREE.BufferGeometry().setFromPoints(ringPts);
        const haloLineMat = new THREE.LineBasicMaterial({
          color: cluster.color,
          transparent: true,
          opacity: 0.22,
        });
        const halo = new THREE.LineLoop(haloLineGeo, haloLineMat);
        halo.position.set(...cluster.position);
        worldGroup.add(halo);
        contentDisposables.push(haloLineGeo, haloLineMat);

        const hitGeo = new THREE.SphereGeometry(3.0, 12, 10);
        const hitMat = new THREE.MeshBasicMaterial({ visible: false });
        const hitSphere = new THREE.Mesh(hitGeo, hitMat);
        hitSphere.position.set(...cluster.position);
        hitSphere.userData = { clusterId: cluster.id };
        worldGroup.add(hitSphere);
        engine.clusterHitMeshes.push(hitSphere);
        contentDisposables.push(hitGeo, hitMat);
      });

      const edgesToRender = showAllLinks
        ? snapshot.edges
        : snapshot.edges.filter((e, idx) => e.crossCluster || idx % 2 === 0);
      const mergedPts: THREE.Vector3[] = [];
      edgesToRender.forEach((edge) => {
        const src = nodeMap.get(edge.source);
        const dst = nodeMap.get(edge.target);
        if (!src || !dst) return;
        const pts = createCubicCurvePoints(src.position, dst.position, 12);
        for (let i = 0; i < pts.length - 1; i++) {
          mergedPts.push(pts[i]!, pts[i + 1]!);
        }
      });
      if (mergedPts.length > 0) {
        const edgeGeo = new THREE.BufferGeometry().setFromPoints(mergedPts);
        const idleMat = new THREE.LineBasicMaterial({
          color: preset.beamIdle,
          transparent: true,
          opacity: showAllLinks ? 0.26 : 0.13,
        });
        worldGroup.add(new THREE.LineSegments(edgeGeo, idleMat));
        contentDisposables.push(edgeGeo, idleMat);
      }

      pulseTracks.push(
        ...buildNoteSplineTracks(
          snapshot.edges,
          nodeMap,
          preset.accent,
          preset.accentSecondary,
          64,
        ),
      );
    } else {
      snapshot.departments.forEach((dept, dIdx) => {
        // Structural polyhedron differentiates department orchestrator hubs from agent spheres
        const deptGeo = new THREE.OctahedronGeometry(preset.isDark ? 0.56 : 0.78, 0);
        const deptColor = toEditorialColor(dept.color, preset.isDark);
        if (preset.isDark) deptColor.multiplyScalar(1.35);
        const deptMat = preset.isDark
          ? new THREE.MeshBasicMaterial({ color: deptColor })
          : new THREE.MeshStandardMaterial({
              color: deptColor,
              roughness: 0.28,
              metalness: 0.08,
              flatShading: true,
            });
        const deptOrb = new THREE.Mesh(deptGeo, deptMat);
        deptOrb.position.set(...dept.position);
        worldGroup.add(deptOrb);
        contentDisposables.push(deptGeo, deptMat);

        // Orbiting halo ring around each department hub
        const dRingPts: THREE.Vector3[] = [];
        for (let s = 0; s < 36; s++) {
          const a = (s / 36) * Math.PI * 2;
          dRingPts.push(new THREE.Vector3(Math.cos(a) * 1.18, 0, Math.sin(a) * 1.18));
        }
        const dRingGeo = new THREE.BufferGeometry().setFromPoints(dRingPts);
        const dRingMat = new THREE.LineBasicMaterial({
          color: preset.isDark ? dept.color : toEditorialColor(dept.color, false),
          transparent: true,
          opacity: preset.isDark ? 0.52 : 0.36,
        });
        const dRing = new THREE.LineLoop(dRingGeo, dRingMat);
        dRing.position.set(...dept.position);
        dRing.rotation.x = Math.PI * 0.38;
        worldGroup.add(dRing);
        contentDisposables.push(dRingGeo, dRingMat);
        engine.animatedDepts.push({
          mesh: deptOrb,
          halo: dRing,
          baseY: dept.position[1],
          phase: dIdx * 1.15,
        });

        const deptHitGeo = new THREE.SphereGeometry(1.75, 10, 8);
        const deptHitMat = new THREE.MeshBasicMaterial({ visible: false });
        const deptHit = new THREE.Mesh(deptHitGeo, deptHitMat);
        deptHit.position.set(...dept.position);
        deptHit.userData = { departmentId: dept.id };
        worldGroup.add(deptHit);
        engine.deptHitMeshes.push(deptHit);
        contentDisposables.push(deptHitGeo, deptHitMat);

        if (glowTex) {
          const sMat = new THREE.SpriteMaterial({
            map: glowTex,
            color: dept.color,
            transparent: true,
            opacity: preset.isDark ? 0.85 : 0.42,
            blending: preset.isDark ? THREE.AdditiveBlending : THREE.NormalBlending,
            depthWrite: false,
          });
          const sp = new THREE.Sprite(sMat);
          sp.position.set(...dept.position);
          const baseScale = preset.isDark ? 4.2 : 3.2;
          sp.scale.set(baseScale, baseScale, 1);
          worldGroup.add(sp);
          contentDisposables.push(sMat);
          engine.animatedAgentGlows.push({
            sprite: sp,
            baseScale,
            baseOpacity: sMat.opacity,
            phase: dIdx * 0.9,
          });
        }

        const [cp0, cp1, cp2, cp3] = computeArcControlPoints([0, 0, 0], dept.position, 0.18);
        const corePts = new THREE.CubicBezierCurve3(cp0, cp1, cp2, cp3).getPoints(24);
        const coreGeo = new THREE.BufferGeometry().setFromPoints(corePts);
        const coreLineMat = new THREE.LineBasicMaterial({
          color: preset.isDark ? dept.color : toEditorialColor(dept.color, false),
          transparent: true,
          opacity: preset.isDark ? 0.48 : 0.56,
        });
        worldGroup.add(new THREE.Line(coreGeo, coreLineMat));
        contentDisposables.push(coreGeo, coreLineMat);

        pulseTracks.push({
          p0: cp0,
          p1: cp1,
          p2: cp2,
          p3: cp3,
          phase: (dIdx * 0.27) % 1,
          speed: 0.24,
          color: new THREE.Color(dept.color),
        });

        dept.agents.forEach((agent, aIdx) => {
          const isActive = agent.status === 'active';
          const agentGeo = new THREE.SphereGeometry(
            preset.isDark ? (isActive ? 0.26 : 0.18) : isActive ? 0.36 : 0.26,
            16,
            14,
          );
          const agentClr = toEditorialColor(isActive ? preset.accent : dept.color, preset.isDark);
          if (isActive && preset.isDark) agentClr.multiplyScalar(1.65);
          const agentMat = preset.isDark
            ? new THREE.MeshBasicMaterial({ color: agentClr })
            : new THREE.MeshStandardMaterial({
                color: agentClr,
                roughness: 0.32,
                metalness: 0.05,
              });
          const agentMesh = new THREE.Mesh(agentGeo, agentMat);
          agentMesh.position.set(...agent.position);
          worldGroup.add(agentMesh);
          contentDisposables.push(agentGeo, agentMat);

          const agentHitGeo = new THREE.SphereGeometry(1.15, 10, 8);
          const agentHitMat = new THREE.MeshBasicMaterial({ visible: false });
          const agentHit = new THREE.Mesh(agentHitGeo, agentHitMat);
          agentHit.position.set(...agent.position);
          agentHit.userData = { agent, departmentId: dept.id };
          worldGroup.add(agentHit);
          engine.agentHitMeshes.push(agentHit);
          contentDisposables.push(agentHitGeo, agentHitMat);

          if (glowTex && (isActive || preset.isDark)) {
            const aSMat = new THREE.SpriteMaterial({
              map: glowTex,
              color: isActive ? preset.accent : dept.color,
              transparent: true,
              opacity: preset.isDark ? (isActive ? 0.9 : 0.45) : 0.44,
              blending: preset.isDark ? THREE.AdditiveBlending : THREE.NormalBlending,
              depthWrite: false,
            });
            const aSp = new THREE.Sprite(aSMat);
            aSp.position.set(...agent.position);
            const baseScale = preset.isDark ? (isActive ? 2.9 : 1.7) : 2.1;
            aSp.scale.set(baseScale, baseScale, 1);
            worldGroup.add(aSp);
            contentDisposables.push(aSMat);
            engine.animatedAgentGlows.push({
              sprite: aSp,
              baseScale,
              baseOpacity: aSMat.opacity,
              phase: dIdx * 0.8 + aIdx * 1.3,
            });
          }

          const [bp0, bp1, bp2, bp3] = computeArcControlPoints(
            dept.position,
            agent.position,
            0.12,
          );
          const branchPts = new THREE.CubicBezierCurve3(bp0, bp1, bp2, bp3).getPoints(18);
          const branchGeo = new THREE.BufferGeometry().setFromPoints(branchPts);
          const lineClr = preset.isDark ? dept.color : toEditorialColor(dept.color, false);
          const branchMat = isActive
            ? new THREE.LineBasicMaterial({
                color: lineClr,
                transparent: true,
                opacity: preset.isDark ? 0.62 : 0.68,
              })
            : new THREE.LineDashedMaterial({
                color: lineClr,
                dashSize: 0.38,
                gapSize: 0.24,
                transparent: true,
                opacity: preset.isDark ? 0.34 : 0.45,
              });
          const branchLine = new THREE.Line(branchGeo, branchMat);
          if (!isActive) branchLine.computeLineDistances();
          worldGroup.add(branchLine);
          contentDisposables.push(branchGeo, branchMat);

          if (agent.status !== 'idle') {
            pulseTracks.push({
              p0: bp0,
              p1: bp1,
              p2: bp2,
              p3: bp3,
              phase: ((dIdx * 3 + aIdx) * 0.37) % 1,
              speed: isActive ? 0.42 : 0.19,
              color: new THREE.Color(isActive ? preset.accent : dept.color),
            });
          }
        });
      });
    }

    const totalPacketVerts = Math.max(pulseTracks.length * COMET_TRAIL_STEPS, 1);
    const packetPos = new Float32Array(totalPacketVerts * 3);
    const packetColors = new Float32Array(totalPacketVerts * 3);
    pulseTracks.forEach((tr, idx) => {
      const hdr = preset.isDark ? 2.15 : 1.15;
      for (let sub = 0; sub < COMET_TRAIL_STEPS; sub++) {
        const k = idx * COMET_TRAIL_STEPS + sub;
        const fade = Math.pow(1 - sub / COMET_TRAIL_STEPS, 1.45);
        packetColors[k * 3] = tr.color.r * hdr * fade;
        packetColors[k * 3 + 1] = tr.color.g * hdr * fade;
        packetColors[k * 3 + 2] = tr.color.b * hdr * fade;
      }
    });
    const packetGeo = new THREE.BufferGeometry();
    packetGeo.setAttribute('position', new THREE.BufferAttribute(packetPos, 3));
    packetGeo.setAttribute('color', new THREE.BufferAttribute(packetColors, 3));
    const packetMat = new THREE.PointsMaterial({
      size: preset.isDark ? 1.38 : 0.74,
      map: glowTex ?? undefined,
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      blending: preset.isDark ? THREE.AdditiveBlending : THREE.NormalBlending,
      opacity: preset.isDark ? 0.96 : 0.92,
    });
    if (pulseTracks.length > 0) {
      worldGroup.add(new THREE.Points(packetGeo, packetMat));
    }
    engine.packetGeo = packetGeo;
    engine.pulseTracks = pulseTracks;
    contentDisposables.push(packetGeo, packetMat);
  }, [snapshot, preset, viewMode, showAllLinks, clusterMap, nodeMap]);

  // 3. Dynamic hover/selection beam arcs + rotating glowing selection reticle
  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;
    const group = engine.highlightGroup;

    while (group.children.length > 0) {
      const child = group.children.pop();
      if (
        child instanceof THREE.LineSegments ||
        child instanceof THREE.Line ||
        child instanceof THREE.LineLoop
      ) {
        child.geometry.dispose();
        if (Array.isArray(child.material)) {
          child.material.forEach((m) => m.dispose());
        } else {
          child.material.dispose();
        }
      }
    }
    engine.reticleRing = null;

    const addReticle = (pos: [number, number, number], radius: number) => {
      const ringPts: THREE.Vector3[] = [];
      for (let i = 0; i < 40; i++) {
        const a = (i / 40) * Math.PI * 2;
        ringPts.push(new THREE.Vector3(Math.cos(a) * radius, Math.sin(a) * radius, 0));
      }
      const rGeo = new THREE.BufferGeometry().setFromPoints(ringPts);
      const rMat = new THREE.LineDashedMaterial({
        color: preset.beamHover,
        dashSize: 0.35,
        gapSize: 0.16,
        transparent: true,
        opacity: 0.95,
      });
      const reticle = new THREE.LineLoop(rGeo, rMat);
      reticle.computeLineDistances();
      reticle.position.set(pos[0], pos[1], pos[2]);
      reticle.rotation.x = Math.PI * 0.38;
      group.add(reticle);
      engine.reticleRing = reticle;
    };

    if (viewMode === 'agents') {
      if (!activeFocusDept && !activeFocusAgent) return;
      const pts: THREE.Vector3[] = [];
      let reticlePos: [number, number, number] | null = null;
      let reticleRadius = 1.0;

      for (const dept of snapshot.departments) {
        const deptMatch = dept.id === activeFocusDept;
        const matchedAgents = dept.agents.filter((a) => a.id === activeFocusAgent);
        if (!deptMatch && matchedAgents.length === 0) continue;

        if (matchedAgents[0]) {
          reticlePos = matchedAgents[0].position;
          reticleRadius = 0.85;
        } else if (deptMatch) {
          reticlePos = dept.position;
          reticleRadius = 1.45;
        }

        const coreArc = createCubicCurvePoints([0, 0, 0], dept.position, 22, 0.18);
        for (let i = 0; i < coreArc.length - 1; i++) {
          pts.push(coreArc[i]!, coreArc[i + 1]!);
        }
        const agentsToLight = matchedAgents.length > 0 ? matchedAgents : dept.agents;
        for (const ag of agentsToLight) {
          const branchArc = createCubicCurvePoints(dept.position, ag.position, 16, 0.12);
          for (let i = 0; i < branchArc.length - 1; i++) {
            pts.push(branchArc[i]!, branchArc[i + 1]!);
          }
        }
      }

      if (pts.length > 0) {
        const geo = new THREE.BufferGeometry().setFromPoints(pts);
        const mat = new THREE.LineBasicMaterial({
          color: preset.beamHover,
          transparent: true,
          opacity: 0.98,
        });
        group.add(new THREE.LineSegments(geo, mat));
      }
      if (reticlePos) {
        addReticle(reticlePos, reticleRadius);
      }
      return;
    }

    if (!activeFocusCluster && !activeFocusNode) {
      return;
    }

    if (activeFocusNode) {
      const n = nodeMap.get(activeFocusNode);
      if (n) addReticle(n.position, 0.65);
    } else if (activeFocusCluster) {
      const cl = clusterMap.get(activeFocusCluster);
      if (cl) addReticle(cl.position, 2.85);
    }

    const activeEdges = snapshot.edges.filter((edge) => {
      if (activeFocusNode) {
        return edge.source === activeFocusNode || edge.target === activeFocusNode;
      }
      return (
        edge.sourceCluster === activeFocusCluster ||
        edge.targetCluster === activeFocusCluster
      );
    });

    const pts: THREE.Vector3[] = [];
    activeEdges.forEach((edge) => {
      const src = nodeMap.get(edge.source);
      const dst = nodeMap.get(edge.target);
      if (!src || !dst) return;
      const curvePts = createCubicCurvePoints(src.position, dst.position, 18, 0.28);
      for (let i = 0; i < curvePts.length - 1; i++) {
        pts.push(curvePts[i]!, curvePts[i + 1]!);
      }
    });

    if (pts.length > 0) {
      const geo = new THREE.BufferGeometry().setFromPoints(pts);
      const mat = new THREE.LineBasicMaterial({
        color: preset.beamHover,
        transparent: true,
        opacity: 0.98,
      });
      group.add(new THREE.LineSegments(geo, mat));
    }
  }, [
    activeFocusCluster,
    activeFocusNode,
    activeFocusDept,
    activeFocusAgent,
    viewMode,
    snapshot.edges,
    snapshot.departments,
    nodeMap,
    clusterMap,
    preset.beamHover,
  ]);

  if (webglUnavailable) {
    return (
      <div className="sc-webgl-fallback">
        <p>WebGL2 context unavailable in this browser view.</p>
      </div>
    );
  }

  return (
    <div className="sc-canvas-wrap">
      <div className="sc-vignette" aria-hidden="true" />
      <div ref={mountRef} className="sc-webgl-mount" />
      <div ref={labelContainerRef} className="sc-labels-layer">
        {labels.map((label) => {
          const isHighlighted =
            (label.clusterId !== undefined && label.clusterId === activeFocusCluster) ||
            (label.kind === 'department' && label.departmentId === activeFocusDept) ||
            (label.agent !== undefined && label.agent.id === activeFocusAgent);
          const isFocusedBranch = Boolean(
            isHighlighted ||
              (label.kind === 'agent' &&
                label.departmentId !== undefined &&
                label.departmentId === activeFocusDept),
          );
          const lodVisible = isLabelVisibleAtZoom({
            kind: label.kind,
            zoomPreset,
            viewMode,
            isFocusedBranch,
            isActiveAgent: label.agent?.status === 'active',
          });
          const isDimmed =
            (viewMode === 'planetary' &&
              activeFocusCluster !== null &&
              label.clusterId !== activeFocusCluster) ||
            (viewMode === 'agents' &&
              activeFocusDept !== null &&
              label.departmentId !== activeFocusDept);

          return (
            <button
              key={label.id}
              type="button"
              className={`sc-orbit-label sc-orbit-label--${label.kind} ${
                isHighlighted ? 'is-highlighted' : ''
              } ${isDimmed ? 'is-dimmed' : ''} ${lodVisible ? '' : 'is-lod-hidden'}`}
              onClick={() => {
                if (label.clusterId) {
                  onSelectCluster(
                    selectedClusterId === label.clusterId ? null : label.clusterId,
                  );
                } else if (label.agent && onSelectAgent) {
                  onSelectAgent(label.agent);
                  if (label.departmentId) onSelectDepartment?.(label.departmentId);
                } else if (label.kind === 'department' && label.departmentId) {
                  onSelectDepartment?.(
                    selectedDepartmentId === label.departmentId ? null : label.departmentId,
                  );
                }
              }}
              onMouseEnter={() => {
                if (label.clusterId) setHoveredClusterId(label.clusterId);
                if (label.departmentId) setHoveredDeptId(label.departmentId);
                if (label.agent) setHoveredAgentId(label.agent.id);
              }}
              onMouseLeave={() => {
                if (label.clusterId && !autoOrbit) setHoveredClusterId(null);
                if (label.departmentId) setHoveredDeptId(null);
                if (label.agent) setHoveredAgentId(null);
              }}
            >
              <span className="sc-orbit-head">
                <span
                  className={`sc-orbit-dot ${
                    label.agent?.status === 'active' ? 'is-live' : ''
                  }`}
                  style={{
                    backgroundColor: label.accent,
                    boxShadow: `0 0 ${label.agent?.status === 'active' ? '12px' : '8px'} ${label.accent}`,
                  }}
                />
                <span className="sc-orbit-title">{label.title}</span>
              </span>
              <span className="sc-orbit-sub sc-mono">{label.subtitle}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
});
