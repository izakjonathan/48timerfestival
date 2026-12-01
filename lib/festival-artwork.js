import { imageKey } from './appearance.js';
import { image } from './native-chrome.jsx';

const assets='/festival-assets/wp-content/uploads/';
export const desktopPoster=assets+'2026/02/48-timer-plakat-til-hjemmeside-1.png';
export const mobilePoster=assets+'2026/03/48-timer-plakat-til-hjemmeside_mobil.jpg.png';

export function posterArtwork(document){
  return {
    desktop:image(document,desktopPoster),
    mobile:document.images?.[imageKey(mobilePoster)]??(document.images?.[imageKey(desktopPoster)]||image(document,mobilePoster)),
  };
}
