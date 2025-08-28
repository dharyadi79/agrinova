import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Dashboard',
  description: 'AgrInova Dashboard - Monitor dan kelola sistem perkebunan kelapa sawit',
}

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-emerald-50/20 to-teal-50/30">
      {/* Content without header - DashboardLayout components will handle their own headers */}
      {children}
    </div>
  )
}