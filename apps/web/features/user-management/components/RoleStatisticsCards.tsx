'use client';

import React from 'react';
import { useRoleStatistics } from '../hooks/useRoleStatistics';
import { Card, CardContent } from '@/components/ui/card';
import { UserRole } from '@/gql/graphql';
import {
    Users,
    Crown,
    Building2,
    Globe,
    MapPin,
    UserCheck,
    Shield,
    Scale,
    ClipboardCheck,
} from 'lucide-react';

interface RoleStatisticsCardsProps {
    companyId?: string;
    roles?: UserRole[];
}

const roleConfig: Record<
    UserRole,
    { label: string; icon: React.ComponentType<{ className?: string }>; iconColor: string; iconBg: string }
> = {
    [UserRole.SuperAdmin]: {
        label: 'Super Admin',
        icon: Crown,
        iconColor: 'text-violet-600',
        iconBg: 'bg-violet-100',
    },
    [UserRole.CompanyAdmin]: {
        label: 'Admin Perusahaan',
        icon: Building2,
        iconColor: 'text-blue-600',
        iconBg: 'bg-blue-100',
    },
    [UserRole.AreaManager]: {
        label: 'Area Manager',
        icon: Globe,
        iconColor: 'text-indigo-600',
        iconBg: 'bg-indigo-100',
    },
    [UserRole.Manager]: {
        label: 'Manager',
        icon: MapPin,
        iconColor: 'text-emerald-600',
        iconBg: 'bg-emerald-100',
    },
    [UserRole.Asisten]: {
        label: 'Asisten',
        icon: UserCheck,
        iconColor: 'text-amber-700',
        iconBg: 'bg-amber-100',
    },
    [UserRole.Mandor]: {
        label: 'Mandor',
        icon: Users,
        iconColor: 'text-orange-600',
        iconBg: 'bg-orange-100',
    },
    [UserRole.Satpam]: {
        label: 'Satpam',
        icon: Shield,
        iconColor: 'text-rose-600',
        iconBg: 'bg-rose-100',
    },
    [UserRole.Timbangan]: {
        label: 'Timbangan',
        icon: Scale,
        iconColor: 'text-pink-600',
        iconBg: 'bg-pink-100',
    },
    [UserRole.Grading]: {
        label: 'Grading',
        icon: ClipboardCheck,
        iconColor: 'text-yellow-700',
        iconBg: 'bg-yellow-100',
    },
};

export function RoleStatisticsCards({ companyId, roles }: RoleStatisticsCardsProps) {
    const { statistics, isLoading } = useRoleStatistics({ companyId, roles });
    const placeholderCount = roles?.length ?? 7;

    if (isLoading) {
        return (
            <Card className="rounded-2xl border border-slate-200 bg-slate-50 shadow-sm animate-pulse">
                <CardContent className="p-6 md:p-8">
                    <div className="mb-8 space-y-3">
                        <div className="h-8 w-52 rounded bg-slate-200" />
                        <div className="h-5 w-80 rounded bg-slate-100" />
                    </div>
                    <div className="grid grid-cols-2 gap-x-6 gap-y-8 md:grid-cols-4 xl:grid-cols-7">
                        {Array.from({ length: placeholderCount }).map((_, i) => (
                            <div key={i} className="flex flex-col items-center gap-3">
                                <div className="h-16 w-16 rounded-full bg-slate-100" />
                                <div className="h-9 w-8 rounded bg-slate-200" />
                                <div className="h-5 w-24 rounded bg-slate-100" />
                            </div>
                        ))}
                    </div>
                </CardContent>
            </Card>
        );
    }

    return (
        <Card className="rounded-2xl border border-slate-200 bg-slate-50 shadow-sm">
            <CardContent className="p-6 md:p-8">
                <div className="mb-8">
                    <div className="flex items-center gap-3">
                        <Users className="h-7 w-7 text-slate-800" />
                        <h2 className="text-3xl font-semibold text-slate-900">Distribusi Peran</h2>
                    </div>
                    <p className="mt-3 text-base text-slate-600 md:text-[1.05rem]">
                        Distribusi pengguna berdasarkan peran dalam sistem
                    </p>
                </div>

                <div className="grid grid-cols-2 gap-x-6 gap-y-8 md:grid-cols-4 xl:grid-cols-7">
                    {statistics.map((stat) => {
                        const config = roleConfig[stat.role as UserRole] || {
                            label: stat.role,
                            icon: Users,
                            iconColor: 'text-slate-600',
                            iconBg: 'bg-slate-100',
                        };
                        const Icon = config.icon;

                        return (
                            <div key={stat.role} className="flex flex-col items-center text-center">
                                <div className={`mb-4 flex h-16 w-16 items-center justify-center rounded-full ${config.iconBg}`}>
                                    <Icon className={`h-8 w-8 ${config.iconColor}`} />
                                </div>
                                <div className="text-[2.4rem] font-bold leading-none text-slate-900">{stat.count}</div>
                                <p className="mt-3 text-[1.05rem] text-slate-600">{config.label}</p>
                            </div>
                        );
                    })}
                </div>
            </CardContent>
        </Card>
    );
}
