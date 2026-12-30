import { cn } from '@/lib/utils';

interface BadgeProps {
  children: React.ReactNode;
  variant?: 'default' | 'met' | 'va' | 'cleveland' | 'smithsonian' | 'harvard' | 'chicago' | 'mia' | 'europeana' | 'smk' | 'wellcome' | 'ksamsok' | 'loc' | 'princeton' | 'rijksmuseum' | 'scraped';
  className?: string;
}

const variantClasses: Record<string, string> = {
  default: 'bg-steel/20 text-steel dark:bg-steel/30 dark:text-steel-light',
  met: 'bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300',
  va: 'bg-purple-100 text-purple-800 dark:bg-purple-900/40 dark:text-purple-300',
  cleveland: 'bg-green-100 text-green-800 dark:bg-green-900/40 dark:text-green-300',
  smithsonian: 'bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-300',
  harvard: 'bg-rose-100 text-rose-800 dark:bg-rose-900/40 dark:text-rose-300',
  chicago: 'bg-teal-100 text-teal-800 dark:bg-teal-900/40 dark:text-teal-300',
  mia: 'bg-cyan-100 text-cyan-800 dark:bg-cyan-900/40 dark:text-cyan-300',
  europeana: 'bg-indigo-100 text-indigo-800 dark:bg-indigo-900/40 dark:text-indigo-300',
  smk: 'bg-sky-100 text-sky-800 dark:bg-sky-900/40 dark:text-sky-300',
  wellcome: 'bg-lime-100 text-lime-800 dark:bg-lime-900/40 dark:text-lime-300',
  ksamsok: 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/40 dark:text-yellow-300',
  loc: 'bg-stone-200 text-stone-800 dark:bg-stone-800/60 dark:text-stone-200',
  princeton: 'bg-orange-100 text-orange-900 dark:bg-orange-900/40 dark:text-orange-300',
  rijksmuseum: 'bg-orange-100 text-orange-800 dark:bg-orange-900/40 dark:text-orange-300',
  scraped: 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300',
};

export function Badge({ children, variant = 'default', className }: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium',
        variantClasses[variant],
        className
      )}
    >
      {children}
    </span>
  );
}
