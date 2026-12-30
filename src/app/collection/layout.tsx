import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'My collection',
  description: 'Artifacts you have saved, with notes and exports.',
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
