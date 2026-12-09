'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

export function RedirectToLogin() {
  const router = useRouter();

  useEffect(() => {
    router.replace('/');
  }, [router]);

  return (
    <main className="login" style={{ placeItems: 'center', display: 'grid' }}>
      <div className="box" style={{ textAlign: 'center' }}>
        <h1>MARKAZ PUBLIC SCHOOL</h1>
        <p className="lead" style={{ marginBottom: 0 }}>
          Redirecting to home...
        </p>
      </div>
    </main>
  );
}
