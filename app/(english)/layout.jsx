import {browserThemeColor} from '../../lib/appearance.js';
import {publicDocument} from '../../lib/public-page-cache.js';
import PageMotion from '../../lib/native-page-motion.jsx';
import {bootScript} from '../../lib/page-motion.js';
import pages from '../../lib/pages.js';
export async function generateViewport(){return {themeColor:browserThemeColor(await publicDocument())};}
export default async function Layout({children}) {
  const document=await publicDocument();
  return <html lang="en" suppressHydrationWarning><head><link rel="preconnect" href="https://fonts.googleapis.com"/><link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous"/><link rel="stylesheet" href="/festival-native.css"/><script dangerouslySetInnerHTML={{__html:bootScript}}/></head><body style={{margin:0}}><PageMotion paths={Object.keys(pages)} red={document.colors?.['2b141e']??'#ff533d'}/>{children}</body></html>;
}
