'use client';

import { useRouter } from 'next/navigation';
import { useEffect } from 'react';

export default function HarvestInputPage() {
  const router = useRouter();

  useEffect(() => {
    // Redirect to multiple-entry page as this is now the main harvest input method
    router.replace('/dashboard/mandor/panen/multiple-entry');
  }, [router]);

  return null;
}