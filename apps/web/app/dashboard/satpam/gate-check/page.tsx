'use client';

import * as React from 'react';
import { motion } from 'framer-motion';
import { 
  Truck, 
  QrCode, 
  Camera, 
  Search, 
  Plus, 
  ArrowRight,
  CheckCircle,
  Clock,
  AlertTriangle,
  X,
  Calendar,
  User,
  Package,
  Navigation,
  MapPin,
  Weight,
  FileText,
  Scan,
  Save,
  RotateCcw
} from 'lucide-react';

import { ProtectedRoute } from '@/components/auth/protected-route';
import { DashboardLayout } from '@/components/layout/dashboard-layout';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Separator } from '@/components/ui/separator';
import { PERMISSIONS } from '@/types/auth';
import { formatDate, formatWeight } from '@/lib/utils';
import { VehicleTracker } from '@/components/dashboard/vehicle-tracker';
import { useGateCheckApi } from '@/hooks/useGateCheckApi';
import { GateCheckVehicle, GateCheckHistory } from '@/types/gatecheck';

// Mock data for gate check feature
const mockVehicles: GateCheckVehicle[] = [];

const recentEntries: GateCheckHistory[] = [];

const recentExits: GateCheckHistory[] = [];

function GateCheckContent() {
  const [activeTab, setActiveTab] = React.useState('new-entry');
  const [posNumber, setPosNumber] = React.useState(''); // Pos No
  const [passed, setPassed] = React.useState(false); // Lewat
  const [driverName, setDriverName] = React.useState(''); // Nama Driver
  const [vehiclePlate, setVehiclePlate] = React.useState(''); // Plat Kendaraan
  const [vehicleType, setVehicleType] = React.useState(''); // Jenis Kendaraan
  const [vehicleCharacteristics, setVehicleCharacteristics] = React.useState(''); // Ciri Khas
  const [destinationLocation, setDestinationLocation] = React.useState(''); // Lokasi Tujuan
  const [loadType, setLoadType] = React.useState(''); // Jenis Muatan
  const [loadVolume, setLoadVolume] = React.useState(''); // Volume Muatan
  const [loadOwner, setLoadOwner] = React.useState(''); // Pemilik Muatan
  const [notes, setNotes] = React.useState(''); // Keterangan
  const [searchTerm, setSearchTerm] = React.useState('');
  const [selectedVehicle, setSelectedVehicle] = React.useState<GateCheckVehicle | null>(null);
  
  const { 
    vehicles, 
    stats, 
    recentEntries, 
    recentExits, 
    loading, 
    error, 
    recordEntry, 
    updateStatus,
    search: searchVehicles
  } = useGateCheckApi();

  // Helper function to format time
  const formatTime = (date: Date) => {
    return new Intl.DateTimeFormat('id-ID', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false
    }).format(date);
  };

  const handleVehicleAction = (vehicleId: string, action: string) => {
    console.log('Vehicle action:', { vehicleId, action });
    // Implementation would handle the specific action
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await recordEntry({
        posNumber,
        date: new Date(), // Always use today's date
        time: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }), // Always use current time
        passed,
        driverName,
        vehiclePlate,
        vehicleType,
        vehicleCharacteristics,
        destinationLocation,
        loadType,
        loadVolume: loadVolume ? parseFloat(loadVolume) : 0,
        loadOwner,
        notes,
        entryTime: new Date(),
      });
      // Reset form
      setPosNumber('');
      setPassed(false);
      setDriverName('');
      setVehiclePlate('');
      setVehicleType('');
      setVehicleCharacteristics('');
      setDestinationLocation('');
      setLoadType('');
      setLoadVolume('');
      setLoadOwner('');
      setNotes('');
    } catch (err) {
      console.error('Failed to record entry:', err);
    }
  };

  const handleVehicleSelect = (vehicle: GateCheckVehicle) => {
    setSelectedVehicle(vehicle);
    // We would need to map the vehicle properties to the form fields
    // This is a placeholder implementation
  };

  const filteredVehicles = vehicles.filter(vehicle => 
    vehicle.vehiclePlate.toLowerCase().includes(searchTerm.toLowerCase()) ||
    vehicle.driverName.toLowerCase().includes(searchTerm.toLowerCase()) ||
    vehicle.posNumber.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Gate Check</h1>
          <p className="text-gray-600">Catat dan kelola kendaraan masuk/keluar estate</p>
        </div>
        <div className="flex items-center space-x-2">
          <Button variant="outline" size="sm">
            <RotateCcw className="h-4 w-4 mr-2" />
            Refresh
          </Button>
          <Button>
            <Plus className="h-4 w-4 mr-2" />
            Entry Baru
          </Button>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-gray-600">Di Area</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.vehiclesInside}</div>
            <p className="text-xs text-gray-500">kendaraan saat ini</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-gray-600">Masuk Hari Ini</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.todayEntries}</div>
            <p className="text-xs text-gray-500">kendaraan tercatat</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-gray-600">Keluar Hari Ini</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.todayExits}</div>
            <p className="text-xs text-gray-500">kendaraan selesai</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-gray-600">Pending</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.pendingExit}</div>
            <p className="text-xs text-gray-500">siap untuk keluar</p>
          </CardContent>
        </Card>
      </div>

      {/* Main Content */}
      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="new-entry">Entry Baru</TabsTrigger>
          <TabsTrigger value="active-vehicles">Kendaraan Aktif</TabsTrigger>
          <TabsTrigger value="history">Riwayat</TabsTrigger>
        </TabsList>

        {/* Entry Form Tab */}
        <TabsContent value="new-entry" className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center space-x-2">
                    <Truck className="h-5 w-5" />
                    <span>Form Gate Check</span>
                  </CardTitle>
                  <CardDescription>
                    Masukkan data kendaraan untuk entry atau exit
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <form onSubmit={handleSubmit} className="space-y-6">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label htmlFor="posNumber">Pos No</Label>
                        <Input
                          id="posNumber"
                          value={posNumber}
                          onChange={(e) => setPosNumber(e.target.value)}
                          placeholder="Pos Number"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="date">Tanggal</Label>
                        <Input
                          id="date"
                          type="text"
                          value={new Date().toLocaleDateString('id-ID')}
                          readOnly
                          className="bg-gray-100 cursor-not-allowed"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label htmlFor="time">Jam</Label>
                        <Input
                          id="time"
                          type="text"
                          value={new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}
                          readOnly
                          className="bg-gray-100 cursor-not-allowed"
                        />
                      </div>
                      <div className="space-y-2 flex items-end">
                        <div className="flex items-center space-x-2">
                          <input
                            id="passed"
                            type="checkbox"
                            checked={passed}
                            onChange={(e) => setPassed(e.target.checked)}
                            className="h-4 w-4 text-blue-600 rounded"
                          />
                          <Label htmlFor="passed">Lewat</Label>
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label htmlFor="driverName">Nama Driver</Label>
                        <Input
                          id="driverName"
                          value={driverName}
                          onChange={(e) => setDriverName(e.target.value)}
                          placeholder="Nama lengkap driver"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="vehiclePlate">Plat Kendaraan</Label>
                        <Input
                          id="vehiclePlate"
                          value={vehiclePlate}
                          onChange={(e) => setVehiclePlate(e.target.value.toUpperCase())}
                          placeholder="B 1234 CD"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label htmlFor="vehicleType">Jenis Kendaraan</Label>
                        <Input
                          id="vehicleType"
                          value={vehicleType}
                          onChange={(e) => setVehicleType(e.target.value)}
                          placeholder="Truck, Pickup, DLL"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="vehicleCharacteristics">Ciri Khas</Label>
                        <Input
                          id="vehicleCharacteristics"
                          value={vehicleCharacteristics}
                          onChange={(e) => setVehicleCharacteristics(e.target.value)}
                          placeholder="Warna, modifikasi, DLL"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label htmlFor="destinationLocation">Lokasi Tujuan</Label>
                        <Input
                          id="destinationLocation"
                          value={destinationLocation}
                          onChange={(e) => setDestinationLocation(e.target.value)}
                          placeholder="Blok panen, pabrik, DLL"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="loadType">Jenis Muatan</Label>
                        <Input
                          id="loadType"
                          value={loadType}
                          onChange={(e) => setLoadType(e.target.value)}
                          placeholder="FFB, CPO, Kernel, DLL"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label htmlFor="loadVolume">Volume Muatan</Label>
                        <Input
                          id="loadVolume"
                          type="number"
                          value={loadVolume}
                          onChange={(e) => setLoadVolume(e.target.value)}
                          placeholder="Volume dalam ton"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="loadOwner">Pemilik Muatan</Label>
                        <Input
                          id="loadOwner"
                          value={loadOwner}
                          onChange={(e) => setLoadOwner(e.target.value)}
                          placeholder="Nama perusahaan atau individu"
                        />
                      </div>
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="notes">Keterangan</Label>
                      <Textarea
                        id="notes"
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        placeholder="Catatan tambahan..."
                        rows={3}
                      />
                    </div>

                    <div className="flex justify-end space-x-3">
                      <Button variant="outline">Reset</Button>
                      <Button type="submit">
                        <Save className="h-4 w-4 mr-2" />
                        Simpan Entry
                      </Button>
                    </div>
                  </form>
                </CardContent>
              </Card>
            </div>

            <div className="space-y-6">
              {/* Quick Actions */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center space-x-2 text-sm">
                    <Navigation className="h-4 w-4" />
                    <span>Aksi Cepat</span>
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <Button className="w-full justify-start" variant="outline">
                    <Truck className="h-4 w-4 mr-2" />
                    Entry Kendaraan Masuk
                  </Button>
                  <Button className="w-full justify-start" variant="outline">
                    <ArrowRight className="h-4 w-4 mr-2" />
                    Proses Kendaraan Keluar
                  </Button>
                  <Button className="w-full justify-start" variant="outline">
                    <QrCode className="h-4 w-4 mr-2" />
                    Scan QR Code
                  </Button>
                  <Button className="w-full justify-start" variant="outline">
                    <Camera className="h-4 w-4 mr-2" />
                    Foto Kendaraan
                  </Button>
                </CardContent>
              </Card>

              {/* Recent Entries */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center space-x-2 text-sm">
                    <Clock className="h-4 w-4" />
                    <span>Entry Terbaru</span>
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  {recentEntries.map((entry) => (
                    <div key={entry.id} className="flex items-center justify-between p-2 hover:bg-gray-50 rounded">
                      <div>
                        <div className="font-medium text-sm">{entry.vehiclePlate}</div>
                        <div className="text-xs text-gray-500">{entry.driverName}</div>
                      </div>
                      <div className="text-right">
                        <div className="text-xs font-medium">{entry.time}</div>
                        <Badge variant="secondary" className="text-xs">
                          {entry.status}
                        </Badge>
                      </div>
                    </div>
                  ))}
                </CardContent>
              </Card>
            </div>
          </div>
        </TabsContent>

        {/* Active Vehicles Tab */}
        <TabsContent value="active-vehicles" className="space-y-6">
          <div className="space-y-6">
            <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
              <div>
                <h2 className="text-lg font-semibold">Kendaraan Aktif</h2>
                <p className="text-sm text-gray-600">Daftar kendaraan yang saat ini berada di area estate</p>
              </div>
              <div className="flex items-center space-x-2">
                <div className="relative">
                  <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-gray-500" />
                  <Input
                    placeholder="Cari kendaraan..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="pl-8 w-64"
                  />
                </div>
              </div>
            </div>

            <VehicleTracker
              title=""
              description=""
              vehicles={filteredVehicles}
              onVehicleAction={handleVehicleAction}
            />

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm flex items-center">
                    <MapPin className="h-4 w-4 mr-1 text-blue-500" />
                    Masuk
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold text-blue-600">
                    {mockVehicles.filter(v => v.status === 'ENTERING').length}
                  </div>
                  <p className="text-xs text-gray-500">kendaraan</p>
                </CardContent>
              </Card>
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm flex items-center">
                    <Package className="h-4 w-4 mr-1 text-yellow-500" />
                    Memuat
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold text-yellow-600">
                    {mockVehicles.filter(v => v.status === 'LOADING').length}
                  </div>
                  <p className="text-xs text-gray-500">kendaraan</p>
                </CardContent>
              </Card>
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm flex items-center">
                    <CheckCircle className="h-4 w-4 mr-1 text-green-500" />
                    Siap Keluar
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold text-green-600">
                    {mockVehicles.filter(v => v.status === 'READY_EXIT').length}
                  </div>
                  <p className="text-xs text-gray-500">kendaraan</p>
                </CardContent>
              </Card>
            </div>
          </div>
        </TabsContent>

        {/* History Tab */}
        <TabsContent value="history" className="space-y-6">
          <div className="space-y-6">
            <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
              <div>
                <h2 className="text-lg font-semibold">Riwayat Gate Check</h2>
                <p className="text-sm text-gray-600">Log aktivitas masuk dan keluar kendaraan</p>
              </div>
              <div className="flex items-center space-x-2">
                <div className="relative">
                  <Calendar className="absolute left-2.5 top-2.5 h-4 w-4 text-gray-500" />
                  <Input
                    type="date"
                    className="pl-8 w-40"
                  />
                </div>
                <div className="relative">
                  <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-gray-500" />
                  <Input
                    placeholder="Cari kendaraan..."
                    className="pl-8 w-64"
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center space-x-2">
                    <Navigation className="h-5 w-5 text-blue-500" />
                    <span>Entry Terbaru</span>
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    {recentEntries.map((entry) => (
                      <div key={entry.id} className="p-4 border rounded-lg hover:bg-gray-50">
                        <div className="flex items-center justify-between">
                          <div>
                            <div className="font-semibold">{entry.vehiclePlate}</div>
                            <div className="text-sm text-gray-600 flex items-center">
                              <User className="h-3 w-3 mr-1" />
                              {entry.driverName}
                            </div>
                          </div>
                          <Badge variant="secondary">{entry.status}</Badge>
                        </div>
                        <div className="mt-2 grid grid-cols-2 gap-2 text-sm">
                          <div>
                            <span className="text-gray-500">Pos:</span> {entry.posNumber}
                          </div>
                          <div>
                            <span className="text-gray-500">Tanggal:</span> {formatDate(entry.date)}
                          </div>
                          <div>
                            <span className="text-gray-500">Jam:</span> {entry.time}
                          </div>
                          <div>
                            <span className="text-gray-500">Jenis:</span> {entry.vehicleType}
                          </div>
                          <div>
                            <span className="text-gray-500">Muatan:</span> {entry.loadType}
                          </div>
                          <div>
                            <span className="text-gray-500">Volume:</span> {entry.loadVolume} ton
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center space-x-2">
                    <ArrowRight className="h-5 w-5 text-green-500" />
                    <span>Exit Terbaru</span>
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    {recentExits.map((exit) => (
                      <div key={exit.id} className="p-4 border rounded-lg hover:bg-gray-50">
                        <div className="flex items-center justify-between">
                          <div>
                            <div className="font-semibold">{exit.vehiclePlate}</div>
                            <div className="text-sm text-gray-600 flex items-center">
                              <User className="h-3 w-3 mr-1" />
                              {exit.driverName}
                            </div>
                          </div>
                          <Badge 
                            variant={exit.status === 'DISCREPANCY' ? 'destructive' : 'default'}
                          >
                            {exit.status}
                          </Badge>
                        </div>
                        <div className="mt-2 grid grid-cols-2 gap-2 text-sm">
                          <div>
                            <span className="text-gray-500">Pos:</span> {exit.posNumber}
                          </div>
                          <div>
                            <span className="text-gray-500">Tanggal:</span> {formatDate(exit.date)}
                          </div>
                          <div>
                            <span className="text-gray-500">Jam:</span> {exit.time}
                          </div>
                          <div>
                            <span className="text-gray-500">Jenis:</span> {exit.vehicleType}
                          </div>
                          <div>
                            <span className="text-gray-500">Muatan:</span> {exit.loadType}
                          </div>
                          <div>
                            <span className="text-gray-500">Volume:</span> {exit.loadVolume} ton
                          </div>
                          {exit.discrepancy && (
                            <div className="col-span-2">
                              <span className="text-gray-500">Discrepancy:</span> 
                              <span className={exit.discrepancy < 0 ? 'text-red-600' : 'text-green-600'}>
                                {' '}{Math.abs(exit.discrepancy)} ton
                                {exit.discrepancy > 0 ? ' over' : ' under'}
                              </span>
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}

export default function GateCheckPage() {
  return (
    <ProtectedRoute
      allowedRoles={['satpam']}
      requiredPermissions={[PERMISSIONS.GATE_CHECK_READ, PERMISSIONS.GATE_CHECK_CREATE]}
    >
      <DashboardLayout
        title="Gate Check"
        description="Catat dan kelola kendaraan masuk/keluar estate"
        breadcrumbItems={[
          { label: 'Satpam', href: '/dashboard/satpam' },
          { label: 'Gate Check', href: '/dashboard/satpam/gate-check' }
        ]}
      >
        <GateCheckContent />
      </DashboardLayout>
    </ProtectedRoute>
  );
}