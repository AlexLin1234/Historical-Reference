import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Kits',
  description: 'Impressions and the museum evidence for each piece of kit.',
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
