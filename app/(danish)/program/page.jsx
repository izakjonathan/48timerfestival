import {metadataFor,eventAt,viewportFor} from '../../../lib/seo.js';
import {publicDocument} from '../../../lib/public-page-cache.js';
import NativePage from '../../../lib/native-page.jsx';
export async function generateViewport(){return viewportFor('/program/',await publicDocument());}
export const dynamic = 'force-dynamic';
export async function generateMetadata(){return metadataFor('/program/',await publicDocument());}
export default function Page() { return <NativePage route="/program/"/>; }
