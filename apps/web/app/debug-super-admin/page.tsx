'use client';

import React from 'react';
import { SuperAdminAccessDebug } from '@/components/debug/super-admin-access-debug';

export default function DebugSuperAdminPage() {
  return (
    <div className="min-h-screen bg-gray-50 py-8 px-4">
      <div className="max-w-6xl mx-auto">
        <h1 className="text-2xl font-bold text-center mb-8">
          Super Admin Access Debug Page
        </h1>
        <SuperAdminAccessDebug />
      </div>
    </div>
  );
}