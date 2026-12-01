import {browserThemeColor} from '../../lib/appearance.js';
import {publicDocument} from '../../lib/public-page-cache.js';
import {posterArtwork} from '../../lib/festival-artwork.js';
import {optimized} from '../../lib/native-chrome.jsx';
import PageMotion from '../../lib/native-page-motion.jsx';
import {bootScript} from '../../lib/page-motion.js';
import pages from '../../lib/pages.js';
export async function generateViewport(){return {themeColor:browserThemeColor(await publicDocument())};}
export default async function Layout({children}) {
  const document=await publicDocument();
  const art=posterArtwork(document);
  const artwork={desktop:optimized(art.desktop,828,85),mobile:optimized(art.mobile,640,85)};
  return <html lang="da" suppressHydrationWarning><head><link rel="preconnect" href="https://fonts.googleapis.com"/><link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous"/><link rel="stylesheet" href="/festival-native.css"/><script dangerouslySetInnerHTML={{__html:bootScript}}/></head><body style={{margin:0}}><PageMotion artwork={artwork} paths={Object.keys(pages)} red={document.colors?.['2b141e']??'#ff533d'}/>{children}</body></html>;
}
