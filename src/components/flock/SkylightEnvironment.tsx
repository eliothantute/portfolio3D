import React from 'react';
import { Environment, Lightformer } from '@react-three/drei';

/**
 * Éclairage d'environnement (l'équivalent d'un HDR) qui vient du haut, comme sous un puits de lumière :
 * une petite « pièce » virtuelle, photographiée une seule fois (frames=1), qui sert ensuite de reflets
 * et de lumière douce à tous les matériaux. Les Lightformers sont des panneaux lumineux invisibles à l'écran.
 * - un grand panneau au plafond, au-dessus de la statue : la lumière principale du ciel ;
 * - un faible rebond bleuté venant du sol, pour que le dessous des formes ne soit pas noir ;
 * - autour, une pénombre bleu-gris (les murs de la pièce, peu éclairés).
 */
export const SkylightEnvironment: React.FC<{ intensity?: number }> = ({ intensity = 0.35 }) => (
  <Environment resolution={256} frames={1} environmentIntensity={intensity}>
    <color attach="background" args={['#7a879d']} />
    {/* Puits de lumière, au-dessus */}
    <Lightformer form="rect" intensity={6} color="#eef3ff" position={[0, 8, 0]} scale={[5, 4, 1]} />
    {/* Halo plus large autour du puits */}
    <Lightformer form="circle" intensity={1.2} color="#d6e2f5" position={[0, 7, 0]} scale={[12, 12, 1]} />
    {/* Rebond du sol, faible */}
    <Lightformer form="rect" intensity={0.5} color="#a9b8d0" position={[0, -6, 0]} scale={[14, 14, 1]} />
  </Environment>
);
