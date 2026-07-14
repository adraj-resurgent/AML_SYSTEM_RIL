'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import s from './LogoutButton.module.css';

export default function LogoutButton() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  const handleLogout = async () => {
    setLoading(true);
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
    } finally {
      router.push('/login');
    }
  };

  return (
    <button onClick={handleLogout} disabled={loading} className={s.btn}>
      {loading ? 'Signing out…' : 'Sign Out'}
    </button>
  );
}
