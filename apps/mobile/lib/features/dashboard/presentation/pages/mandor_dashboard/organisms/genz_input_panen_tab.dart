import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:geolocator/geolocator.dart';

import '../mandor_theme.dart';
import '../../../../../../core/di/dependency_injection.dart';
import '../../../../../harvest/domain/entities/harvest_entity.dart';
import '../../../../../harvest/presentation/blocs/harvest_bloc.dart';

/// Gen Z Input Panen Tab
/// 
/// A modern, simplified harvest input form with:
/// - Employee selector
/// - Block selector
/// - Quantity input (janjang)
/// - Photo capture
/// - GPS location
/// - Submit with offline support
class GenZInputPanenTab extends StatefulWidget {
  final String mandorId;
  final String mandorName;
  final String divisionId;
  final VoidCallback? onSubmitSuccess;

  const GenZInputPanenTab({
    Key? key,
    required this.mandorId,
    required this.mandorName,
    required this.divisionId,
    this.onSubmitSuccess,
  }) : super(key: key);

  @override
  State<GenZInputPanenTab> createState() => _GenZInputPanenTabState();
}

class _GenZInputPanenTabState extends State<GenZInputPanenTab> {
  final _formKey = GlobalKey<FormState>();
  final _quantityController = TextEditingController();
  final _notesController = TextEditingController();
  
  Employee? _selectedEmployee;
  Block? _selectedBlock;
  Position? _currentLocation;
  String? _capturedImagePath;
  bool _isGettingLocation = false;
  bool _isSubmitting = false;
  
  List<Employee> _employees = [];
  List<Block> _blocks = [];

  @override
  void initState() {
    super.initState();
    _loadData();
    _getCurrentLocation();
  }

  @override
  void dispose() {
    _quantityController.dispose();
    _notesController.dispose();
    super.dispose();
  }

  Future<void> _loadData() async {
    // Load employees and blocks via HarvestBloc
    context.read<HarvestBloc>().add(HarvestEmployeesLoadRequested(
      divisionId: widget.divisionId,
    ));
    context.read<HarvestBloc>().add(HarvestBlocksLoadRequested(
      divisionId: widget.divisionId,
    ));
  }

  Future<void> _getCurrentLocation() async {
    setState(() => _isGettingLocation = true);
    try {
      final position = await Geolocator.getCurrentPosition(
        desiredAccuracy: LocationAccuracy.high,
        timeLimit: const Duration(seconds: 10),
      );
      setState(() => _currentLocation = position);
    } catch (e) {
      debugPrint('Location error: $e');
    } finally {
      setState(() => _isGettingLocation = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return BlocListener<HarvestBloc, HarvestState>(
      listener: (context, state) {
        if (state is HarvestEmployeesLoaded) {
          setState(() => _employees = state.employees);
        }
        if (state is HarvestBlocksLoaded) {
          setState(() => _blocks = state.blocks);
        }
        if (state is HarvestOperationSuccess) {
          _showSuccessDialog(state.message);
          _resetForm();
          widget.onSubmitSuccess?.call();
        }
        if (state is HarvestError) {
          _showErrorSnackBar(state.message);
        }
      },
      child: Container(
        decoration: BoxDecoration(gradient: MandorTheme.darkGradient),
        child: SingleChildScrollView(
          padding: const EdgeInsets.all(16),
          child: Form(
            key: _formKey,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                // Header
                _buildHeader(),
                const SizedBox(height: 24),
                
                // Employee Selector
                _buildEmployeeSelector(),
                const SizedBox(height: 16),
                
                // Block Selector
                _buildBlockSelector(),
                const SizedBox(height: 16),
                
                // Quantity Input
                _buildQuantityInput(),
                const SizedBox(height: 16),
                
                // Location Display
                _buildLocationDisplay(),
                const SizedBox(height: 16),
                
                // Photo Section
                _buildPhotoSection(),
                const SizedBox(height: 16),
                
                // Notes (Optional)
                _buildNotesInput(),
                const SizedBox(height: 24),
                
                // Submit Button
                _buildSubmitButton(),
                
                const SizedBox(height: 100), // Space for bottom nav
              ],
            ),
          ),
        ),
      ),
    );
  }

  Widget _buildHeader() {
    return Container(
      padding: const EdgeInsets.all(20),
      decoration: MandorTheme.glassCardBox,
      child: Row(
        children: [
          Container(
            padding: const EdgeInsets.all(12),
            decoration: BoxDecoration(
              gradient: MandorTheme.primaryGradient,
              borderRadius: BorderRadius.circular(12),
            ),
            child: const Icon(Icons.agriculture_rounded, color: Colors.white, size: 24),
          ),
          const SizedBox(width: 16),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text('Input Panen Baru', style: MandorTheme.headingSmall),
                const SizedBox(height: 4),
                Text(
                  'Isi data panen untuk hari ini',
                  style: MandorTheme.bodySmall,
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildEmployeeSelector() {
    return _buildSelectorCard(
      icon: Icons.person_rounded,
      label: 'Karyawan',
      value: _selectedEmployee?.name ?? 'Pilih Karyawan',
      isEmpty: _selectedEmployee == null,
      onTap: () => _showEmployeeBottomSheet(),
    );
  }

  Widget _buildBlockSelector() {
    return _buildSelectorCard(
      icon: Icons.location_on_rounded,
      label: 'Blok Panen',
      value: _selectedBlock?.name ?? 'Pilih Blok',
      isEmpty: _selectedBlock == null,
      onTap: () => _showBlockBottomSheet(),
    );
  }

  Widget _buildSelectorCard({
    required IconData icon,
    required String label,
    required String value,
    required bool isEmpty,
    required VoidCallback onTap,
  }) {
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(16),
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
        decoration: MandorTheme.glassCardBox,
        child: Row(
          children: [
            Container(
              padding: const EdgeInsets.all(10),
              decoration: BoxDecoration(
                color: isEmpty 
                    ? MandorTheme.gray600.withOpacity(0.3) 
                    : MandorTheme.forestGreen.withOpacity(0.2),
                borderRadius: BorderRadius.circular(10),
              ),
              child: Icon(
                icon, 
                color: isEmpty ? MandorTheme.gray400 : MandorTheme.forestGreen,
                size: 20,
              ),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(label, style: MandorTheme.labelSmall),
                  const SizedBox(height: 2),
                  Text(
                    value,
                    style: isEmpty 
                        ? MandorTheme.bodyMedium.copyWith(color: MandorTheme.gray500)
                        : MandorTheme.bodyMedium.copyWith(fontWeight: FontWeight.w600),
                  ),
                ],
              ),
            ),
            Icon(
              Icons.chevron_right_rounded, 
              color: MandorTheme.gray500,
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildQuantityInput() {
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: MandorTheme.glassCardBox,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Container(
                padding: const EdgeInsets.all(10),
                decoration: BoxDecoration(
                  color: MandorTheme.amberOrange.withOpacity(0.2),
                  borderRadius: BorderRadius.circular(10),
                ),
                child: Icon(Icons.inventory_2_rounded, 
                  color: MandorTheme.amberOrange, size: 20),
              ),
              const SizedBox(width: 12),
              Text('Jumlah Janjang', style: MandorTheme.labelMedium),
            ],
          ),
          const SizedBox(height: 12),
          TextFormField(
            controller: _quantityController,
            keyboardType: TextInputType.number,
            style: MandorTheme.headingLarge.copyWith(color: Colors.white),
            textAlign: TextAlign.center,
            decoration: InputDecoration(
              hintText: '0',
              hintStyle: MandorTheme.headingLarge.copyWith(
                color: MandorTheme.gray600,
              ),
              filled: true,
              fillColor: MandorTheme.gray800,
              border: OutlineInputBorder(
                borderRadius: BorderRadius.circular(12),
                borderSide: BorderSide.none,
              ),
              focusedBorder: OutlineInputBorder(
                borderRadius: BorderRadius.circular(12),
                borderSide: BorderSide(color: MandorTheme.forestGreen, width: 2),
              ),
              suffixText: 'janjang',
              suffixStyle: MandorTheme.bodySmall,
            ),
            validator: (value) {
              if (value == null || value.isEmpty) {
                return 'Masukkan jumlah janjang';
              }
              final qty = int.tryParse(value);
              if (qty == null || qty <= 0) {
                return 'Jumlah tidak valid';
              }
              return null;
            },
          ),
        ],
      ),
    );
  }

  Widget _buildLocationDisplay() {
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: MandorTheme.glassCardBox,
      child: Row(
        children: [
          Container(
            padding: const EdgeInsets.all(10),
            decoration: BoxDecoration(
              color: _currentLocation != null 
                  ? MandorTheme.electricBlue.withOpacity(0.2)
                  : MandorTheme.gray600.withOpacity(0.3),
              borderRadius: BorderRadius.circular(10),
            ),
            child: _isGettingLocation
                ? SizedBox(
                    width: 20,
                    height: 20,
                    child: CircularProgressIndicator(
                      strokeWidth: 2,
                      valueColor: AlwaysStoppedAnimation(MandorTheme.electricBlue),
                    ),
                  )
                : Icon(
                    Icons.gps_fixed_rounded,
                    color: _currentLocation != null 
                        ? MandorTheme.electricBlue 
                        : MandorTheme.gray400,
                    size: 20,
                  ),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text('Lokasi GPS', style: MandorTheme.labelSmall),
                const SizedBox(height: 2),
                Text(
                  _currentLocation != null
                      ? '${_currentLocation!.latitude.toStringAsFixed(4)}, ${_currentLocation!.longitude.toStringAsFixed(4)}'
                      : _isGettingLocation ? 'Mendapatkan lokasi...' : 'Lokasi tidak tersedia',
                  style: MandorTheme.bodySmall.copyWith(
                    color: _currentLocation != null 
                        ? MandorTheme.electricBlue 
                        : MandorTheme.gray500,
                  ),
                ),
              ],
            ),
          ),
          if (!_isGettingLocation)
            IconButton(
              onPressed: _getCurrentLocation,
              icon: Icon(Icons.refresh_rounded, color: MandorTheme.gray400),
              tooltip: 'Perbarui Lokasi',
            ),
        ],
      ),
    );
  }

  Widget _buildPhotoSection() {
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: MandorTheme.glassCardBox,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Container(
                padding: const EdgeInsets.all(10),
                decoration: BoxDecoration(
                  color: MandorTheme.purpleAccent.withOpacity(0.2),
                  borderRadius: BorderRadius.circular(10),
                ),
                child: Icon(Icons.camera_alt_rounded, 
                  color: MandorTheme.purpleAccent, size: 20),
              ),
              const SizedBox(width: 12),
              Text('Foto Panen', style: MandorTheme.labelMedium),
              const Spacer(),
              Text('Opsional', style: MandorTheme.labelSmall),
            ],
          ),
          const SizedBox(height: 12),
          if (_capturedImagePath != null)
            Stack(
              children: [
                Container(
                  height: 120,
                  width: double.infinity,
                  decoration: BoxDecoration(
                    color: MandorTheme.gray700,
                    borderRadius: BorderRadius.circular(12),
                    border: Border.all(color: MandorTheme.forestGreen),
                  ),
                  child: Center(
                    child: Icon(Icons.image_rounded, 
                      color: MandorTheme.forestGreen, size: 40),
                  ),
                ),
                Positioned(
                  top: 8,
                  right: 8,
                  child: GestureDetector(
                    onTap: () => setState(() => _capturedImagePath = null),
                    child: Container(
                      padding: const EdgeInsets.all(4),
                      decoration: BoxDecoration(
                        color: MandorTheme.coralRed,
                        shape: BoxShape.circle,
                      ),
                      child: const Icon(Icons.close, color: Colors.white, size: 16),
                    ),
                  ),
                ),
              ],
            )
          else
            InkWell(
              onTap: _capturePhoto,
              borderRadius: BorderRadius.circular(12),
              child: Container(
                height: 80,
                decoration: BoxDecoration(
                  color: MandorTheme.gray800,
                  borderRadius: BorderRadius.circular(12),
                  border: Border.all(
                    color: MandorTheme.gray600,
                    style: BorderStyle.solid,
                  ),
                ),
                child: Center(
                  child: Row(
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: [
                      Icon(Icons.add_a_photo_rounded, color: MandorTheme.gray400),
                      const SizedBox(width: 8),
                      Text('Ambil Foto', style: MandorTheme.bodyMedium),
                    ],
                  ),
                ),
              ),
            ),
        ],
      ),
    );
  }

  Widget _buildNotesInput() {
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: MandorTheme.glassCardBox,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Icon(Icons.notes_rounded, color: MandorTheme.gray400, size: 20),
              const SizedBox(width: 8),
              Text('Catatan', style: MandorTheme.labelMedium),
              const Spacer(),
              Text('Opsional', style: MandorTheme.labelSmall),
            ],
          ),
          const SizedBox(height: 12),
          TextFormField(
            controller: _notesController,
            maxLines: 3,
            style: MandorTheme.bodyMedium.copyWith(color: Colors.white),
            decoration: InputDecoration(
              hintText: 'Tambahkan catatan jika perlu...',
              hintStyle: MandorTheme.bodySmall.copyWith(color: MandorTheme.gray500),
              filled: true,
              fillColor: MandorTheme.gray800,
              border: OutlineInputBorder(
                borderRadius: BorderRadius.circular(12),
                borderSide: BorderSide.none,
              ),
              focusedBorder: OutlineInputBorder(
                borderRadius: BorderRadius.circular(12),
                borderSide: BorderSide(color: MandorTheme.forestGreen),
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildSubmitButton() {
    return BlocBuilder<HarvestBloc, HarvestState>(
      builder: (context, state) {
        final isLoading = state is HarvestOperationLoading || _isSubmitting;
        
        return SizedBox(
          width: double.infinity,
          height: 56,
          child: ElevatedButton(
            onPressed: isLoading ? null : _submitHarvest,
            style: ElevatedButton.styleFrom(
              backgroundColor: MandorTheme.forestGreen,
              foregroundColor: Colors.white,
              disabledBackgroundColor: MandorTheme.gray600,
              shape: RoundedRectangleBorder(
                borderRadius: BorderRadius.circular(16),
              ),
              elevation: 0,
            ),
            child: isLoading
                ? const SizedBox(
                    width: 24,
                    height: 24,
                    child: CircularProgressIndicator(
                      strokeWidth: 2,
                      valueColor: AlwaysStoppedAnimation(Colors.white),
                    ),
                  )
                : Row(
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: [
                      const Icon(Icons.save_rounded),
                      const SizedBox(width: 8),
                      Text(
                        'Simpan Panen',
                        style: MandorTheme.buttonText,
                      ),
                    ],
                  ),
          ),
        );
      },
    );
  }

  void _showEmployeeBottomSheet() {
    showModalBottomSheet(
      context: context,
      backgroundColor: MandorTheme.gray800,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
      ),
      isScrollControlled: true,
      builder: (context) => DraggableScrollableSheet(
        initialChildSize: 0.6,
        minChildSize: 0.4,
        maxChildSize: 0.9,
        expand: false,
        builder: (context, scrollController) => Column(
          children: [
            Container(
              margin: const EdgeInsets.symmetric(vertical: 12),
              width: 40,
              height: 4,
              decoration: BoxDecoration(
                color: MandorTheme.gray600,
                borderRadius: BorderRadius.circular(2),
              ),
            ),
            Padding(
              padding: const EdgeInsets.all(16),
              child: Text('Pilih Karyawan', style: MandorTheme.headingSmall),
            ),
            Expanded(
              child: _employees.isEmpty
                  ? Center(
                      child: Text('Tidak ada karyawan', style: MandorTheme.bodyMedium),
                    )
                  : ListView.builder(
                      controller: scrollController,
                      itemCount: _employees.length,
                      itemBuilder: (context, index) {
                        final emp = _employees[index];
                        final isSelected = emp.id == _selectedEmployee?.id;
                        return ListTile(
                          leading: CircleAvatar(
                            backgroundColor: isSelected 
                                ? MandorTheme.forestGreen 
                                : MandorTheme.gray600,
                            child: Text(
                              emp.name.isNotEmpty ? emp.name[0].toUpperCase() : '?',
                              style: const TextStyle(color: Colors.white),
                            ),
                          ),
                          title: Text(emp.name, style: MandorTheme.bodyMedium.copyWith(
                            color: Colors.white,
                            fontWeight: isSelected ? FontWeight.w600 : FontWeight.normal,
                          )),
                          subtitle: Text(emp.code, style: MandorTheme.labelSmall),
                          trailing: isSelected 
                              ? Icon(Icons.check_rounded, color: MandorTheme.forestGreen)
                              : null,
                          onTap: () {
                            setState(() => _selectedEmployee = emp);
                            Navigator.pop(context);
                          },
                        );
                      },
                    ),
            ),
          ],
        ),
      ),
    );
  }

  void _showBlockBottomSheet() {
    showModalBottomSheet(
      context: context,
      backgroundColor: MandorTheme.gray800,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
      ),
      isScrollControlled: true,
      builder: (context) => DraggableScrollableSheet(
        initialChildSize: 0.6,
        minChildSize: 0.4,
        maxChildSize: 0.9,
        expand: false,
        builder: (context, scrollController) => Column(
          children: [
            Container(
              margin: const EdgeInsets.symmetric(vertical: 12),
              width: 40,
              height: 4,
              decoration: BoxDecoration(
                color: MandorTheme.gray600,
                borderRadius: BorderRadius.circular(2),
              ),
            ),
            Padding(
              padding: const EdgeInsets.all(16),
              child: Text('Pilih Blok Panen', style: MandorTheme.headingSmall),
            ),
            Expanded(
              child: _blocks.isEmpty
                  ? Center(
                      child: Text('Tidak ada blok', style: MandorTheme.bodyMedium),
                    )
                  : ListView.builder(
                      controller: scrollController,
                      itemCount: _blocks.length,
                      itemBuilder: (context, index) {
                        final block = _blocks[index];
                        final isSelected = block.id == _selectedBlock?.id;
                        return ListTile(
                          leading: Container(
                            padding: const EdgeInsets.all(8),
                            decoration: BoxDecoration(
                              color: isSelected 
                                  ? MandorTheme.forestGreen.withOpacity(0.2)
                                  : MandorTheme.gray600.withOpacity(0.3),
                              borderRadius: BorderRadius.circular(8),
                            ),
                            child: Icon(
                              Icons.location_on_rounded,
                              color: isSelected ? MandorTheme.forestGreen : MandorTheme.gray400,
                            ),
                          ),
                          title: Text(block.name, style: MandorTheme.bodyMedium.copyWith(
                            color: Colors.white,
                            fontWeight: isSelected ? FontWeight.w600 : FontWeight.normal,
                          )),
                          subtitle: Text(
                            '${block.divisionName} • ${block.area.toStringAsFixed(1)} Ha',
                            style: MandorTheme.labelSmall,
                          ),
                          trailing: isSelected 
                              ? Icon(Icons.check_rounded, color: MandorTheme.forestGreen)
                              : null,
                          onTap: () {
                            setState(() => _selectedBlock = block);
                            Navigator.pop(context);
                          },
                        );
                      },
                    ),
            ),
          ],
        ),
      ),
    );
  }

  void _capturePhoto() {
    // TODO: Implement camera capture via CameraService
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: const Text('Fitur kamera sedang dalam pengembangan'),
        backgroundColor: MandorTheme.amberOrange,
        behavior: SnackBarBehavior.floating,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
      ),
    );
  }

  Future<void> _submitHarvest() async {
    if (!_formKey.currentState!.validate()) return;
    
    if (_selectedEmployee == null) {
      _showErrorSnackBar('Pilih karyawan terlebih dahulu');
      return;
    }
    
    if (_selectedBlock == null) {
      _showErrorSnackBar('Pilih blok panen terlebih dahulu');
      return;
    }

    setState(() => _isSubmitting = true);

    final harvest = Harvest(
      id: '',
      employeeId: _selectedEmployee!.id,
      employeeName: _selectedEmployee!.name,
      blockId: _selectedBlock!.id,
      blockName: _selectedBlock!.name,
      divisionId: _selectedBlock!.divisionId,
      divisionName: _selectedBlock!.divisionName,
      estateId: _selectedBlock!.estateId,
      estateName: _selectedBlock!.estateName,
      tbsQuantity: double.tryParse(_quantityController.text) ?? 0,
      tbsQuality: 0, // Will be set by quality check
      qualityGrade: 'PENDING',
      harvestDate: DateTime.now(),
      createdAt: DateTime.now(),
      status: 'PENDING',
      notes: _notesController.text.isEmpty ? null : _notesController.text,
      latitude: _currentLocation?.latitude,
      longitude: _currentLocation?.longitude,
      imageUrl: _capturedImagePath,
      mandorId: widget.mandorId,
      mandorName: widget.mandorName,
    );

    context.read<HarvestBloc>().add(HarvestCreateRequested(harvest));
    
    setState(() => _isSubmitting = false);
  }

  void _showSuccessDialog(String message) {
    showDialog(
      context: context,
      builder: (context) => AlertDialog(
        backgroundColor: MandorTheme.gray800,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Container(
              padding: const EdgeInsets.all(16),
              decoration: BoxDecoration(
                color: MandorTheme.forestGreen.withOpacity(0.2),
                shape: BoxShape.circle,
              ),
              child: Icon(Icons.check_rounded, 
                color: MandorTheme.forestGreen, size: 48),
            ),
            const SizedBox(height: 16),
            Text('Berhasil!', style: MandorTheme.headingSmall),
            const SizedBox(height: 8),
            Text(
              message,
              style: MandorTheme.bodySmall,
              textAlign: TextAlign.center,
            ),
          ],
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context),
            child: Text('OK', style: TextStyle(color: MandorTheme.forestGreen)),
          ),
        ],
      ),
    );
  }

  void _showErrorSnackBar(String message) {
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Text(message),
        backgroundColor: MandorTheme.coralRed,
        behavior: SnackBarBehavior.floating,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
      ),
    );
  }

  void _resetForm() {
    _formKey.currentState?.reset();
    _quantityController.clear();
    _notesController.clear();
    setState(() {
      _selectedEmployee = null;
      _selectedBlock = null;
      _capturedImagePath = null;
    });
  }
}
