'use client';

import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { RoleDashboardProps } from '@/features/dashboard/types/dashboard';
import { UniversalDashboardLayout } from '@/components/layouts/UniversalDashboardLayout';

export default function TimbangDashboard({ role }: RoleDashboardProps) {
    return (
        <UniversalDashboardLayout
            title="Timbangan Dashboard"
            description="Manage weighing operations"
        >
            <Card>
                <CardHeader>
                    <CardTitle>Welcome to Timbangan Dashboard</CardTitle>
                </CardHeader>
                <CardContent>
                    <p>This feature is coming soon.</p>
                </CardContent>
            </Card>
        </UniversalDashboardLayout>
    );
}
