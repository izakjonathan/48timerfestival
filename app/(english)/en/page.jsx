import {metadataFor,viewportFor} from '../../../lib/seo.js';
import {publicDocument} from '../../../lib/public-page-cache.js';
import NativePage from '../../../lib/native-page.jsx';
export async function generateViewport(){return viewportFor('/en/',await publicDocument());}
export const dynamic = 'force-static';
export const revalidate = 300;
export async function generateMetadata(){return metadataFor('/en/',await publicDocument());}
export default function Page() { return <NativePage route="/en/"/>; }
