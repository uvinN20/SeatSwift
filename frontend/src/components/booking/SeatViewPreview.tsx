import { useEffect, useMemo, useRef, useState } from "react";
import { Modal, Tag } from "antd";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import type { SeatItem } from "../../services/bookingService";
import type { SeatLayout } from "./seatLayout";

interface Props {
  seat: SeatItem | null;
  layout: SeatLayout;
  onClose: () => void;
}

type ViewPosition = { row: number; col: number; side: "left" | "right"; window: boolean };

const locateSeat = (seat: SeatItem, layout: SeatLayout): ViewPosition => {
  const row = layout.rows.findIndex((cells) => cells.some((item) => item?.seatId === seat.seatId));
  const col = Math.max(0, layout.rows[row]?.findIndex((item) => item?.seatId === seat.seatId) ?? 0);
  const aisle = layout.aisleAfter ?? Math.floor(layout.cols / 2);
  return { row: Math.max(row, 0), col, side: col < aisle ? "left" : "right", window: col === 0 || col === layout.cols - 1 };
};

const makeMaterial = (color: number, roughness = 0.82, extra: THREE.MeshStandardMaterialParameters = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness, ...extra });

const buildCabin = (seatCount: number, position: ViewPosition) => {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color("#b9d7d8");
  scene.fog = new THREE.Fog("#d7e1db", 15, 36);

  const materials = {
    floor: makeMaterial(0x52666b),
    floorLine: makeMaterial(0x75878a),
    ceiling: makeMaterial(0xf2f0e7),
    wall: makeMaterial(0xdfe3d9),
    lowerWall: makeMaterial(0xadbcb5),
    frame: makeMaterial(0x334a50, 0.48),
    window: makeMaterial(0x9dd6e0, 0.2, { transparent: true, opacity: 0.72, metalness: 0.08 }),
    seat: makeMaterial(0x176b70, 0.58),
    seatLight: makeMaterial(0x29918b, 0.58),
    seatTrim: makeMaterial(0x70bbb0, 0.55),
    aisle: makeMaterial(0x9daaa1),
    dashboard: makeMaterial(0x293b40, 0.46),
    highlight: makeMaterial(0x58e2c0, 0.32, { emissive: 0x123a31, emissiveIntensity: 0.35 }),
    scenerySky: makeMaterial(0x9ad8e1, 0.9, { side: THREE.DoubleSide }),
    sceneryHill: makeMaterial(0x8baa7e, 0.9, { side: THREE.DoubleSide }),
    sceneryHillFar: makeMaterial(0x678b78, 0.9, { side: THREE.DoubleSide }),
  };

  scene.add(new THREE.HemisphereLight(0xe8f4ee, 0x516064, 2.1));
  const sun = new THREE.DirectionalLight(0xffefcf, 2.5);
  sun.position.set(-3, 7, -5);
  scene.add(sun);
  const aisleLight = new THREE.PointLight(0xe0fff1, 14, 22, 2);
  aisleLight.position.set(0, 2.25, -2);
  scene.add(aisleLight);

  const addBox = (w: number, h: number, d: number, material: THREE.Material, x: number, y: number, z: number) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    scene.add(mesh);
    return mesh;
  };

  // Coach shell, floor and center aisle.
  addBox(3.25, 0.12, 23, materials.floor, 0, 0, 0.4);
  addBox(0.9, 0.018, 22.2, materials.aisle, 0, 0.068, 0.4);
  addBox(3.25, 0.12, 23, materials.ceiling, 0, 2.7, 0.4);
  addBox(0.1, 1.3, 22.4, materials.lowerWall, -1.58, 0.71, 0.4);
  addBox(0.1, 1.3, 22.4, materials.lowerWall, 1.58, 0.71, 0.4);
  addBox(0.12, 2.6, 0.16, materials.wall, -1.58, 1.32, -10.9);
  addBox(0.12, 2.6, 0.16, materials.wall, 1.58, 1.32, -10.9);
  addBox(3.12, 0.1, 0.2, materials.frame, 0, 2.25, -10.8);
  addBox(3.12, 0.1, 0.2, materials.frame, 0, 0.82, -10.8);

  // Front windscreen and a simple Sri Lankan green roadside view.
  const windscreen = new THREE.Mesh(new THREE.PlaneGeometry(2.92, 1.28), materials.window);
  windscreen.position.set(0, 1.52, -10.72);
  scene.add(windscreen);
  addBox(2.95, 0.35, 0.48, materials.dashboard, 0, 0.86, -10.28);
  addBox(0.78, 0.13, 0.45, materials.dashboard, 0, 1.08, -10.12);
  const frontLandscape = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 0.62), materials.sceneryHill);
  frontLandscape.position.set(0, 1.25, -10.68);
  scene.add(frontLandscape);
  const road = new THREE.Mesh(new THREE.PlaneGeometry(0.85, 1.1), makeMaterial(0x717d77, 0.9, { side: THREE.DoubleSide }));
  road.position.set(0, 0.92, -10.66);
  scene.add(road);

  const sideSign = (side: "left" | "right") => side === "left" ? -1 : 1;
  // Panoramic windows with layered hills behind them; every window is true scene geometry.
  for (const side of ["left", "right"] as const) {
    const sign = sideSign(side);
    const rotation = sign < 0 ? -Math.PI / 2 : Math.PI / 2;
    for (let z = -8.4; z <= 8.5; z += 2.65) {
      addBox(0.12, 0.12, 2.35, materials.frame, sign * 1.58, 2.28, z);
      addBox(0.12, 0.1, 2.35, materials.frame, sign * 1.58, 1.28, z);

      const sky = new THREE.Mesh(new THREE.PlaneGeometry(2.22, 0.88), materials.scenerySky);
      sky.position.set(sign * 1.465, 1.78, z);
      sky.rotation.y = rotation;
      scene.add(sky);
      const farHill = new THREE.Mesh(new THREE.PlaneGeometry(2.12, 0.3), materials.sceneryHillFar);
      farHill.position.set(sign * 1.455, 1.46, z - 0.1);
      farHill.rotation.y = rotation;
      scene.add(farHill);
      const nearHill = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 0.23), materials.sceneryHill);
      nearHill.position.set(sign * 1.445, 1.34, z + 0.16);
      nearHill.rotation.y = rotation;
      scene.add(nearHill);
      const glass = new THREE.Mesh(
        new THREE.PlaneGeometry(2.22, 0.88),
        new THREE.MeshStandardMaterial({ color: 0xa4dce5, roughness: 0.14, metalness: 0.08, transparent: true, opacity: 0.2, side: THREE.DoubleSide }),
      );
      glass.position.set(sign * 1.43, 1.78, z);
      glass.rotation.y = rotation;
      scene.add(glass);
      addBox(0.08, 0.98, 0.1, materials.frame, sign * 1.52, 1.78, z - 1.13);
      addBox(0.08, 0.98, 0.1, materials.frame, sign * 1.52, 1.78, z + 1.13);
    }
  }

  const seatRows = Math.max(4, Math.min(12, Math.ceil(seatCount / 4)));
  const firstSeatZ = -8.15;
  const rowSpacing = Math.min(1.55, 17 / Math.max(1, seatRows - 1));
  const rowZ = (row: number) => firstSeatZ + Math.min(row, seatRows - 1) * rowSpacing;
  const seatCenters = [-1.12, -0.58, 0.58, 1.12];
  const makeSeat = (x: number, z: number, selected = false) => {
    const upholstery = selected ? materials.highlight : materials.seat;
    addBox(0.42, 0.16, 0.47, upholstery, x, 0.56, z - 0.08);
    addBox(0.42, 0.78, 0.18, selected ? materials.seatLight : materials.seat, x, 1.0, z + 0.14);
    addBox(0.31, 0.17, 0.16, materials.seatLight, x, 1.48, z + 0.15);
    addBox(0.05, 0.08, 0.52, materials.frame, x + (x < 0 ? 0.24 : -0.24), 0.62, z - 0.07);
    addBox(0.055, 0.05, 0.42, materials.seatTrim, x + (x < 0 ? 0.24 : -0.24), 0.83, z - 0.05);
  };

  for (let row = 0; row < seatRows; row++) {
    const z = rowZ(row);
    seatCenters.forEach((x, col) => makeSeat(x, z, row === position.row && col === position.col));
    // Low profile overhead racks and warm cabin lighting repeat with the seat rows.
    addBox(0.22, 0.2, 1.2, materials.wall, -1.35, 2.4, z - 0.1);
    addBox(0.22, 0.2, 1.2, materials.wall, 1.35, 2.4, z - 0.1);
    addBox(0.1, 0.035, 1.5, materials.highlight, 0, 2.54, z - 0.12);
  }

  // The selected camera sits at the selected coach seat's inferred row and side.
  const cameraX = seatCenters[position.col] ?? (position.side === "left" ? -0.58 : 0.58);
  const cameraZ = rowZ(position.row) - 0.28;
  const camera = new THREE.PerspectiveCamera(66, 1, 0.08, 100);
  camera.position.set(cameraX, 1.24, cameraZ);
  const lookX = position.window ? sideSign(position.side) * 0.35 : cameraX * 0.2;
  const target = new THREE.Vector3(lookX, 1.3, -10.4);
  camera.lookAt(target);

  // A small seat marker makes the selected row/side easy to locate in the 3D coach.
  const markerGeometry = new THREE.TorusGeometry(0.31, 0.035, 10, 36);
  const marker = new THREE.Mesh(markerGeometry, materials.highlight);
  marker.rotation.x = -Math.PI / 2;
  marker.position.set(cameraX, 0.23, rowZ(position.row));
  scene.add(marker);

  return { scene, camera, materials };
};

const SeatViewPreview = ({ seat, layout, onClose }: Props) => {
  const hostRef = useRef<HTMLDivElement>(null);
  const [webglError, setWebglError] = useState(false);
  const [modalReady, setModalReady] = useState(false);
  const position = useMemo(() => seat ? locateSeat(seat, layout) : null, [seat, layout]);

  useEffect(() => {
    // Ant Design mounts Modal children after its opening transition. Waiting for
    // afterOpenChange prevents this effect from exiting before the canvas host exists.
    if (!seat || !position || !modalReady || !hostRef.current) return;
    setWebglError(false);
    const host = hostRef.current;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: "low-power" });
    } catch {
      setWebglError(true);
      return;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    renderer.domElement.setAttribute("role", "img");
    renderer.domElement.setAttribute("aria-label", `Interactive 3D bus interior from seat ${seat.seatNumber}`);
    renderer.domElement.setAttribute("data-testid", "seat-view-canvas");
    renderer.domElement.tabIndex = 0;
    host.replaceChildren(renderer.domElement);

    const { scene, camera } = buildCabin(layout.rows.length * layout.cols, position);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(position.window ? (position.side === "left" ? -0.35 : 0.35) : 0, 1.3, -10.4);
    controls.enableDamping = true;
    controls.dampingFactor = 0.065;
    controls.enablePan = false;
    controls.minDistance = 5.2;
    controls.maxDistance = 12.5;
    controls.minPolarAngle = 0.72;
    controls.maxPolarAngle = 1.47;
    controls.update();

    const resize = () => {
      const width = Math.max(1, host.clientWidth);
      const height = Math.max(1, host.clientHeight);
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
    };
    const observer = new ResizeObserver(resize);
    observer.observe(host);
    resize();
    // Draw a first frame immediately; the animation loop then handles damping
    // and any user interaction.
    renderer.render(scene, camera);
    renderer.setAnimationLoop(() => {
      controls.update();
      renderer.render(scene, camera);
    });

    return () => {
      observer.disconnect();
      renderer.setAnimationLoop(null);
      controls.dispose();
      scene.traverse((object) => {
        if (object instanceof THREE.Mesh) {
          object.geometry.dispose();
          const meshMaterials = Array.isArray(object.material) ? object.material : [object.material];
          meshMaterials.forEach((material) => material.dispose());
        }
      });
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, [seat, position, layout, modalReady]);

  if (!seat || !position) return null;

  return (
    <Modal
      open
      onCancel={onClose}
      title={`3D seat view · ${seat.seatNumber}`}
      footer={null}
      centered
      width={900}
      className="sb-seat-view-modal"
      destroyOnHidden
      afterOpenChange={(open) => setModalReady(open)}
    >
      <div className="sb-seat-view">
        <div className="sb-seat-view__meta">
          <Tag color="cyan">{position.window ? "Window seat" : "Aisle seat"}</Tag>
          <span className="sb-muted">Row {position.row + 1} · Seat {seat.seatNumber} · {position.side} side</span>
          <span className="sb-seat-view__drag">Drag to look around · scroll to zoom</span>
        </div>
        {webglError ? (
          <div className="sb-seat-view__unsupported" role="status">
            This browser could not start WebGL for the 3D view. Try enabling hardware acceleration or use a modern browser.
          </div>
        ) : (
          <div ref={hostRef} className="sb-seat-view__viewport" />
        )}
        <p className="sb-seat-view__note">
          Interactive 3D coach preview from the selected seat. The bus layout is estimated from the available seat labels; ask the operator to verify it before travel. Viewing this scene does not reserve the seat.
        </p>
      </div>
    </Modal>
  );
};

export default SeatViewPreview;
