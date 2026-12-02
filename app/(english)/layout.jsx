import PublicLayout, { publicViewport } from '../../lib/public-layout.jsx';

export const generateViewport = publicViewport;

export default function Layout({ children }) {
  return <PublicLayout lang="en">{children}</PublicLayout>;
}
