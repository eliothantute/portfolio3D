// Karma : montage et textes. Les temps (t) sont en secondes depuis le début de la vidéo.
export default {
  fade: 0.6,
  grade: 'eq=contrast=1.04:saturation=0.95',
  clips: [
    { src: 'footage/karma-clean.mp4', in: 10.0, out: 16.2 },   // la galaxie se forme, on s'approche
    { src: 'footage/karma-clean.mp4', in: 17.0, out: 33.8 },  // gestes : le mycélium pousse
    { src: 'footage/karma-write.mp4', in: 50.0, out: 59.8 },  // la galaxie tourne, calme
  ],
  overlay: {
    theme: 'dark',
    brand: 'Eliot Lab',
    nav: ['Labo', 'Karma'],
    veil: 1,
    lines: [
      { t: 0.6, dur: 4.4, text: 'Karma est un univers qui respire&nbsp;: des milliers de particules, calculées en temps réel.' },
      { t: 4.5, dur: 4.4, text: 'Un univers partagé, qui garde la mémoire de chaque visiteur.' },
      { t: 8.4, dur: 4.4, text: 'Chaque geste crée une onde qui se propage, et laisse une trace.' },
      { t: 12.3, dur: 4.4, text: 'Le mycélium grandit de tous ceux qui sont passés avant vous.' },
      { t: 16.2, dur: 4.6, text: 'Quelques mots confiés à l’univers partent en fumée, et deviennent une étoile.' },
      { t: 20.4, dur: 3.6, text: 'Laissez une trace.', final: true },
    ],
    end: { t: 24.4, title: 'Karma', sub: 'Infinite Universe', meta: 'GLSL · Supabase · Post-processing', url: 'eliotlab.fr/lab/karma' },
  },
};
