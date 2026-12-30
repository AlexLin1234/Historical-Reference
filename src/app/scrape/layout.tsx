import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Read a museum page',
  description: 'Save an object page from a museum without a public API.',
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
