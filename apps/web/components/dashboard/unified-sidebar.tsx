"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Badge } from "@/components/ui/badge"
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible"
import {
  Home,
  Users,
  UserCheck,
  Truck,
  Shield,
  ShieldCheck,
  Factory,
  Map,
  ChevronDown,
  ChevronRight,
  Scale,
  Star,
  ClipboardList,
  BarChart3,
  Settings,
  FileText,
  Clock,

  Lock,
  Building,
  UserCog,
  Crown,
  Menu,
  LayoutGrid
} from "lucide-react"
import { useState } from "react"

// Role-based navigation configuration
const roleBasedNavigation = {
  MANDOR: {
    main: [
      { name: "Dashboard", href: "/", icon: Home, current: false },
    ],
    harvest: [
      { name: "Input Panen", href: "/harvest", icon: ClipboardList, current: false },
      { name: "Timbangan", href: "/timbangan", icon: Scale, current: false },
      { name: "Grading", href: "/grading", icon: Star, current: false },
    ],
    security: [
      { name: "Gate Check", href: "/gate-check", icon: Shield, current: false },
    ]
  },
  ASISTEN: {
    main: [
      { name: "Dashboard", href: "/", icon: Home, current: false },
    ],
    harvest: [
      { name: "Approval Panen", href: "/approvals", icon: ClipboardList, current: false },
      { name: "Timbangan", href: "/timbangan", icon: Scale, current: false },
      { name: "Grading", href: "/grading", icon: Star, current: false },
    ],
    management: [
      { name: "Karyawan", href: "/users", icon: Users, current: false },
      { name: "Laporan Panen", href: "/harvest", icon: FileText, current: false },
    ]
  },
  MANAGER: {
    main: [
      { name: "Dashboard", href: "/", icon: Home, current: false },
    ],
    operations: [
      { name: "Manajemen Panen", href: "/harvest", icon: ClipboardList, current: false },
      { name: "Timbangan", href: "/timbangan", icon: Scale, current: false },
      { name: "Grading", href: "/grading", icon: Star, current: false },
      { name: "Gate Check", href: "/gate-check", icon: Shield, current: false },
    ],
    management: [
      { name: "Karyawan", href: "/users", icon: Users, current: false },
      { name: "Laporan", href: "/reports", icon: BarChart3, current: false },
      { name: "Analytics", href: "/analytics", icon: BarChart3, current: false },
    ]
  },
  AREA_MANAGER: {
    main: [
      { name: "Dashboard", href: "/", icon: Home, current: false },
    ],
    oversight: [
      { name: "Monitoring Panen", href: "/harvest", icon: ClipboardList, current: false },
      { name: "Timbangan", href: "/timbangan", icon: Scale, current: false },
      { name: "Grading", href: "/grading", icon: Star, current: false },
      { name: "Gate Check", href: "/gate-check", icon: Shield, current: false },
    ],
    reporting: [
      { name: "Executive Reports", href: "/area-manager/executive-reports", icon: FileText, current: false },
      { name: "Regional Analytics", href: "/area-manager/regional-analytics", icon: BarChart3, current: false },
      { name: "Comparison", href: "/area-manager/comparison", icon: BarChart3, current: false },
    ]
  },
  SATPAM: {
    main: [
      { name: "Dashboard", href: "/", icon: Home, current: false },
    ],
    security: [
      { name: "Gate Check", href: "/gate-check", icon: Shield, current: false },
    ]
  },
  TIMBANGAN: {
    main: [
      { name: "Dashboard", href: "/", icon: Home, current: false },
    ],
    weighing: [
      { name: "Timbangan TBS", href: "/timbangan", icon: Scale, current: false },
      { name: "Riwayat Timbangan", href: "/timbangan/history", icon: FileText, current: false },
    ],
    operations: [
      { name: "Antrian Kendaraan", href: "/timbangan/queue", icon: Users, current: false },
      { name: "Laporan Harian", href: "/timbangan/reports", icon: BarChart3, current: false },
    ]
  },
  GRADING: {
    main: [
      { name: "Dashboard", href: "/", icon: Home, current: false },
    ],
    grading: [
      { name: "Grading TBS", href: "/grading", icon: Star, current: false },
      { name: "Approval Grading", href: "/grading/approvals", icon: ShieldCheck, current: false },
      { name: "Riwayat Grading", href: "/grading/history", icon: FileText, current: false },
    ],
    analytics: [
      { name: "Statistik Kualitas", href: "/grading/analytics", icon: BarChart3, current: false },
      { name: "Laporan Grading", href: "/grading/reports", icon: FileText, current: false },
    ]
  },
  COMPANY_ADMIN: {
    main: [
      { name: "Dashboard", href: "/", icon: Home, current: false },
    ],
    company: [
      { name: "Users Management", href: "/users", icon: Users, current: false },
      { name: "Karyawan", href: "/employees", icon: UserCheck, current: false },
      { name: "Unit Kendaraan", href: "/vehicles", icon: Truck, current: false },
      { name: "Estate", href: "/estates", icon: Factory, current: false },
      { name: "Divisi", href: "/divisions", icon: Map, current: false },
      { name: "Blok", href: "/blocks", icon: LayoutGrid, current: false },
    ]
  },
  SUPER_ADMIN: {
    main: [
      { name: "Dashboard", href: "/", icon: Home, current: false },
    ],
    system: [
      { name: "User Management", href: "/users", icon: UserCog, current: false },
      { name: "Companies", href: "/companies", icon: Building, current: false },
    ],
    administration: [
      { name: "API Management", href: "/api-management", icon: Lock, current: false },
      { name: "Roles & Permissions", href: "/rbac-management", icon: ShieldCheck, current: false },
      { name: "Management Sessions", href: "/management-sessions", icon: Clock, current: false },
      { name: "Management Token", href: "/management-token", icon: Lock, current: false },
    ]
  }
}

// Section configurations
const sectionConfig = {
  main: {
    title: "Utama",
    icon: Home
  },
  harvest: {
    title: "Panen & Operasional",
    icon: ClipboardList
  },
  operations: {
    title: "Operasional",
    icon: Settings
  },
  oversight: {
    title: "Monitoring",
    icon: BarChart3
  },
  security: {
    title: "Keamanan",
    icon: Shield
  },
  management: {
    title: "Manajemen",
    icon: Users
  },
  company: {
    title: "Perusahaan",
    icon: Building
  },
  system: {
    title: "Sistem",
    icon: Settings
  },
  reporting: {
    title: "Laporan",
    icon: FileText
  },
  administration: {
    title: "Administrasi & Keamanan",
    icon: ShieldCheck
  },
  weighing: {
    title: "Timbangan",
    icon: Scale
  },
  grading: {
    title: "Quality Control",
    icon: Star
  },
  analytics: {
    title: "Analytics",
    icon: BarChart3
  }
}

interface SidebarProps {
  userRole: string
  userName: string
  isCollapsed?: boolean
  onToggleCollapse?: () => void
}

export function UnifiedSidebar({ userRole, userName, isCollapsed = false, onToggleCollapse }: SidebarProps) {
  const pathname = usePathname()
  const [collapsedSections, setCollapsedSections] = useState<Record<string, boolean>>({})

  const normalizedRole = userRole.trim().toUpperCase().replace(/\s+/g, "_")
  const displayRole = normalizedRole.replace(/_/g, " ")
  const roleConfig = roleBasedNavigation[normalizedRole as keyof typeof roleBasedNavigation]

  if (!roleConfig) {
    console.warn(`No navigation configuration found for role: ${userRole} (normalized: ${normalizedRole})`)
    return null
  }

  const toggleSection = (section: string) => {
    setCollapsedSections(prev => ({
      ...prev,
      [section]: !prev[section]
    }))
  }

  const isItemActive = (href: string) => {
    return pathname === href || pathname.startsWith(href + "/")
  }

  const renderNavigationSection = (sectionKey: string, items: any[]) => {
    if (items.length === 0) return null

    const sectionInfo = sectionConfig[sectionKey as keyof typeof sectionConfig]
    const isSectionCollapsed = collapsedSections[sectionKey]

    return (
      <div key={sectionKey} className="mb-2">
        <Collapsible
          open={!isSectionCollapsed}
          onOpenChange={() => toggleSection(sectionKey)}
        >
          <CollapsibleTrigger asChild>
            <Button
              variant="ghost"
              className={cn(
                "w-full justify-between h-8 px-2 text-sm font-medium text-muted-foreground hover:text-foreground",
                isCollapsed && "hidden"
              )}
            >
              <span className="flex items-center gap-2">
                <sectionInfo.icon className="h-4 w-4" />
                {sectionInfo.title}
              </span>
              {isSectionCollapsed ? (
                <ChevronRight className="h-4 w-4" />
              ) : (
                <ChevronDown className="h-4 w-4" />
              )}
            </Button>
          </CollapsibleTrigger>
          <CollapsibleContent>
            <div className="space-y-1 pl-6">
              {items.map((item) => (
                <Link
                  key={item.name}
                  href={item.href}
                  className={cn(
                    "flex items-center gap-3 rounded-md px-3 py-2 text-sm transition-colors hover:bg-accent hover:text-accent-foreground",
                    isItemActive(item.href) ? "bg-accent text-accent-foreground" : "text-muted-foreground",
                    isCollapsed && "justify-center px-2"
                  )}
                >
                  <item.icon className="h-4 w-4 shrink-0" />
                  {!isCollapsed && <span>{item.name}</span>}
                  {isItemActive(item.href) && !isCollapsed && (
                    <Badge variant="secondary" className="ml-auto">
                      Aktif
                    </Badge>
                  )}
                </Link>
              ))}
            </div>
          </CollapsibleContent>
        </Collapsible>
      </div>
    )
  }

  return (
    <div className={cn(
      "flex h-full flex-col border-r bg-background",
      isCollapsed ? "w-16" : "w-64"
    )}>
      {/* Header */}
      <div className="flex h-16 items-center border-b px-4">
        {isCollapsed ? (
          <Button variant="ghost" size="icon" onClick={onToggleCollapse}>
            <Menu className="h-4 w-4" />
          </Button>
        ) : (
          <div className="flex items-center justify-between w-full">
            <div>
              <h2 className="text-lg font-semibold">Agrinova</h2>
              <p className="text-xs text-muted-foreground">
                {userName} - {displayRole}
              </p>
            </div>
            <Button variant="ghost" size="icon" onClick={onToggleCollapse}>
              <ChevronDown className="h-4 w-4 rotate-270" />
            </Button>
          </div>
        )}
      </div>

      {/* Navigation */}
      <ScrollArea className="flex-1 px-2 py-4">
        <div className="space-y-4">
          {Object.entries(roleConfig).map(([sectionKey, items]) =>
            renderNavigationSection(sectionKey, items)
          )}
        </div>
      </ScrollArea>


    </div>
  )
}

