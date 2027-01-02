// Vue « regarder dehors » : un clic sur la fenêtre amène la caméra face à la vitre (CameraRig) ; Échap / bouton pour revenir.
export const OPEN_WINDOW = "open-window";
export const CLOSE_WINDOW = "close-window";
// open = demandé ; e = progression lissée du vol de caméra (0 → 1), écrite par CameraRig
// pan = cap du regard dans le paysage (radians, 0 = vue de départ, positif = vers la droite) ; panGoal = demandé par le glissement
export const windowView = { open: false, e: 0, pan: 0, panGoal: 0 };
