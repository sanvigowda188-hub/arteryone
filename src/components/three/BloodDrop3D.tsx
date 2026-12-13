import React, {Component, useEffect, useMemo, useRef} from 'react';
import {Canvas, useFrame, useThree} from '@react-three/fiber';
import * as THREE from 'three';
import {RoomEnvironment} from 'three/examples/jsm/environments/RoomEnvironment.js';

const isSoftwareGl = (() => {
  if (typeof document === 'undefined') return true;
  try {
    const gl = document.createElement('canvas').getContext('webgl2') || document.createElement('canvas').getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
})();

function createTeardropProfile(): THREE.Vector2[] {
  const pts: THREE.Vector2[] = [];
  const steps = 28;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps; // 0 (bottom) -> 1 (tip)
    const y = -0.85 + t * 1.95;
    // Smooth teardrop envelope: rounded bulb at bottom, pinched tip at top
    const rawRadius =
      t < 0.42
        ? Math.sin((t / 0.42) * (Math.PI / 2)) * 0.68
        : Math.pow(Math.max(0, 1 - (t - 0.42) / 0.58), 1.35) * 0.68;
    const radius = Number.isFinite(rawRadius) ? Math.max(0.001, rawRadius) : 0.001;
    pts.push(new THREE.Vector2(radius, y));
  }
  return pts;
}

const StudioEnvironment: React.FC = () => {
  const {gl, scene} = useThree();
  useEffect(() => {
    const pmrem = new THREE.PMREMGenerator(gl);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmrem.dispose();
    return () => {
      envTex.dispose();
    };
  }, [gl, scene]);
  return null;
};

const BloodDropAssembly: React.FC<{emergencyPulse: boolean; compact: boolean}> = ({emergencyPulse, compact}) => {
  const groupRef = useRef<THREE.Group>(null);
  const ring1Ref = useRef<THREE.Mesh>(null);
  const ring2Ref = useRef<THREE.Mesh>(null);

  const dropGeometry = useMemo(() => {
    const geo = new THREE.LatheGeometry(createTeardropProfile(), compact ? 28 : 44);
    geo.computeVertexNormals();
    return geo;
  }, [compact]);

  const innerCoreGeometry = useMemo(() => {
    const geo = new THREE.LatheGeometry(
      createTeardropProfile().map((p) => new THREE.Vector2(p.x * 0.62, p.y * 0.62 - 0.08)),
      24
    );
    geo.computeVertexNormals();
    return geo;
  }, []);

  useEffect(() => {
    return () => {
      dropGeometry.dispose();
      innerCoreGeometry.dispose();
    };
  }, [dropGeometry, innerCoreGeometry]);

  const prefersReducedMotion =
    typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  useFrame((state, delta) => {
    if (!groupRef.current || prefersReducedMotion) return;
    const t = state.clock.getElapsedTime();
    const rotSpeed = emergencyPulse ? 0.95 : 0.42;
    groupRef.current.rotation.y += delta * rotSpeed;
    groupRef.current.position.y = Math.sin(t * (emergencyPulse ? 3.2 : 1.8)) * 0.07;

    if (emergencyPulse) {
      const pulse = 1 + Math.sin(t * 5.0) * 0.045;
      groupRef.current.scale.setScalar(pulse);
    }
    if (ring1Ref.current) {
      ring1Ref.current.rotation.z = t * 0.6;
      ring1Ref.current.rotation.x = Math.PI / 2.4 + Math.sin(t * 0.7) * 0.15;
    }
    if (ring2Ref.current) {
      ring2Ref.current.rotation.z = -t * 0.45;
    }
  });

  return (
    <group>
      <group ref={groupRef} position={[0, 0.05, 0]}>
        {/* Primary sculpted blood drop */}
        <mesh geometry={dropGeometry} castShadow={!isSoftwareGl}>
          <meshPhysicalMaterial
            color="#C62828"
            emissive={emergencyPulse ? '#7F1D1D' : '#3B0707'}
            emissiveIntensity={emergencyPulse ? 0.45 : 0.18}
            roughness={0.14}
            metalness={0.08}
            clearcoat={1.0}
            clearcoatRoughness={0.08}
            reflectivity={0.95}
          />
        </mesh>

        {/* Inner oxygenated core accent */}
        <mesh geometry={innerCoreGeometry} position={[0, -0.05, 0]}>
          <meshStandardMaterial
            color="#EF4444"
            emissive="#B91C1C"
            emissiveIntensity={emergencyPulse ? 0.8 : 0.35}
            roughness={0.35}
            metalness={0.1}
          />
        </mesh>

        {/* Metallic medical collar / meniscus ring */}
        <mesh ref={ring1Ref} position={[0, -0.18, 0]} rotation={[Math.PI / 2.4, 0.25, 0]}>
          <torusGeometry args={[0.92, 0.025, 16, 48]} />
          <meshStandardMaterial
            color={emergencyPulse ? '#FCA5A5' : '#E2E8F0'}
            roughness={0.22}
            metalness={0.85}
          />
        </mesh>

        {!compact && (
          <mesh ref={ring2Ref} position={[0, -0.12, 0]} rotation={[-Math.PI / 2.8, -0.3, 0]}>
            <torusGeometry args={[1.14, 0.016, 12, 48]} />
            <meshStandardMaterial
              color="#CBD5E1"
              roughness={0.3}
              metalness={0.75}
            />
          </mesh>
        )}
      </group>

      {/* Soft radial grounding shadow disc */}
      <mesh position={[0, -1.05, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.85, 32]} />
        <meshBasicMaterial color="#0F172A" transparent opacity={0.12} depthWrite={false} />
      </mesh>
    </group>
  );
};

class WebGLErrorBoundary extends Component<
  {fallback: React.ReactNode; children: React.ReactNode},
  {hasError: boolean}
> {
  state = {hasError: false};
  static getDerivedStateFromError() {
    return {hasError: true};
  }
  render() {
    if (this.state.hasError) return this.props.fallback;
    return this.props.children;
  }
}

const SvgBloodDropFallback: React.FC<{className?: string; emergencyPulse?: boolean}> = ({
  className,
  emergencyPulse,
}) => (
  <div className={`flex items-center justify-center ${className || ''}`}>
    <svg viewBox="0 0 64 64" className={`w-full h-full ${emergencyPulse ? 'drop-shadow-[0_0_8px_rgba(198,40,40,0.45)]' : ''}`}>
      <path
        d="M32 6C32 6 14 27 14 40C14 49.941 22.059 58 32 58C41.941 58 50 49.941 50 40C50 27 32 6 32 6Z"
        fill="#C62828"
      />
      <path
        d="M25 36C25 31 28 24 31 20"
        stroke="#FCA5A5"
        strokeWidth="3"
        strokeLinecap="round"
        fill="none"
      />
    </svg>
  </div>
);

export const BloodDrop3D: React.FC<{
  variant?: 'hero' | 'indicator';
  emergencyPulse?: boolean;
  className?: string;
}> = ({variant = 'hero', emergencyPulse = false, className}) => {
  const compact = variant === 'indicator';

  return (
    <WebGLErrorBoundary fallback={<SvgBloodDropFallback className={className} emergencyPulse={emergencyPulse} />}>
      <div className={className || (compact ? 'w-11 h-11' : 'w-full h-64 sm:h-72')} aria-hidden="true">
        <Canvas
          dpr={isSoftwareGl ? 1 : [1, 2]}
          gl={{
            antialias: !isSoftwareGl,
            alpha: true,
            powerPreference: 'high-performance',
          }}
          camera={{position: [0, 0.2, compact ? 3.2 : 3.5], fov: 38}}
        >
          <StudioEnvironment />
          <ambientLight intensity={0.45} />
          <directionalLight position={[4, 6, 5]} intensity={1.8} color="#FFF7ED" />
          <hemisphereLight args={['#F8FAFC', '#475569', 0.65]} />
          <pointLight position={[-3, -1, 2]} intensity={0.8} color="#EF4444" />
          <BloodDropAssembly emergencyPulse={emergencyPulse} compact={compact} />
        </Canvas>
      </div>
    </WebGLErrorBoundary>
  );
};
