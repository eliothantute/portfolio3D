import React, { useEffect } from 'react';
import { useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

/**
 * Reflets : une carte d'environnement générée en code (une « pièce » virtuelle éclairée),
 * convertie par PMREM en reflets flous selon la rugosité. Tous les matériaux standard en profitent :
 * le marbre et les poissons gagnent des reflets doux, sans aucun fichier à télécharger.
 * Partagé par l'aquarium et la Murmuration : même lumière de reflets sur les deux statues.
 */
export const MarbleReflections: React.FC<{ intensity?: number }> = ({ intensity = 0.3 }) => {
  const { gl, scene } = useThree();
  useEffect(() => {
    const pmrem = new THREE.PMREMGenerator(gl);
    const room = new RoomEnvironment();
    const envMap = pmrem.fromScene(room, 0.04).texture;
    scene.environment = envMap;
    scene.environmentIntensity = intensity; // reflets doux sur le marbre poli
    return () => {
      scene.environment = null;
      envMap.dispose();
      pmrem.dispose();
      room.traverse((object) => {
        if (object instanceof THREE.Mesh) object.geometry.dispose();
      });
    };
  }, [gl, scene, intensity]);
  return null;
};
