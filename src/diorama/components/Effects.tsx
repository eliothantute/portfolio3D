import { Bloom, EffectComposer, N8AO, SMAA, ToneMapping, Vignette } from "@react-three/postprocessing";
import { ToneMappingMode } from "postprocessing";

// Tone mapping ACES Filmic (exposition : SCENE_CONFIG.exposure, via toneMappingExposure du renderer).
// Niveaux de qualité : 2 = tout (desktop), 1 = allégé (GPU modeste), 0 = tone mapping + AA seulement (mobile).
// Pas de profondeur de champ : toute la scène reste nette (choix de direction artistique).
// Un composant par niveau : les hooks du niveau 2 (DoF) ne doivent pas dépendre d'un return anticipé, sinon
// la baisse de qualité en cours de route (PerformanceMonitor) fait planter React (« Rendered fewer hooks »).
export default function Effects({ quality }: { quality: 0 | 1 | 2 }) {
  if (quality === 0) return <EffectsLow />;
  if (quality === 1) return <EffectsMedium />;
  return <EffectsHigh />;
}

function EffectsLow() {
  return (
    <EffectComposer multisampling={0} enableNormalPass={false} stencilBuffer>
      <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
      <SMAA />
    </EffectComposer>
  );
}

function EffectsMedium() {
  return (
    <EffectComposer multisampling={0} enableNormalPass={false} stencilBuffer>
      <N8AO aoRadius={0.06} distanceFalloff={0.5} intensity={2.2} quality="medium" halfRes />
      <Bloom mipmapBlur intensity={0.25} luminanceThreshold={1.08} luminanceSmoothing={0.2} />
      <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
      <Vignette offset={0.3} darkness={0.25} />
      <SMAA />
    </EffectComposer>
  );
}

function EffectsHigh() {
  return (
    <EffectComposer multisampling={0} enableNormalPass={false} stencilBuffer>
      <N8AO aoRadius={0.07} distanceFalloff={0.5} intensity={2.6} quality="high" />
      <Bloom mipmapBlur intensity={0.3} luminanceThreshold={1.08} luminanceSmoothing={0.2} />
      <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
      <Vignette offset={0.3} darkness={0.25} />
      <SMAA />
    </EffectComposer>
  );
}
