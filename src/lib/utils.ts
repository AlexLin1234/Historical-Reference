import { clsx, type ClassValue } from 'clsx';

export function cn(...inputs: ClassValue[]) {
  return clsx(inputs);
}

export function stripHtml(str: string): string {
  return str.replace(/<[^>]*>/g, '');
}
