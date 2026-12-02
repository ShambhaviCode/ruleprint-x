import { useEffect, useState } from 'react';

/** Minimal hash router: #/lab/attack/T03 -> ['lab', 'attack', 'T03'] */
export function useRoute(): string[] {
  const parse = () => window.location.hash.replace(/^#\/?/, '').split('/').filter(Boolean);
  const [route, setRoute] = useState(parse);
  useEffect(() => {
    const on = () => {
      setRoute(parse());
    };
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  return route;
}

export function go(path: string) {
  const next = `#/${path.replace(/^\/+/, '')}`;
  if (window.location.hash !== next) {
    window.location.hash = next;
    window.scrollTo({ top: 0 });
  }
}
