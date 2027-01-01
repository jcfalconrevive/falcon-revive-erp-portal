"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";

type Props = { onSelectionChange?: (panels: string[]) => void };
type Panel = { name: string; position: [number, number, number]; size: [number, number, number]; rotation?: [number, number, number] };

const exterior: Panel[] = [
  { name: "Hood / Bonnet", position: [0, 0.82, 1.35], size: [1.45, 0.12, 1.12] },
  { name: "Roof", position: [0, 1.55, -0.05], size: [1.42, 0.12, 1.72] },
  { name: "Trunk Lid", position: [0, 0.88, -1.75], size: [1.4, 0.12, 0.75] },
  { name: "Front Bumper", position: [0, 0.48, 2.2], size: [1.7, 0.28, 0.22] },
  { name: "Rear Bumper", position: [0, 0.48, -2.22], size: [1.7, 0.28, 0.22] },
  { name: "Front Left Fender", position: [-0.82, 0.75, 1.3], size: [0.2, 0.52, 0.9] },
  { name: "Front Right Fender", position: [0.82, 0.75, 1.3], size: [0.2, 0.52, 0.9] },
  { name: "Rear Left Quarter Panel", position: [-0.82, 0.76, -1.55], size: [0.2, 0.5, 0.9] },
  { name: "Rear Right Quarter Panel", position: [0.82, 0.76, -1.55], size: [0.2, 0.5, 0.9] },
  { name: "Front Left Door", position: [-0.79, 1.03, 0.38], size: [0.16, 0.62, 0.92] },
  { name: "Front Right Door", position: [0.79, 1.03, 0.38], size: [0.16, 0.62, 0.92] },
  { name: "Rear Left Door", position: [-0.79, 1.03, -0.62], size: [0.16, 0.62, 0.88] },
  { name: "Rear Right Door", position: [0.79, 1.03, -0.62], size: [0.16, 0.62, 0.88] }
];

const interior: Panel[] = [
  { name: "Dashboard", position: [0, 1.13, 0.72], size: [1.25, 0.22, 0.38] },
  { name: "Front Left Door Trim", position: [-0.7, 1.05, 0.35], size: [0.12, 0.42, 0.85] },
  { name: "Front Right Door Trim", position: [0.7, 1.05, 0.35], size: [0.12, 0.42, 0.85] },
  { name: "Rear Left Door Trim", position: [-0.7, 1.05, -0.62], size: [0.12, 0.42, 0.82] },
  { name: "Rear Right Door Trim", position: [0.7, 1.05, -0.62], size: [0.12, 0.42, 0.82] },
  { name: "Front Left Seat", position: [-0.34, 0.92, 0.42], size: [0.48, 0.62, 0.52] },
  { name: "Front Right Seat", position: [0.34, 0.92, 0.42], size: [0.48, 0.62, 0.52] },
  { name: "Rear Bench", position: [0, 0.9, -0.82], size: [1.05, 0.45, 0.48] },
  { name: "Center Console", position: [0, 0.92, 0.08], size: [0.22, 0.24, 0.72] },
  { name: "Floor Carpet", position: [0, 0.53, -0.08], size: [1.2, 0.08, 2.45] }
];

export default function VehiclePanel3D({ onSelectionChange }: Props) {
  const mountRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<{ scene: THREE.Scene; camera: THREE.PerspectiveCamera; renderer: THREE.WebGLRenderer; group: THREE.Group; raycaster: THREE.Raycaster; pointer: THREE.Vector2 } | null>(null);
  const [mode, setMode] = useState<"Exterior" | "Interior">("Exterior");
  const [selected, setSelected] = useState<string[]>([]);
  const selectedRef = useRef<string[]>([]);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;
    const scene = new THREE.Scene();
    scene.background = new THREE.Color("#f7f7f4");
    const camera = new THREE.PerspectiveCamera(38, mount.clientWidth / 390, 0.1, 100);
    camera.position.set(5.6, 4.2, 6.8);
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(mount.clientWidth, 390);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    mount.appendChild(renderer.domElement);
    const group = new THREE.Group();
    scene.add(group);
    scene.add(new THREE.HemisphereLight(0xffffff, 0x8c9298, 2));
    const light = new THREE.DirectionalLight(0xffffff, 2.2);
    light.position.set(4, 8, 5);
    scene.add(light);
    const floor = new THREE.Mesh(new THREE.CircleGeometry(4, 64), new THREE.MeshStandardMaterial({ color: "#e8e8e3", roughness: 1 }));
    floor.rotation.x = -Math.PI / 2; floor.position.y = 0.24; scene.add(floor);
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.58, 4.25), new THREE.MeshStandardMaterial({ color: "#b9c0c3", metalness: 0.55, roughness: 0.32 }));
    body.position.set(0, 0.72, 0); group.add(body);
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.72, 2.05), new THREE.MeshStandardMaterial({ color: "#26323a", metalness: 0.35, roughness: 0.25, transparent: true, opacity: 0.72 }));
    cabin.position.set(0, 1.3, -0.12); group.add(cabin);
    for (const x of [-0.82, 0.82]) for (const z of [-1.35, 1.35]) {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.22, 32), new THREE.MeshStandardMaterial({ color: "#202326", roughness: 0.9 }));
      wheel.rotation.z = Math.PI / 2; wheel.position.set(x, 0.57, z); group.add(wheel);
    }
    sceneRef.current = { scene, camera, renderer, group, raycaster: new THREE.Raycaster(), pointer: new THREE.Vector2() };
    let frame = 0;
    const render = () => { frame = requestAnimationFrame(render); renderer.render(scene, camera); };
    render();
    let dragging = false, lastX = 0;
    const down = (e: PointerEvent) => { dragging = true; lastX = e.clientX; renderer.domElement.setPointerCapture(e.pointerId); };
    const move = (e: PointerEvent) => { if (dragging) { group.rotation.y += (e.clientX - lastX) * 0.012; lastX = e.clientX; } };
    const up = () => { dragging = false; };
    renderer.domElement.addEventListener("pointerdown", down);
    renderer.domElement.addEventListener("pointermove", move);
    renderer.domElement.addEventListener("pointerup", up);
    renderer.domElement.addEventListener("pointercancel", up);
    const resize = () => { if (!mount) return; camera.aspect = mount.clientWidth / 390; camera.updateProjectionMatrix(); renderer.setSize(mount.clientWidth, 390); };
    window.addEventListener("resize", resize);
    return () => { cancelAnimationFrame(frame); window.removeEventListener("resize", resize); renderer.domElement.removeEventListener("pointerdown", down); renderer.domElement.removeEventListener("pointermove", move); renderer.domElement.removeEventListener("pointerup", up); renderer.domElement.removeEventListener("pointercancel", up); renderer.dispose(); mount.removeChild(renderer.domElement); sceneRef.current = null; };
  }, []);

  useEffect(() => {
    const state = sceneRef.current;
    if (!state) return;
    const { group, raycaster, pointer, camera, renderer } = state;
    const panels = mode === "Exterior" ? exterior : interior;
    group.children = group.children.filter(child => !child.userData.isPanel);
    panels.forEach(panel => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(...panel.size), new THREE.MeshStandardMaterial({ color: selected.includes(panel.name) ? "#c59a45" : mode === "Exterior" ? "#c7cdd0" : "#8b7768", metalness: 0.35, roughness: 0.4 }));
      mesh.position.set(...panel.position); mesh.userData = { isPanel: true, panel: panel.name }; group.add(mesh);
    });
    const click = (e: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hit = raycaster.intersectObjects(group.children.filter(x => x.userData.isPanel), false)[0];
      if (hit?.object.userData.panel) {
        const name = hit.object.userData.panel as string;
        const next = selectedRef.current.includes(name) ? selectedRef.current.filter(x => x !== name) : [...selectedRef.current, name];
        selectedRef.current = next; setSelected(next); onSelectionChange?.(next);
      }
    };
    renderer.domElement.addEventListener("click", click);
    return () => renderer.domElement.removeEventListener("click", click);
  }, [mode, onSelectionChange, selected]);

  return <div className="vehicle-selector">
    <div className="vehicle-selector-head"><div><strong>3D Vehicle Panel Selector</strong><small>Drag to rotate 360° · Tap a panel to select</small></div><div className="vehicle-mode">{(["Exterior", "Interior"] as const).map(x=><button type="button" key={x} className={mode===x?"active":""} onClick={()=>setMode(x)}>{x}</button>)}</div></div>
    <div ref={mountRef} className="vehicle-3d-stage" />
    <div className="vehicle-selection"><b>Selected panels ({selected.length})</b><div>{selected.length ? selected.map(x=><button type="button" key={x} onClick={()=>{const next=selected.filter(y=>y!==x);selectedRef.current=next;setSelected(next);onSelectionChange?.(next);}}>{x} ×</button>) : <span>No panels selected</span>}</div></div>
  </div>;
}
