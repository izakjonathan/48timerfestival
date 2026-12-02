import { browserThemeColor } from './appearance.js';
import PageMotion from './native-page-motion.jsx';
import { bootScript } from './page-motion.js';
import pages from './pages.js';
import { publicDocument } from './public-page-cache.js';

const publicPaths = Object.keys(pages);

export async function publicViewport() {
  return { themeColor: browserThemeColor(await publicDocument()) };
}

export default async function PublicLayout({ children, lang }) {
  const document = await publicDocument();
  return <html lang={lang} suppressHydrationWarning>
    <head>
      <link rel="preconnect" href="https://fonts.googleapis.com"/>
      <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous"/>
      <link rel="stylesheet" href="/festival-native.css"/>
      <script dangerouslySetInnerHTML={{ __html: bootScript }}/>
    </head>
    <body style={{ margin: 0 }}>
      <PageMotion paths={publicPaths} red={document.colors?.['2b141e'] ?? '#ff533d'}/>
      {children}
    </body>
  </html>;
}
