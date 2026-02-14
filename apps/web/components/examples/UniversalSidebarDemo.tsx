'use client';

import React from 'react';
import { UniversalDashboardLayout } from '@/components/layouts/UniversalDashboardLayout';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { useAuth } from '@/hooks/use-auth';
import { DownloadIcon, RefreshCwIcon, SettingsIcon } from 'lucide-react';

/**
 * Example component showing how to use the UniversalDashboardLayout
 * This replaces all role-specific layout components with a single universal solution
 */
export function UniversalSidebarDemo() {
  const { user } = useAuth();

  if (!user) {
    return <div>Loading...</div>;
  }

  // Example actions for the topbar
  const topbarActions = (
    <div className="flex items-center gap-2">
      <Button variant="outline" size="sm">
        <RefreshCwIcon className="h-4 w-4 mr-2" />
        Refresh
      </Button>
      <Button variant="outline" size="sm">
        <DownloadIcon className="h-4 w-4 mr-2" />
        Export
      </Button>
      <Button variant="outline" size="sm">
        <SettingsIcon className="h-4 w-4 mr-2" />
        Settings
      </Button>
    </div>
  );

  // Example breadcrumb items
  const breadcrumbItems = [
    { label: 'Analytics', href: '/dashboard/analytics' },
    { label: 'Performance' }
  ];

  return (
    <UniversalDashboardLayout
      title="Universal Sidebar Demo"
      description="Demonstrating the universal sidebar system that adapts to all user roles"
      actions={topbarActions}
      breadcrumbItems={breadcrumbItems}
    >
      {/* Example content that would adapt based on user role */}
      <div className="grid gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center justify-between">
              <span>Role-Adaptive Dashboard</span>
              <Badge variant="secondary">{user.role}</Badge>
            </CardTitle>
            <CardDescription>
              This sidebar automatically adapts to your role ({user.role}) and displays relevant navigation items,
              colors, and functionality.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm font-medium">User Info</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold">{user.name || user.username}</div>
                    <p className="text-xs text-muted-foreground">{user.email}</p>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm font-medium">Role</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold">{user.role}</div>
                    <p className="text-xs text-muted-foreground">Active permissions</p>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm font-medium">Company</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold">{user.company || 'N/A'}</div>
                    <p className="text-xs text-muted-foreground">Current context</p>
                  </CardContent>
                </Card>
              </div>

              <div className="space-y-2">
                <h3 className="text-lg font-semibold">Key Features</h3>
                <ul className="space-y-1 text-sm text-muted-foreground">
                  <li>✅ Single sidebar component that adapts to all 7 user roles</li>
                  <li>✅ Role-specific navigation items, colors, and branding</li>
                  <li>✅ Collapsible with icon-only mode and tooltips</li>
                  <li>✅ State persistence across navigation (cookie-based)</li>
                  <li>✅ Mobile-responsive with sheet overlay</li>
                  <li>✅ Integration with existing authentication system</li>
                  <li>✅ Role-specific status indicators and metrics</li>
                  <li>✅ Smooth animations and transitions</li>
                  <li>✅ Sub-menu support with active state tracking</li>
                  <li>✅ Badge indicators for counts and notifications</li>
                </ul>
              </div>

              <div className="space-y-2">
                <h3 className="text-lg font-semibold">Role-Specific Adaptations</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                  <div className="space-y-2">
                    <h4 className="font-medium">Navigation Items</h4>
                    <p className="text-muted-foreground">
                      Each role sees only relevant menu items based on their permissions and responsibilities.
                    </p>
                  </div>
                  <div className="space-y-2">
                    <h4 className="font-medium">Color Themes</h4>
                    <p className="text-muted-foreground">
                      Role-specific color schemes help users identify their context and improve UX.
                    </p>
                  </div>
                  <div className="space-y-2">
                    <h4 className="font-medium">Status Sections</h4>
                    <p className="text-muted-foreground">
                      Dynamic status displays show role-relevant metrics (team status, approvals, etc.).
                    </p>
                  </div>
                  <div className="space-y-2">
                    <h4 className="font-medium">Contextual Information</h4>
                    <p className="text-muted-foreground">
                      Footer and header information adapts to show relevant system status.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Implementation Benefits</CardTitle>
            <CardDescription>
              Advantages of the universal sidebar approach over role-specific components
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-4">
                <h4 className="font-medium text-green-600">Benefits</h4>
                <ul className="space-y-2 text-sm">
                  <li>• <strong>Maintainability:</strong> Single component to maintain instead of 7</li>
                  <li>• <strong>Consistency:</strong> Unified behavior across all roles</li>
                  <li>• <strong>Performance:</strong> Better code reuse and bundle optimization</li>
                  <li>• <strong>Scalability:</strong> Easy to add new roles or features</li>
                  <li>• <strong>Testing:</strong> Centralized logic easier to test</li>
                </ul>
              </div>
              <div className="space-y-4">
                <h4 className="font-medium text-blue-600">Features Preserved</h4>
                <ul className="space-y-2 text-sm">
                  <li>• All existing role-specific navigation</li>
                  <li>• Custom color themes per role</li>
                  <li>• Role-appropriate status displays</li>
                  <li>• Existing authentication integration</li>
                  <li>• Mobile responsiveness</li>
                </ul>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </UniversalDashboardLayout>
  );
}

// Example of how to use in a page component
export default function ExamplePage() {
  return <UniversalSidebarDemo />;
}