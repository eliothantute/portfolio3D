// Aquarium : montage et textes (thème clair : texte noir sur la scène claire, fondu au blanc).
export default {
  fade: 0.6,
  endFadeColor: 'white',
  clips: [
    { src: 'footage/aquarium.mp4', in: 2.5, out: 9.5 },    // la scène, on touche l'eau
    { src: 'footage/aquarium.mp4', in: 10.0, out: 27.0 },  // billes : les poissons prennent la couleur
    { src: 'footage/aquarium.mp4', in: 30.0, out: 37.5 },  // le banc coloré
  ],
  overlay: {
    theme: 'light',
    brand: 'Eliot Lab',
    nav: ['Labo', 'Aquarium'],
    veil: 1,
    lines: [
      { t: 0.6, dur: 4.4, text: 'Une sculpture plongée dans l’eau.' },
      { t: 7.2, dur: 4.4, text: 'Lâchez une bille de couleur.' },
      { t: 14.2, dur: 4.6, text: 'Les poissons prennent sa teinte.' },
      { t: 19.4, dur: 3.6, text: 'Touchez pour voir.', final: true },
    ],
    end: { t: 23.4, title: 'Aquarium', sub: 'Une scène 3D qui réagit au toucher', meta: 'GLSL · Simulation GPU · Caustiques', url: 'eliotlab.fr/lab/aquarium' },
  },
};
