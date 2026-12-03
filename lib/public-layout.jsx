import { browserThemeColor } from './appearance.js';
import PageMotion from './native-page-motion.jsx';
import { bootScript } from './page-motion.js';
import pages from './pages.js';
import { publicDocument } from './public-page-cache.js';
import { bannerImage, image } from './native-chrome.jsx';

const publicPaths = Object.keys(pages);

export async function publicViewport() {
  return { themeColor: browserThemeColor(await publicDocument()) };
}

export default async function PublicLayout({ children, lang }) {
  const document = await publicDocument();
  const banners = {};
  for (const [path, page] of Object.entries(pages)) {
    const first = page.content[0];
    if (first?.type === 'banner' && first.image) {
      banners[path] = bannerImage(image(document, first.image));
    }
  }
  return <html lang={lang} suppressHydrationWarning>
    <head>
      <link rel="manifest" href="/festival.webmanifest"/>
      <link rel="icon" href="/favicon.png" type="image/png" sizes="192x192"/>
      <link rel="apple-touch-icon" href="/favicon.png"/>
      <link rel="stylesheet" href="/festival-native.css"/>
      <script dangerouslySetInnerHTML={{ __html: bootScript }}/>
    </head>
    <body style={{ margin: 0 }}>
      <PageMotion paths={publicPaths} banners={banners} red={document.colors?.['2b141e'] ?? '#ff533d'}/>
      {children}
    </body>
  </html>;
}
