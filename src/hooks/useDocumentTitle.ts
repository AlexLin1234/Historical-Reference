'use client';

import { useEffect } from 'react';

const SITE = "Reenactor's Reference";

/**
 * Name the tab after what the page shows. The pages are client-rendered, so
 * their server title is generic until the data is loaded. Next.js can write
 * its own title after this runs, so the head is watched and ours put back.
 */
export function useDocumentTitle(title: string | null | undefined) {
  useEffect(() => {
    if (!title) return;
    const ours = `${title} · ${SITE}`;
    let theirs = document.title;
    const apply = () => {
      if (document.title === ours) return;
      theirs = document.title;
      document.title = ours;
    };
    apply();
    const observer = new MutationObserver(apply);
    observer.observe(document.head, { childList: true, subtree: true, characterData: true });
    return () => {
      observer.disconnect();
      if (document.title === ours) document.title = theirs;
    };
  }, [title]);
}
