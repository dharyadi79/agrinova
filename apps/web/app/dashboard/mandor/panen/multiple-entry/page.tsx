'use client';

import React, { useState } from 'react';
import { motion } from 'framer-motion';
import {
  Users,
  Save,
  Send,
  RotateCcw,
  AlertTriangle,
  CheckCircle,
  Info,
  CalendarDays,
  MapPin,
  UserCheck,
  Leaf,
  Target,
  Clock,
  TrendingUp,
  ArrowLeft,
  Zap
} from 'lucide-react';
import { useRouter } from 'next/navigation';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import { DashboardLayout } from '@/components/layout/dashboard-layout';
import { EmployeeSelector } from '@/components/harvest/employee-selector';
import { SingleEmployeeHarvestInput, SingleEmployeeHarvestData } from '@/components/harvest/single-employee-harvest-input';
import { SyncStatusIndicator } from '@/components/harvest/sync-status-indicator';
import { mockHarvestDataService } from '@/lib/services/mock-harvest-data';
import { harvestStorage } from '@/lib/services/harvest-storage';
import { employeePanenService } from '@/lib/services/employee-panen-service';

// Single comprehensive harvest data per employee - no multiple entries needed

export default function MultipleEntryHarvestPage() {
  const { toast } = useToast();
  const router = useRouter();
  
  const [formData, setFormData] = useState({
    blockId: '',
    harvestDate: new Date().toISOString().split('T')[0],
    shift: 'PAGI' as 'PAGI' | 'SIANG' | 'MALAM',
    notes: ''
  });
  
  const [selectedEmployeeIds, setSelectedEmployeeIds] = useState<string[]>([]);
  const [employeeHarvestData, setEmployeeHarvestData] = useState<Record<string, SingleEmployeeHarvestData>>({});
  const [isLoading, setIsLoading] = useState(false);
  const [availableEmployees, setAvailableEmployees] = useState<any[]>([]);
  const [availableBlocks, setAvailableBlocks] = useState<any[]>([]);

  // Load data from real APIs and mock blocks
  React.useEffect(() => {
    const loadData = async () => {
      try {
        // Load employees from real API
        const employees = await employeePanenService.getHarvestEmployees();
        setAvailableEmployees(employees);
        
        // Load blocks from mock service (until blocks API is ready)
        const blocks = mockHarvestDataService.getBlocks();
        setAvailableBlocks(blocks);
      } catch (error) {
        console.error('Failed to load panen data:', error);
        toast({
          title: 'Error',
          description: 'Gagal memuat data karyawan dan blok',
          variant: 'destructive',
        });
        
        // Fallback to mock data
        const employees = mockHarvestDataService.getEmployees();
        const blocks = mockHarvestDataService.getBlocks();
        setAvailableEmployees(employees);
        setAvailableBlocks(blocks);
      }
    };

    loadData();
  }, [toast]);

  // Handle employee selection changes
  const handleEmployeeSelectionChange = (employeeIds: string[]) => {
    setSelectedEmployeeIds(employeeIds);
    
    // Initialize harvest data for new employees
    const newEmployeeHarvestData = { ...employeeHarvestData };
    
    employeeIds.forEach(employeeId => {
      if (!newEmployeeHarvestData[employeeId]) {
        const employee = availableEmployees.find(emp => emp.id === employeeId);
        if (employee) {
          newEmployeeHarvestData[employeeId] = {
            id: `${employeeId}-${Date.now()}`,
            employeeId: employee.id,
            employeeName: employee.name,
            employeeCode: employee.code,
            tbsMatang: 0,
            beratMatang: 0,
            tbsMentah: 0,
            beratMentah: 0,
            tbsLewatMatang: 0,
            beratLewatMatang: 0,
            tbsKosong: 0,
            beratKosong: 0,
            brondolan: 0,
            quality: 5,
            notes: ''
          };
        }
      }
    });

    // Remove data for unselected employees
    Object.keys(newEmployeeHarvestData).forEach(employeeId => {
      if (!employeeIds.includes(employeeId)) {
        delete newEmployeeHarvestData[employeeId];
      }
    });

    setEmployeeHarvestData(newEmployeeHarvestData);
  };

  // Update individual employee harvest data
  const updateEmployeeHarvestData = (employeeId: string, data: SingleEmployeeHarvestData) => {
    setEmployeeHarvestData(prev => ({
      ...prev,
      [employeeId]: data
    }));
  };

  // Remove individual employee
  const removeEmployee = (employeeId: string) => {
    setSelectedEmployeeIds(prev => prev.filter(id => id !== employeeId));
    setEmployeeHarvestData(prev => {
      const newData = { ...prev };
      delete newData[employeeId];
      return newData;
    });
  };

  const calculateTotals = () => {
    const harvestDataArray = Object.values(employeeHarvestData);
    
    return harvestDataArray.reduce((totals, data) => {
      const empTbs = data.tbsMatang + data.tbsMentah + data.tbsLewatMatang + data.tbsKosong;
      const empWeight = data.beratMatang + data.beratMentah + data.beratLewatMatang + data.beratKosong;
      
      return {
        totalEmployees: totals.totalEmployees + 1,
        totalTbs: totals.totalTbs + empTbs,
        totalWeight: totals.totalWeight + empWeight,
        totalBrondolan: totals.totalBrondolan + data.brondolan,
        matangCount: totals.matangCount + data.tbsMatang,
        mentahCount: totals.mentahCount + data.tbsMentah,
        lewatMatangCount: totals.lewatMatangCount + data.tbsLewatMatang,
        kosongCount: totals.kosongCount + data.tbsKosong,
        avgQuality: totals.avgQuality + data.quality,
        maturityRatio: 0 // Will calculate after
      };
    }, { 
      totalEmployees: 0, 
      totalTbs: 0, 
      totalWeight: 0, 
      totalBrondolan: 0,
      matangCount: 0,
      mentahCount: 0,
      lewatMatangCount: 0,
      kosongCount: 0,
      avgQuality: 0,
      maturityRatio: 0
    });
  };

  const totals = calculateTotals();
  if (totals.totalTbs > 0) {
    totals.maturityRatio = (totals.matangCount / totals.totalTbs) * 100;
    totals.avgQuality = totals.avgQuality / totals.totalEmployees;
  }

  const handleSaveDraft = async () => {
    if (selectedEmployeeIds.length === 0) {
      toast({
        title: 'Error',
        description: 'Minimal 1 karyawan harus dipilih',
        variant: 'destructive'
      });
      return;
    }

    // Check if all selected employees have data
    const hasEmptyData = selectedEmployeeIds.some(employeeId => {
      const data = employeeHarvestData[employeeId];
      return !data || (data.tbsMatang + data.tbsMentah + data.tbsLewatMatang + data.tbsKosong) === 0;
    });

    if (hasEmptyData) {
      toast({
        title: 'Error',
        description: 'Semua karyawan harus memiliki data panen',
        variant: 'destructive'
      });
      return;
    }

    try {
      setIsLoading(true);
      
      // Transform data for storage
      const harvestData = {
        id: Date.now().toString(),
        blockId: formData.blockId,
        blockCode: availableBlocks.find(b => b.id === formData.blockId)?.code || '',
        blockName: availableBlocks.find(b => b.id === formData.blockId)?.name || '',
        harvestDate: new Date(formData.harvestDate),
        shift: formData.shift,
        notes: formData.notes,
        status: 'DRAFT' as const,
        employees: Object.values(employeeHarvestData),
        totals: totals,
        createdAt: new Date()
      };

      // Save to storage
      await harvestStorage.saveHarvest(harvestData as any);

      toast({
        title: 'Berhasil',
        description: 'Data panen berhasil disimpan sebagai draft'
      });

    } catch (error) {
      toast({
        title: 'Error',
        description: 'Gagal menyimpan data panen',
        variant: 'destructive'
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = async () => {
    if (selectedEmployeeIds.length === 0) {
      toast({
        title: 'Error', 
        description: 'Minimal 1 karyawan harus dipilih',
        variant: 'destructive'
      });
      return;
    }

    // Check if all selected employees have data
    const hasEmptyData = selectedEmployeeIds.some(employeeId => {
      const data = employeeHarvestData[employeeId];
      return !data || (data.tbsMatang + data.tbsMentah + data.tbsLewatMatang + data.tbsKosong) === 0;
    });

    if (hasEmptyData) {
      toast({
        title: 'Error',
        description: 'Semua karyawan harus memiliki data panen',
        variant: 'destructive'
      });
      return;
    }

    try {
      setIsLoading(true);
      
      // Transform and submit data
      const harvestData = {
        id: Date.now().toString(),
        blockId: formData.blockId,
        blockCode: availableBlocks.find(b => b.id === formData.blockId)?.code || '',
        blockName: availableBlocks.find(b => b.id === formData.blockId)?.name || '',
        harvestDate: new Date(formData.harvestDate),
        shift: formData.shift,
        notes: formData.notes,
        status: 'PENDING' as const,
        employees: Object.values(employeeHarvestData),
        totals: totals,
        createdAt: new Date()
      };

      await harvestStorage.saveHarvest(harvestData as any);

      toast({
        title: 'Berhasil',
        description: 'Data panen berhasil dikirim untuk persetujuan'
      });

      // Reset form
      setSelectedEmployeeIds([]);
      setEmployeeHarvestData({});
      setFormData({
        blockId: '',
        harvestDate: new Date().toISOString().split('T')[0],
        shift: 'PAGI',
        notes: ''
      });

    } catch (error) {
      toast({
        title: 'Error',
        description: 'Gagal mengirim data panen',
        variant: 'destructive'
      });
    } finally {
      setIsLoading(false);
    }
  };

  const resetForm = () => {
    setSelectedEmployeeIds([]);
    setEmployeeHarvestData({});
    setFormData({
      blockId: '',
      harvestDate: new Date().toISOString().split('T')[0],
      shift: 'PAGI',
      notes: ''
    });
  };

  return (
    <DashboardLayout
      title="Input Panen Multi-Karyawan"
      description="Input panen untuk multiple karyawan dengan sistem entry yang efisien dan modal pemilihan karyawan"
      breadcrumbItems={[
        { label: 'Dashboard', href: '/dashboard/mandor' },
        { label: 'Input Panen' }
      ]}
    >
      <div className="max-w-7xl mx-auto space-y-8 p-4 sm:p-6 lg:p-8">
        {/* Status Bar & Quick Stats */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="grid grid-cols-1 md:grid-cols-4 gap-4"
        >
          <Card className="bg-gradient-to-br from-blue-50 to-blue-100 border-blue-200">
            <CardContent className="p-4">
              <div className="flex items-center space-x-3">
                <div className="p-2 bg-blue-200 rounded-lg">
                  <Users className="h-5 w-5 text-blue-700" />
                </div>
                <div>
                  <div className="text-2xl font-bold text-blue-900">{availableEmployees.length}</div>
                  <div className="text-sm text-blue-700">Karyawan Aktif</div>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="bg-gradient-to-br from-green-50 to-green-100 border-green-200">
            <CardContent className="p-4">
              <div className="flex items-center space-x-3">
                <div className="p-2 bg-green-200 rounded-lg">
                  <MapPin className="h-5 w-5 text-green-700" />
                </div>
                <div>
                  <div className="text-2xl font-bold text-green-900">{availableBlocks.length}</div>
                  <div className="text-sm text-green-700">Blok Tersedia</div>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="bg-gradient-to-br from-purple-50 to-purple-100 border-purple-200">
            <CardContent className="p-4">
              <div className="flex items-center space-x-3">
                <div className="p-2 bg-purple-200 rounded-lg">
                  <UserCheck className="h-5 w-5 text-purple-700" />
                </div>
                <div>
                  <div className="text-2xl font-bold text-purple-900">{selectedEmployeeIds.length}</div>
                  <div className="text-sm text-purple-700">Karyawan Dipilih</div>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="bg-gradient-to-br from-orange-50 to-orange-100 border-orange-200">
            <CardContent className="p-4">
              <div className="flex items-center space-x-3">
                <div className="p-2 bg-orange-200 rounded-lg">
                  <Target className="h-5 w-5 text-orange-700" />
                </div>
                <div>
                  <div className="text-2xl font-bold text-orange-900">{totals.totalTbs}</div>
                  <div className="text-sm text-orange-700">Total TBS</div>
                </div>
              </div>
            </CardContent>
          </Card>
        </motion.div>

        {/* Sync Status */}
        <SyncStatusIndicator 
          onSync={() => {
            toast({
              title: 'Sync',
              description: 'Sinkronisasi data dimulai...'
            });
          }}
        />

        {/* Form Header with Modern Design */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.1 }}
        >
          <Card className="border-2 border-primary/20">
            <CardHeader className="bg-gradient-to-r from-primary/5 to-primary/10">
              <CardTitle className="flex items-center space-x-2 text-primary">
                <CalendarDays className="h-5 w-5" />
                <span>Informasi Panen</span>
                <Badge variant="secondary" className="ml-auto">Step 1</Badge>
              </CardTitle>
              <CardDescription>
                Tentukan detail panen sebelum memilih karyawan
              </CardDescription>
            </CardHeader>
            <CardContent className="pt-6">
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                <div>
                  <Label className="text-sm font-medium text-gray-700">Tanggal Panen</Label>
                  <Input
                    type="date"
                    value={formData.harvestDate}
                    onChange={(e) => setFormData(prev => ({ ...prev, harvestDate: e.target.value }))}
                    className="mt-1"
                  />
                </div>
                
                <div>
                  <Label className="text-sm font-medium text-gray-700">Blok</Label>
                  <Select 
                    value={formData.blockId}
                    onValueChange={(value) => setFormData(prev => ({ ...prev, blockId: value }))}
                  >
                    <SelectTrigger className="mt-1">
                      <SelectValue placeholder="Pilih blok" />
                    </SelectTrigger>
                    <SelectContent>
                      {availableBlocks.map(block => (
                        <SelectItem key={block.id} value={block.id}>
                          <div className="flex items-center space-x-2">
                            <MapPin className="h-4 w-4 text-gray-500" />
                            <span>{block.code} - {block.name}</span>
                          </div>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <Label className="text-sm font-medium text-gray-700">Shift</Label>
                  <Select 
                    value={formData.shift}
                    onValueChange={(value: 'PAGI' | 'SIANG' | 'MALAM') => 
                      setFormData(prev => ({ ...prev, shift: value }))
                    }
                  >
                    <SelectTrigger className="mt-1">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="PAGI">
                        <div className="flex items-center space-x-2">
                          <Clock className="h-4 w-4 text-amber-500" />
                          <span>Pagi (06:00-14:00)</span>
                        </div>
                      </SelectItem>
                      <SelectItem value="SIANG">
                        <div className="flex items-center space-x-2">
                          <Clock className="h-4 w-4 text-yellow-500" />
                          <span>Siang (14:00-22:00)</span>
                        </div>
                      </SelectItem>
                      <SelectItem value="MALAM">
                        <div className="flex items-center space-x-2">
                          <Clock className="h-4 w-4 text-blue-500" />
                          <span>Malam (22:00-06:00)</span>
                        </div>
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <Label className="text-sm font-medium text-gray-700">Catatan</Label>
                  <Input
                    value={formData.notes}
                    onChange={(e) => setFormData(prev => ({ ...prev, notes: e.target.value }))}
                    placeholder="Catatan panen..."
                    className="mt-1"
                  />
                </div>
              </div>
            </CardContent>
          </Card>
        </motion.div>

        {/* Employee Selection with Step Indicator */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.2 }}
        >
          <Card className="border-2 border-secondary/20">
            <CardHeader className="bg-gradient-to-r from-secondary/5 to-secondary/10">
              <CardTitle className="flex items-center space-x-2 text-secondary-foreground">
                <Users className="h-5 w-5" />
                <span>Pilih Karyawan</span>
                <Badge variant="secondary" className="ml-auto">Step 2</Badge>
              </CardTitle>
              <CardDescription>
                Gunakan modal untuk memilih karyawan yang akan input data panen (Maks. 20 karyawan)
              </CardDescription>
            </CardHeader>
            <CardContent className="pt-6">
              <EmployeeSelector
                availableEmployees={availableEmployees}
                selectedEmployeeIds={selectedEmployeeIds}
                onSelectionChange={handleEmployeeSelectionChange}
                disabled={isLoading}
                maxSelection={20}
              />
            </CardContent>
          </Card>
        </motion.div>

        {/* Real-time Summary Stats */}
        {selectedEmployeeIds.length > 0 && totals.totalTbs > 0 && (
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.5, delay: 0.3 }}
          >
            <Card className="border-2 border-green-200 bg-gradient-to-br from-green-50/50 to-emerald-50/50">
              <CardHeader className="bg-gradient-to-r from-green-100/50 to-emerald-100/50">
                <CardTitle className="flex items-center space-x-2 text-green-800">
                  <TrendingUp className="h-5 w-5" />
                  <span>Ringkasan Panen Real-time</span>
                  <Badge variant="outline" className="ml-auto bg-green-100 text-green-800 border-green-300">
                    Live Update
                  </Badge>
                </CardTitle>
                <CardDescription className="text-green-700">
                  Data terupdate otomatis saat input karyawan diisi
                </CardDescription>
              </CardHeader>
              <CardContent className="pt-6">
                {/* Primary Metrics */}
                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4 mb-6">
                  <motion.div 
                    className="text-center p-4 bg-white rounded-lg border border-blue-200 shadow-sm"
                    whileHover={{ scale: 1.05 }}
                    transition={{ type: "spring", stiffness: 300 }}
                  >
                    <div className="text-3xl font-bold text-blue-900 mb-1">{totals.totalEmployees}</div>
                    <div className="text-sm text-blue-700 font-medium">Karyawan</div>
                  </motion.div>
                  
                  <motion.div 
                    className="text-center p-4 bg-white rounded-lg border border-green-200 shadow-sm"
                    whileHover={{ scale: 1.05 }}
                    transition={{ type: "spring", stiffness: 300 }}
                  >
                    <div className="text-3xl font-bold text-green-900 mb-1">{totals.totalTbs}</div>
                    <div className="text-sm text-green-700 font-medium">Total TBS</div>
                  </motion.div>
                  
                  <motion.div 
                    className="text-center p-4 bg-white rounded-lg border border-yellow-200 shadow-sm"
                    whileHover={{ scale: 1.05 }}
                    transition={{ type: "spring", stiffness: 300 }}
                  >
                    <div className="text-3xl font-bold text-yellow-900 mb-1">{totals.totalWeight.toFixed(1)}</div>
                    <div className="text-sm text-yellow-700 font-medium">Berat (kg)</div>
                  </motion.div>
                  
                  <motion.div 
                    className="text-center p-4 bg-white rounded-lg border border-indigo-200 shadow-sm"
                    whileHover={{ scale: 1.05 }}
                    transition={{ type: "spring", stiffness: 300 }}
                  >
                    <div className="text-3xl font-bold text-indigo-900 mb-1">{totals.maturityRatio.toFixed(1)}%</div>
                    <div className="text-sm text-indigo-700 font-medium">Rasio Matang</div>
                  </motion.div>
                  
                  <motion.div 
                    className="text-center p-4 bg-white rounded-lg border border-gray-200 shadow-sm"
                    whileHover={{ scale: 1.05 }}
                    transition={{ type: "spring", stiffness: 300 }}
                  >
                    <div className="text-3xl font-bold text-gray-900 mb-1">{totals.totalBrondolan.toFixed(1)}</div>
                    <div className="text-sm text-gray-700 font-medium">Brondolan</div>
                  </motion.div>
                  
                  <motion.div 
                    className="text-center p-4 bg-white rounded-lg border border-orange-200 shadow-sm"
                    whileHover={{ scale: 1.05 }}
                    transition={{ type: "spring", stiffness: 300 }}
                  >
                    <div className="text-3xl font-bold text-orange-900 mb-1">
                      {totals.totalTbs > 0 ? (totals.totalWeight / totals.totalTbs).toFixed(2) : '0.00'}
                    </div>
                    <div className="text-sm text-orange-700 font-medium">BJR Rata-rata</div>
                  </motion.div>
                </div>
                
                {/* TBS Breakdown */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  <div className="text-center p-3 bg-gradient-to-br from-green-100 to-green-50 rounded-lg border border-green-200">
                    <div className="text-lg font-bold text-green-900">{totals.matangCount}</div>
                    <div className="text-xs text-green-700">TBS Matang</div>
                  </div>
                  <div className="text-center p-3 bg-gradient-to-br from-red-100 to-red-50 rounded-lg border border-red-200">
                    <div className="text-lg font-bold text-red-900">{totals.mentahCount}</div>
                    <div className="text-xs text-red-700">TBS Mentah</div>
                  </div>
                  <div className="text-center p-3 bg-gradient-to-br from-orange-100 to-orange-50 rounded-lg border border-orange-200">
                    <div className="text-lg font-bold text-orange-900">{totals.lewatMatangCount}</div>
                    <div className="text-xs text-orange-700">Lewat Matang</div>
                  </div>
                  <div className="text-center p-3 bg-gradient-to-br from-gray-100 to-gray-50 rounded-lg border border-gray-200">
                    <div className="text-lg font-bold text-gray-900">{totals.kosongCount}</div>
                    <div className="text-xs text-gray-700">TBS Kosong</div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </motion.div>
        )}

        {/* Employee Harvest Inputs */}
        {selectedEmployeeIds.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.4 }}
          >
            <Card className="border-2 border-blue-200">
              <CardHeader className="bg-gradient-to-r from-blue-50 to-indigo-50">
                <CardTitle className="flex items-center justify-between">
                  <div className="flex items-center space-x-2 text-blue-800">
                    <Leaf className="h-5 w-5" />
                    <span>Input Data Panen</span>
                    <Badge variant="outline" className="bg-blue-100 text-blue-800 border-blue-300">
                      {selectedEmployeeIds.length} Karyawan
                    </Badge>
                  </div>
                  <Badge variant="secondary">Step 3</Badge>
                </CardTitle>
                <CardDescription className="text-blue-700">
                  Input data panen untuk setiap karyawan. Form akan auto-expand jika 3 karyawan atau kurang.
                </CardDescription>
              </CardHeader>
              <CardContent className="pt-6 space-y-4">
                {selectedEmployeeIds.map((employeeId, index) => {
                  const employee = availableEmployees.find(emp => emp.id === employeeId);
                  const harvestData = employeeHarvestData[employeeId];
                  
                  if (!employee || !harvestData) return null;
                  
                  return (
                    <motion.div
                      key={employeeId}
                      initial={{ opacity: 0, x: -20 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ duration: 0.3, delay: index * 0.1 }}
                    >
                      <SingleEmployeeHarvestInput
                        employee={employee}
                        data={harvestData}
                        blockId={formData.blockId}
                        harvestDate={formData.harvestDate}
                        onUpdate={(data) => updateEmployeeHarvestData(employeeId, data)}
                        onRemove={() => removeEmployee(employeeId)}
                        disabled={isLoading}
                        showAdvanced={true}
                        autoExpanded={selectedEmployeeIds.length <= 3} // Auto-expand if 3 or fewer employees
                      />
                    </motion.div>
                  );
                })}
              </CardContent>
            </Card>
          </motion.div>
        )}


        {/* Action Buttons */}
        {selectedEmployeeIds.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.5 }}
          >
            <Card className="border-2 border-yellow-200 bg-gradient-to-r from-yellow-50/50 to-amber-50/50">
              <CardHeader className="pb-4">
                <CardTitle className="flex items-center space-x-2 text-yellow-800">
                  <Zap className="h-5 w-5" />
                  <span>Submit Panen</span>
                  <Badge variant="outline" className="ml-auto bg-yellow-100 text-yellow-800 border-yellow-300">
                    Final Step
                  </Badge>
                </CardTitle>
                <CardDescription className="text-yellow-700">
                  Pilih untuk menyimpan draft atau langsung kirim untuk persetujuan asisten
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="flex flex-col md:flex-row gap-4 justify-between items-center">
                  <div className="flex gap-3">
                    <Button
                      variant="outline"
                      onClick={resetForm}
                      disabled={isLoading}
                      className="flex items-center space-x-2"
                    >
                      <RotateCcw className="h-4 w-4" />
                      <span>Reset Form</span>
                    </Button>
                  </div>
                  
                  <div className="flex gap-3">
                    <Button
                      variant="outline"
                      onClick={handleSaveDraft}
                      disabled={isLoading}
                      className="flex items-center space-x-2 bg-gray-50 hover:bg-gray-100"
                    >
                      <Save className="h-4 w-4" />
                      <span>Simpan Draft</span>
                    </Button>
                    
                    <Button
                      onClick={handleSubmit}
                      disabled={isLoading || !formData.blockId}
                      className="flex items-center space-x-2 bg-gradient-to-r from-green-600 to-green-700 hover:from-green-700 hover:to-green-800 shadow-lg"
                      size="lg"
                    >
                      <Send className="h-4 w-4" />
                      <span>{isLoading ? 'Mengirim...' : 'Kirim untuk Persetujuan'}</span>
                    </Button>
                  </div>
                </div>
                
                {/* Progress indicator */}
                {formData.blockId && selectedEmployeeIds.length > 0 && (
                  <div className="mt-4 p-3 bg-green-50 border border-green-200 rounded-lg">
                    <div className="flex items-center space-x-2 text-green-800">
                      <CheckCircle className="h-4 w-4" />
                      <span className="text-sm font-medium">
                        Siap untuk dikirim: {selectedEmployeeIds.length} karyawan pada blok {availableBlocks.find(b => b.id === formData.blockId)?.code}
                      </span>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          </motion.div>
        )}

        {/* Enhanced Info Card */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.6 }}
        >
          <Card className="bg-gradient-to-r from-blue-50 to-indigo-50 border-2 border-blue-200">
            <CardContent className="pt-6">
              <div className="flex items-start space-x-4">
                <div className="p-2 bg-blue-200 rounded-lg flex-shrink-0">
                  <Info className="h-5 w-5 text-blue-700" />
                </div>
                <div>
                  <h4 className="font-semibold text-blue-900 mb-3 text-lg">
                    Panduan Input Multi-Karyawan
                  </h4>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-3">
                      <div className="flex items-start space-x-2">
                        <div className="w-6 h-6 bg-blue-600 text-white rounded-full flex items-center justify-center text-xs font-bold">1</div>
                        <div>
                          <p className="font-medium text-blue-900">Setup Informasi</p>
                          <p className="text-sm text-blue-700">Pilih tanggal, blok, dan shift sebelum memilih karyawan</p>
                        </div>
                      </div>
                      
                      <div className="flex items-start space-x-2">
                        <div className="w-6 h-6 bg-blue-600 text-white rounded-full flex items-center justify-center text-xs font-bold">2</div>
                        <div>
                          <p className="font-medium text-blue-900">Modal Pemilihan</p>
                          <p className="text-sm text-blue-700">Gunakan modal untuk memilih hingga 20 karyawan dengan fitur pencarian dan filter</p>
                        </div>
                      </div>
                      
                      <div className="flex items-start space-x-2">
                        <div className="w-6 h-6 bg-blue-600 text-white rounded-full flex items-center justify-center text-xs font-bold">3</div>
                        <div>
                          <p className="font-medium text-blue-900">Entry Komprehensif</p>
                          <p className="text-sm text-blue-700">Setiap karyawan mendapat satu form lengkap untuk semua jenis TBS</p>
                        </div>
                      </div>
                    </div>
                    
                    <div className="space-y-3">
                      <div className="p-3 bg-white rounded-lg border border-blue-200">
                        <h5 className="font-medium text-blue-900 mb-2">Fitur Unggulan</h5>
                        <ul className="text-xs text-blue-800 space-y-1">
                          <li>✓ Auto-Calculate BJR berdasarkan data PKS</li>
                          <li>✓ Ringkasan real-time saat input</li>
                          <li>✓ Auto-expand untuk ≤3 karyawan</li>
                          <li>✓ Modal selection dengan multi-filter</li>
                          <li>✓ Offline-first dengan sync otomatis</li>
                        </ul>
                      </div>
                      
                      <div className="p-3 bg-green-50 rounded-lg border border-green-200">
                        <h5 className="font-medium text-green-900 mb-1">Tips Efisiensi</h5>
                        <p className="text-xs text-green-800">
                          Untuk performa optimal, input maksimal 20 karyawan per sesi dan gunakan draft untuk data yang belum lengkap.
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </motion.div>
      </div>
    </DashboardLayout>
  );
}