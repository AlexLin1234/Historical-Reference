import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Shared kit',
  description: 'A kit someone shared, with its museum references.',
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
