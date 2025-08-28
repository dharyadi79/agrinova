'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { PERMISSIONS } from '@/types/auth';
import { ProtectedRoute } from '@/components/auth/protected-route';
import { SuperAdminLayout } from '@/components/layout/super-admin-layout';
import { InteractiveOrgChart } from '@/components/hierarchy/interactive-org-chart';
import { HierarchyControlPanel } from '@/components/hierarchy/hierarchy-control-panel';

import { 
  HierarchyAPI, 
  HierarchyNode, 
  HierarchyFilters, 
  BulkOperation,
  HierarchyConflict,
  HierarchyValidation 
} from '@/lib/api/hierarchy-api';

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { 
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Progress } from '@/components/ui/progress';
import { Separator } from '@/components/ui/separator';
import { ScrollArea } from '@/components/ui/scroll-area';
import { toast } from 'sonner';

import {
  RefreshCw,
  AlertTriangle,
  CheckCircle,
  Zap,
  Eye,
  Edit,
  Trash2,
  Plus,
  Save,
  X,
  Building,
  MapPin,
  Grid3x3,
  Square,
  Users,
  BarChart3,
  Activity,
  Clock,
  Globe,
  Layers,
  TrendingUp,
  TrendingDown,
  Target,
  Info,
  AlertCircle,
  FileText,
  Settings,
  Network,
  Workflow
} from 'lucide-react';

import { cn } from '@/lib/utils';

interface HierarchyFormData {
  type: 'company' | 'estate' | 'divisi' | 'block';
  code: string;
  name: string;
  description: string;
  isActive: boolean;
  metadata: Record<string, any>;
  customFields: Record<string, any>;
  geospatial?: {
    latitude?: number;
    longitude?: number;
    elevation?: number;
  };
  tags: string[];
}

interface ConflictResolutionDialogProps {
  conflicts: HierarchyConflict[];
  onResolve: (conflictId: string, resolution: any) => Promise<void>;
  onClose: () => void;
}

// Conflict Resolution Dialog
function ConflictResolutionDialog({ conflicts, onResolve, onClose }: ConflictResolutionDialogProps) {
  const [selectedConflict, setSelectedConflict] = useState<HierarchyConflict | null>(null);
  const [resolutionNotes, setResolutionNotes] = useState('');
  const [isResolving, setIsResolving] = useState(false);

  const handleResolve = async (action: 'auto_resolve' | 'manual_resolve' | 'ignore') => {
    if (!selectedConflict) return;

    setIsResolving(true);
    try {
      await onResolve(selectedConflict.id, {
        action,
        notes: resolutionNotes
      });
      toast.success('Conflict resolved successfully');
      setSelectedConflict(null);
      setResolutionNotes('');
    } catch (error) {
      toast.error('Failed to resolve conflict');
    } finally {
      setIsResolving(false);
    }
  };

  return (
    <Dialog open={conflicts.length > 0} onOpenChange={() => onClose()}>
      <DialogContent className="max-w-4xl max-h-[80vh] flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <AlertTriangle className="h-5 w-5 text-red-500" />
            Hierarchy Conflicts ({conflicts.length})
          </DialogTitle>
          <DialogDescription>
            Resolve data conflicts to maintain hierarchy integrity
          </DialogDescription>
        </DialogHeader>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 flex-1 overflow-hidden">
          {/* Conflicts List */}
          <div className="space-y-2">
            <h3 className="font-medium">Active Conflicts</h3>
            <ScrollArea className="h-64">
              <div className="space-y-2">
                {conflicts.map(conflict => (
                  <Card 
                    key={conflict.id}
                    className={cn(
                      'cursor-pointer transition-colors',
                      selectedConflict?.id === conflict.id && 'border-blue-500 bg-blue-50'
                    )}
                    onClick={() => setSelectedConflict(conflict)}
                  >
                    <CardHeader className="pb-2">
                      <div className="flex items-center justify-between">
                        <Badge 
                          variant={
                            conflict.severity === 'critical' ? 'destructive' :
                            conflict.severity === 'high' ? 'destructive' :
                            conflict.severity === 'medium' ? 'secondary' : 'outline'
                          }
                        >
                          {conflict.severity}
                        </Badge>
                        <div className="text-xs text-gray-500">
                          {new Date(conflict.createdAt).toLocaleDateString()}
                        </div>
                      </div>
                      <div className="text-sm font-medium">{conflict.type.replace('_', ' ')}</div>
                      <div className="text-sm text-gray-600">{conflict.description}</div>
                    </CardHeader>
                  </Card>
                ))}
              </div>
            </ScrollArea>
          </div>

          {/* Resolution Panel */}
          <div className="space-y-4">
            {selectedConflict ? (
              <>
                <h3 className="font-medium">Conflict Resolution</h3>
                <div className="space-y-3">
                  <div>
                    <Label className="text-sm font-medium">Description</Label>
                    <p className="text-sm text-gray-600 mt-1">{selectedConflict.description}</p>
                  </div>

                  <div>
                    <Label className="text-sm font-medium">Suggested Resolution</Label>
                    <p className="text-sm text-gray-600 mt-1">{selectedConflict.suggestedResolution}</p>
                  </div>

                  <div>
                    <Label className="text-sm font-medium">Affected Nodes</Label>
                    <div className="flex gap-1 mt-1">
                      {selectedConflict.affectedNodes.map(nodeId => (
                        <Badge key={nodeId} variant="outline" className="text-xs">
                          {nodeId}
                        </Badge>
                      ))}
                    </div>
                  </div>

                  <div>
                    <Label htmlFor="resolution-notes">Resolution Notes</Label>
                    <Textarea
                      id="resolution-notes"
                      placeholder="Add notes for this resolution..."
                      value={resolutionNotes}
                      onChange={(e) => setResolutionNotes(e.target.value)}
                      className="mt-1"
                      rows={3}
                    />
                  </div>

                  <div className="flex gap-2 pt-2">
                    {selectedConflict.autoResolvable && (
                      <Button
                        size="sm"
                        onClick={() => handleResolve('auto_resolve')}
                        disabled={isResolving}
                      >
                        <Zap className="h-4 w-4 mr-1" />
                        Auto Resolve
                      </Button>
                    )}
                    <Button
                      size="sm"
                      onClick={() => handleResolve('manual_resolve')}
                      disabled={isResolving}
                      variant="outline"
                    >
                      Manual Resolve
                    </Button>
                    <Button
                      size="sm"
                      onClick={() => handleResolve('ignore')}
                      disabled={isResolving}
                      variant="ghost"
                    >
                      Ignore
                    </Button>
                  </div>
                </div>
              </>
            ) : (
              <div className="flex items-center justify-center h-64 text-gray-500">
                <div className="text-center">
                  <AlertTriangle className="h-8 w-8 mx-auto mb-2 text-gray-400" />
                  <p>Select a conflict to view resolution options</p>
                </div>
              </div>
            )}
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Close
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// Real-time Activity Feed Component
function ActivityFeed({ className }: { className?: string }) {
  const [activities, setActivities] = useState<Array<{
    id: string;
    type: string;
    message: string;
    timestamp: string;
    user: string;
  }>>([]);

  useEffect(() => {
    const unsubscribe = HierarchyAPI.subscribe((event) => {
      const newActivity = {
        id: `activity_${Date.now()}`,
        type: event.type,
        message: getActivityMessage(event),
        timestamp: event.timestamp,
        user: event.userId || 'System'
      };
      
      setActivities(prev => [newActivity, ...prev.slice(0, 9)]);
    });

    return unsubscribe;
  }, []);

  const getActivityMessage = (event: any) => {
    switch (event.type) {
      case 'node_created':
        return `New ${event.data?.type || 'node'} "${event.data?.name || event.nodeId}" created`;
      case 'node_updated':
        return `Node "${event.nodeId}" was updated`;
      case 'node_moved':
        return `Node "${event.nodeId}" was moved`;
      case 'node_deleted':
        return `Node "${event.nodeId}" was deleted`;
      case 'hierarchy_imported':
        return `${event.imported} nodes imported`;
      case 'bulk_operation_completed':
        return `Bulk ${event.operation} completed on ${event.nodeIds.length} nodes`;
      default:
        return `${event.type} occurred`;
    }
  };

  if (activities.length === 0) {
    return (
      <Card className={className}>
        <CardHeader>
          <CardTitle className="text-lg">Activity Feed</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-center text-gray-500 py-8">
            <Activity className="h-8 w-8 mx-auto mb-2 text-gray-400" />
            <p>No recent activity</p>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle className="text-lg">Activity Feed</CardTitle>
        <CardDescription>Real-time hierarchy changes</CardDescription>
      </CardHeader>
      <CardContent>
        <ScrollArea className="h-64">
          <div className="space-y-3">
            {activities.map(activity => (
              <motion.div
                key={activity.id}
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                className="flex items-start gap-3 p-2 rounded-lg hover:bg-gray-50"
              >
                <div className="w-2 h-2 bg-blue-500 rounded-full mt-2 flex-shrink-0" />
                <div className="flex-1 min-w-0">
                  <p className="text-sm text-gray-900">{activity.message}</p>
                  <div className="flex items-center gap-2 mt-1">
                    <span className="text-xs text-gray-500">{activity.user}</span>
                    <span className="text-xs text-gray-400">•</span>
                    <span className="text-xs text-gray-400">
                      {new Date(activity.timestamp).toLocaleTimeString()}
                    </span>
                  </div>
                </div>
              </motion.div>
            ))}
          </div>
        </ScrollArea>
      </CardContent>
    </Card>
  );
}

// Main Hierarchy Management Content
function HierarchyManagementContent() {
  // State management
  const [hierarchyData, setHierarchyData] = useState<{
    tree: HierarchyNode[];
    stats: any;
    metadata: any;
  } | null>(null);
  const [selectedNodes, setSelectedNodes] = useState<string[]>([]);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<'tree' | 'grid' | 'network'>('tree');
  const [filters, setFilters] = useState<HierarchyFilters>({
    includeStats: true,
    includePermissions: true,
    includeConflicts: true
  });
  const [conflicts, setConflicts] = useState<HierarchyConflict[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showDeleteAlert, setShowDeleteAlert] = useState(false);
  const [showConflicts, setShowConflicts] = useState(false);
  const [currentNode, setCurrentNode] = useState<HierarchyNode | null>(null);
  const [formData, setFormData] = useState<HierarchyFormData>({
    type: 'estate',
    code: '',
    name: '',
    description: '',
    isActive: true,
    metadata: {},
    customFields: {},
    tags: []
  });
  const [realtimeConnected, setRealtimeConnected] = useState(false);

  // Load hierarchy data
  const loadHierarchyData = useCallback(async () => {
    try {
      setLoading(true);
      const [hierarchyResponse, conflictsResponse] = await Promise.all([
        HierarchyAPI.getHierarchyTree(filters),
        HierarchyAPI.getConflicts()
      ]);
      
      setHierarchyData(hierarchyResponse);
      setConflicts(conflictsResponse);
      setRealtimeConnected(true);
    } catch (error) {
      console.error('Failed to load hierarchy data:', error);
      toast.error('Failed to load hierarchy data');
    } finally {
      setLoading(false);
    }
  }, [filters]);

  // Real-time subscription
  useEffect(() => {
    const unsubscribe = HierarchyAPI.subscribe((event) => {
      // Refresh data on significant changes
      if (['node_created', 'node_deleted', 'node_moved', 'bulk_operation_completed'].includes(event.type)) {
        loadHierarchyData();
      }
    });

    return unsubscribe;
  }, [loadHierarchyData]);

  // Initial data load
  useEffect(() => {
    loadHierarchyData();
  }, [loadHierarchyData]);

  // Event handlers
  const handleNodeMove = async (nodeId: string, newParentId: string | null, position?: number) => {
    try {
      await HierarchyAPI.moveNode(nodeId, newParentId, position);
      toast.success('Node moved successfully');
      await loadHierarchyData();
    } catch (error) {
      console.error('Failed to move node:', error);
      toast.error('Failed to move node');
      throw error;
    }
  };

  const handleNodeEdit = (node: HierarchyNode) => {
    setCurrentNode(node);
    setFormData({
      type: node.type,
      code: node.code,
      name: node.name,
      description: node.description || '',
      isActive: node.isActive,
      metadata: node.metadata || {},
      customFields: node.customFields || {},
      tags: node.tags || []
    });
    setShowEditModal(true);
  };

  const handleNodeDelete = (node: HierarchyNode) => {
    setCurrentNode(node);
    setShowDeleteAlert(true);
  };

  const handleNodeView = (node: HierarchyNode) => {
    setSelectedNodeId(node.id);
    // Could open detailed view modal or navigate to detail page
  };

  const handleNodeCreate = (parentNode: HierarchyNode, type: string) => {
    setCurrentNode(parentNode);
    setFormData({
      type: type as any,
      code: '',
      name: '',
      description: '',
      isActive: true,
      metadata: {},
      customFields: {},
      tags: []
    });
    setShowCreateModal(true);
  };

  const handleCreateSubmit = async () => {
    try {
      const result = await HierarchyAPI.createNode(currentNode?.id || null, {
        type: formData.type,
        code: formData.code,
        name: formData.name,
        description: formData.description,
        metadata: formData.metadata,
        customFields: formData.customFields,
        tags: formData.tags
      });
      
      toast.success('Node created successfully');
      setShowCreateModal(false);
      resetForm();
      await loadHierarchyData();
    } catch (error) {
      toast.error('Failed to create node');
    }
  };

  const handleEditSubmit = async () => {
    if (!currentNode) return;
    
    try {
      await HierarchyAPI.updateNode(currentNode.id, {
        code: formData.code,
        name: formData.name,
        description: formData.description,
        isActive: formData.isActive,
        metadata: formData.metadata,
        customFields: formData.customFields,
        tags: formData.tags
      });
      
      toast.success('Node updated successfully');
      setShowEditModal(false);
      resetForm();
      await loadHierarchyData();
    } catch (error) {
      toast.error('Failed to update node');
    }
  };

  const handleDeleteConfirm = async () => {
    if (!currentNode) return;
    
    try {
      await HierarchyAPI.deleteNode(currentNode.id, {
        cascade: true
      });
      
      toast.success('Node deleted successfully');
      setShowDeleteAlert(false);
      setCurrentNode(null);
      await loadHierarchyData();
    } catch (error) {
      toast.error('Failed to delete node');
    }
  };

  const handleBulkOperation = async (operation: BulkOperation) => {
    try {
      const result = await HierarchyAPI.bulkOperation(operation);
      
      if (result.success) {
        toast.success(`Bulk ${operation.operation} completed successfully`);
        setSelectedNodes([]);
        await loadHierarchyData();
      } else {
        toast.error(`Bulk ${operation.operation} completed with errors`);
      }
    } catch (error) {
      toast.error(`Failed to perform bulk ${operation.operation}`);
    }
  };

  const handleConflictResolve = async (conflictId: string, resolution: any) => {
    await HierarchyAPI.resolveConflict(conflictId, resolution);
    await loadHierarchyData();
  };

  const handleExport = async (format: 'csv' | 'xlsx' | 'json' | 'pdf') => {
    try {
      const result = await HierarchyAPI.exportHierarchy(format, {
        includeStats: true,
        includeGeospatial: true
      });
      
      // Create download link
      const link = document.createElement('a');
      link.href = result.downloadUrl;
      link.download = result.fileName;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      
      toast.success(`Hierarchy exported as ${format.toUpperCase()}`);
    } catch (error) {
      toast.error('Failed to export hierarchy');
    }
  };

  const handleImport = async (file: File) => {
    try {
      const result = await HierarchyAPI.importHierarchy(file, {
        mergeStrategy: 'skip_duplicates'
      });
      
      if (result.success) {
        toast.success(`Imported ${result.imported} nodes successfully`);
        await loadHierarchyData();
      } else {
        toast.error(`Import completed with ${result.errors.length} errors`);
      }
    } catch (error) {
      toast.error('Failed to import hierarchy');
    }
  };

  const resetForm = () => {
    setFormData({
      type: 'estate',
      code: '',
      name: '',
      description: '',
      isActive: true,
      metadata: {},
      customFields: {},
      tags: []
    });
    setCurrentNode(null);
  };

  const flatNodes = useMemo(() => {
    if (!hierarchyData?.tree) return [];
    
    const flatten = (nodes: HierarchyNode[]): HierarchyNode[] => {
      let result: HierarchyNode[] = [];
      for (const node of nodes) {
        result.push(node);
        if (node.children) {
          result = result.concat(flatten(node.children));
        }
      }
      return result;
    };
    
    return flatten(hierarchyData.tree);
  }, [hierarchyData?.tree]);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="flex items-center gap-3">
          <RefreshCw className="h-6 w-6 animate-spin text-blue-600" />
          <span className="text-lg text-gray-600">Loading hierarchy data...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header Stats */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Total Nodes</p>
                <p className="text-2xl font-bold text-blue-600">
                  {hierarchyData?.stats?.totalNodes || flatNodes.length}
                </p>
              </div>
              <Layers className="h-8 w-8 text-blue-500" />
            </div>
          </CardContent>
        </Card>
        
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Companies</p>
                <p className="text-2xl font-bold text-purple-600">
                  {hierarchyData?.stats?.nodesByType?.company || flatNodes.filter(n => n.type === 'company').length}
                </p>
              </div>
              <Building className="h-8 w-8 text-purple-500" />
            </div>
          </CardContent>
        </Card>
        
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Estates</p>
                <p className="text-2xl font-bold text-blue-600">
                  {hierarchyData?.stats?.nodesByType?.estate || flatNodes.filter(n => n.type === 'estate').length}
                </p>
              </div>
              <MapPin className="h-8 w-8 text-blue-500" />
            </div>
          </CardContent>
        </Card>
        
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Health Score</p>
                <p className="text-2xl font-bold text-green-600">
                  {hierarchyData?.stats?.averageHealthScore?.toFixed(1) || '0'}%
                </p>
              </div>
              <CheckCircle className="h-8 w-8 text-green-500" />
            </div>
          </CardContent>
        </Card>
        
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Conflicts</p>
                <p className="text-2xl font-bold text-red-600">
                  {hierarchyData?.stats?.conflictCount || conflicts.length}
                </p>
              </div>
              <AlertTriangle className="h-8 w-8 text-red-500" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Main Content */}
      <div className="grid grid-cols-1 xl:grid-cols-4 gap-6">
        {/* Control Panel */}
        <div className="xl:col-span-1">
          <HierarchyControlPanel
            nodes={flatNodes}
            selectedNodes={selectedNodes}
            onFiltersChange={setFilters}
            onViewModeChange={setViewMode}
            onNodeSelect={setSelectedNodes}
            onBulkOperation={handleBulkOperation}
            onExport={handleExport}
            onImport={handleImport}
            onRefresh={loadHierarchyData}
            currentFilters={filters}
            viewMode={viewMode}
            isLoading={loading}
            conflicts={conflicts}
          />
        </div>

        {/* Main Hierarchy View */}
        <div className="xl:col-span-2">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle>Organizational Hierarchy</CardTitle>
                  <CardDescription>
                    Interactive hierarchy management with drag-and-drop
                  </CardDescription>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant={realtimeConnected ? "default" : "secondary"}>
                    {realtimeConnected ? 'Live' : 'Offline'}
                  </Badge>
                  {conflicts.length > 0 && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setShowConflicts(true)}
                      className="text-red-600"
                    >
                      <AlertTriangle className="h-4 w-4 mr-2" />
                      {conflicts.length} Conflicts
                    </Button>
                  )}
                </div>
              </div>
            </CardHeader>
            
            <CardContent>
              {hierarchyData?.tree && (
                <InteractiveOrgChart
                  nodes={hierarchyData.tree}
                  onNodeMove={handleNodeMove}
                  onNodeEdit={handleNodeEdit}
                  onNodeDelete={handleNodeDelete}
                  onNodeCreate={handleNodeCreate}
                  onNodeView={handleNodeView}
                  selectedNodeId={selectedNodeId}
                  onNodeSelect={setSelectedNodeId}
                  viewMode={viewMode}
                  showStats={true}
                  showConflicts={true}
                  enableDragDrop={true}
                  readOnly={false}
                  compact={false}
                />
              )}
            </CardContent>
          </Card>
        </div>

        {/* Activity Feed */}
        <div className="xl:col-span-1">
          <ActivityFeed />
        </div>
      </div>

      {/* Create Node Modal */}
      <Dialog open={showCreateModal} onOpenChange={setShowCreateModal}>
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle>Create New {formData.type}</DialogTitle>
            <DialogDescription>
              Add a new {formData.type} to the hierarchy
            </DialogDescription>
          </DialogHeader>
          
          <div className="grid gap-4 py-4">
            <div className="grid grid-cols-4 items-center gap-4">
              <Label htmlFor="code" className="text-right">Code *</Label>
              <Input
                id="code"
                value={formData.code}
                onChange={(e) => setFormData({...formData, code: e.target.value})}
                className="col-span-3"
                placeholder="Enter unique code"
              />
            </div>
            
            <div className="grid grid-cols-4 items-center gap-4">
              <Label htmlFor="name" className="text-right">Name *</Label>
              <Input
                id="name"
                value={formData.name}
                onChange={(e) => setFormData({...formData, name: e.target.value})}
                className="col-span-3"
                placeholder="Enter name"
              />
            </div>
            
            <div className="grid grid-cols-4 items-center gap-4">
              <Label htmlFor="description" className="text-right">Description</Label>
              <Textarea
                id="description"
                value={formData.description}
                onChange={(e) => setFormData({...formData, description: e.target.value})}
                className="col-span-3"
                placeholder="Enter description"
                rows={3}
              />
            </div>
            
            <div className="grid grid-cols-4 items-center gap-4">
              <Label htmlFor="active" className="text-right">Active</Label>
              <Switch
                id="active"
                checked={formData.isActive}
                onCheckedChange={(checked) => setFormData({...formData, isActive: checked})}
              />
            </div>
          </div>
          
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowCreateModal(false)}>
              Cancel
            </Button>
            <Button 
              onClick={handleCreateSubmit}
              disabled={!formData.code || !formData.name}
            >
              <Plus className="h-4 w-4 mr-2" />
              Create {formData.type}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Node Modal */}
      <Dialog open={showEditModal} onOpenChange={setShowEditModal}>
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle>Edit {currentNode?.type}</DialogTitle>
            <DialogDescription>
              Update {currentNode?.name} details
            </DialogDescription>
          </DialogHeader>
          
          <div className="grid gap-4 py-4">
            <div className="grid grid-cols-4 items-center gap-4">
              <Label htmlFor="edit-code" className="text-right">Code *</Label>
              <Input
                id="edit-code"
                value={formData.code}
                onChange={(e) => setFormData({...formData, code: e.target.value})}
                className="col-span-3"
              />
            </div>
            
            <div className="grid grid-cols-4 items-center gap-4">
              <Label htmlFor="edit-name" className="text-right">Name *</Label>
              <Input
                id="edit-name"
                value={formData.name}
                onChange={(e) => setFormData({...formData, name: e.target.value})}
                className="col-span-3"
              />
            </div>
            
            <div className="grid grid-cols-4 items-center gap-4">
              <Label htmlFor="edit-description" className="text-right">Description</Label>
              <Textarea
                id="edit-description"
                value={formData.description}
                onChange={(e) => setFormData({...formData, description: e.target.value})}
                className="col-span-3"
                rows={3}
              />
            </div>
            
            <div className="grid grid-cols-4 items-center gap-4">
              <Label htmlFor="edit-active" className="text-right">Active</Label>
              <Switch
                id="edit-active"
                checked={formData.isActive}
                onCheckedChange={(checked) => setFormData({...formData, isActive: checked})}
              />
            </div>
          </div>
          
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowEditModal(false)}>
              Cancel
            </Button>
            <Button onClick={handleEditSubmit}>
              <Save className="h-4 w-4 mr-2" />
              Save Changes
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation */}
      <AlertDialog open={showDeleteAlert} onOpenChange={setShowDeleteAlert}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Are you sure?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete "{currentNode?.name}" and all its children.
              This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDeleteConfirm}
              className="bg-red-600 hover:bg-red-700"
            >
              <Trash2 className="h-4 w-4 mr-2" />
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Conflict Resolution */}
      {showConflicts && (
        <ConflictResolutionDialog
          conflicts={conflicts}
          onResolve={handleConflictResolve}
          onClose={() => setShowConflicts(false)}
        />
      )}
    </div>
  );
}

export default function HierarchyManagementPage() {
  return (
    <ProtectedRoute
      allowedRoles={['super_admin']}
      requiredPermissions={[PERMISSIONS.ESTATE_READ]}
    >
      <SuperAdminLayout
        title="Organizational Hierarchy"
        description="Advanced hierarchy management with real-time collaboration and drag-and-drop interface"
        breadcrumbItems={[
          { label: 'Super Admin', href: '/dashboard/super-admin' },
          { label: 'Organizational Hierarchy' }
        ]}
      >
        <HierarchyManagementContent />
      </SuperAdminLayout>
    </ProtectedRoute>
  );
}