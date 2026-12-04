import React, { useEffect } from 'react';
import * as THREE from 'three';

/**
 * Ombres « réalistes » (PCSS : Percentage-Closer Soft Shadows) pour la Murmuration.
 *
 * Dans la réalité, la lumière vient d'une surface (le puits de lumière), pas d'un point : une ombre est nette
 * là où l'objet touche la surface, puis de plus en plus floue et pâle quand l'objet s'en éloigne (la pénombre).
 * Les ombres de Three.js ont la même netteté partout. Ici, pour chaque point qui reçoit une ombre :
 *  1. on cherche autour de lui les objets qui bloquent la lumière, et leur distance moyenne ;
 *  2. on en déduit la largeur de la pénombre (obstacle loin de la surface = pénombre large) ;
 *  3. on floute l'ombre d'autant (et on l'éclaircit un peu quand elle est très floue).
 *
 * Fonctionne avec les ombres « basiques » (<Canvas shadows="basic">), les seules de Three.js r185 qui donnent
 * accès à la profondeur de l'ombre (les ombres PCF ne disent que « dans l'ombre / hors de l'ombre »).
 * Le code des ombres de Three.js est remplacé tant que la scène est affichée, puis restauré.
 */

// Réglages, en coordonnées de la carte d'ombre (0–1 sur la largeur couverte par la lumière, ≈ 15 m)
const LIGHT_SIZE = 0.16; // taille apparente du puits de lumière : largeur de pénombre par unité de distance
const MAX_PENUMBRA = 0.02; // flou maximal (≈ 30 cm), pour un oiseau loin du sol
const SAMPLES = 24;

// Remplace la fonction getShadow des ombres « basiques » (la dernière du fichier d'ombres de Three.js)
const PCSS_GLSL = /* glsl */ `
		// Points répartis en spirale (disque de Vogel) : un échantillonnage régulier sans motif visible
		vec2 pcssDisk( int i, float angle ) {
			float r = sqrt( ( float( i ) + 0.5 ) / float( ${SAMPLES} ) );
			float t = float( i ) * 2.39996 + angle;
			return r * vec2( cos( t ), sin( t ) );
		}

		float getShadow( sampler2D shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord ) {

			shadowCoord.xyz /= shadowCoord.w;
			shadowCoord.z += shadowBias;
			bool inFrustum = shadowCoord.x >= 0.0 && shadowCoord.x <= 1.0 && shadowCoord.y >= 0.0 && shadowCoord.y <= 1.0;
			if ( ! inFrustum || shadowCoord.z > 1.0 ) return 1.0;

			vec2 texel = 1.0 / shadowMapSize;
			// Rotation aléatoire par pixel : le bruit d'échantillonnage devient un grain fin au lieu de bandes
			float angle = fract( sin( dot( gl_FragCoord.xy, vec2( 12.9898, 78.233 ) ) ) * 43758.5453 ) * 6.2831853;

			// 1. Obstacles : profondeur moyenne de ce qui bloque la lumière autour du point
			float blockerSum = 0.0;
			float blockers = 0.0;
			for ( int i = 0; i < ${SAMPLES}; i ++ ) {
				float occluderDepth = texture2D( shadowMap, shadowCoord.xy + pcssDisk( i, angle ) * ${MAX_PENUMBRA.toFixed(3)} ).r;
				if ( occluderDepth < shadowCoord.z ) { blockerSum += occluderDepth; blockers += 1.0; }
			}
			if ( blockers < 1.0 ) return 1.0; // rien ne bloque la lumière : pleinement éclairé

			// 2. Pénombre : proportionnelle à la distance entre l'obstacle et la surface qui reçoit l'ombre
			float gap = shadowCoord.z - blockerSum / blockers;
			float penumbra = clamp( gap * ${LIGHT_SIZE.toFixed(3)}, texel.x * 1.5, ${MAX_PENUMBRA.toFixed(3)} );

			// 3. Flou de l'ombre sur la largeur de la pénombre
			float lit = 0.0;
			for ( int i = 0; i < ${SAMPLES}; i ++ ) {
				float sampleDepth = texture2D( shadowMap, shadowCoord.xy + pcssDisk( i, angle + 1.7 ) * penumbra ).r;
				lit += step( shadowCoord.z, sampleDepth );
			}
			float shadow = lit / float( ${SAMPLES} );

			// Une ombre très floue est aussi plus pâle : la lumière contourne l'objet
			float spread = penumbra / ${MAX_PENUMBRA.toFixed(3)};
			return mix( 1.0, shadow, shadowIntensity * ( 1.0 - 0.5 * spread ) );

		}`;

/** Remplace la fonction d'ombre basique par PCSS ; renvoie le code d'origine si la structure est inattendue. */
const withPCSS = (chunk: string) => {
  const start = chunk.lastIndexOf('float getShadow( sampler2D shadowMap');
  const ret = chunk.indexOf('return mix( 1.0, shadow, shadowIntensity );', start);
  const end = ret >= 0 ? chunk.indexOf('}', ret) + 1 : -1;
  if (start < 0 || end <= 0) {
    console.warn('SoftShadowsPCSS : structure des ombres de Three.js inattendue, ombres standard conservées.');
    return chunk;
  }
  return chunk.slice(0, start) + PCSS_GLSL + chunk.slice(end);
};

// Code d'ombres d'origine, mémorisé une seule fois au chargement du module (avant toute modification),
// et sa version PCSS calculée une fois. Appliquer l'une ou l'autre plusieurs fois ne change rien :
// React peut exécuter un composant deux fois sans risque.
const ORIGINAL_SHADOWS = THREE.ShaderChunk.shadowmap_pars_fragment;
const PCSS_SHADOWS = withPCSS(ORIGINAL_SHADOWS);

export const SoftShadowsPCSS: React.FC = () => {
  // Activé pendant le rendu React, avant que la scène ne compile ses shaders
  THREE.ShaderChunk.shadowmap_pars_fragment = PCSS_SHADOWS;

  // Restaure les ombres d'origine quand on quitte la scène (l'aquarium et le reste du site n'en héritent pas)
  useEffect(
    () => () => {
      THREE.ShaderChunk.shadowmap_pars_fragment = ORIGINAL_SHADOWS;
    },
    []
  );

  return null;
};
