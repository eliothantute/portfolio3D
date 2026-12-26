// Vue « regarder dehors » : un clic sur la fenêtre amène la caméra face à la vitre (CameraRig) ; Échap / bouton pour revenir.
export const OPEN_WINDOW = "open-window";
export const CLOSE_WINDOW = "close-window";
// open = demandé ; e = progression lissée du vol de caméra (0 → 1), écrite par CameraRig
export const windowView = { open: false, e: 0 };
