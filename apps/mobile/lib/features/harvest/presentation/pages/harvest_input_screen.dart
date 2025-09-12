import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:geolocator/geolocator.dart';

import '../../../../core/services/role_service.dart';
import '../../domain/entities/harvest_entity.dart';
import '../blocs/harvest_bloc.dart';
import '../widgets/employee_selector.dart';
import '../widgets/block_selector.dart';
import '../widgets/harvest_form.dart';
import '../widgets/harvest_photo_widget.dart';

class HarvestInputScreen extends StatefulWidget {
  const HarvestInputScreen({Key? key}) : super(key: key);

  @override
  State<HarvestInputScreen> createState() => _HarvestInputScreenState();
}

class _HarvestInputScreenState extends State<HarvestInputScreen> {
  final _formKey = GlobalKey<FormState>();
  final _tbsQuantityController = TextEditingController();
  final _tbsQualityController = TextEditingController();
  final _notesController = TextEditingController();

  Employee? _selectedEmployee;
  Block? _selectedBlock;
  String _qualityGrade = 'A';
  Position? _currentLocation;
  String? _capturedImagePath;
  bool _isLoading = false;
  bool _isCapturingLocation = false;

  @override
  void initState() {
    super.initState();
    _getCurrentLocation();
    context.read<HarvestBloc>().add(HarvestEmployeesRequested());
    context.read<HarvestBloc>().add(HarvestBlocksRequested());
  }

  @override
  void dispose() {
    _tbsQuantityController.dispose();
    _tbsQualityController.dispose();
    _notesController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('Input Panen'),
        backgroundColor: Theme.of(context).colorScheme.primary,
        foregroundColor: Colors.white,
        elevation: 0,
        actions: [
          IconButton(
            icon: const Icon(Icons.location_on),
            onPressed: _isCapturingLocation ? null : _getCurrentLocation,
            tooltip: 'Update Lokasi',
          ),
        ],
      ),
      body: BlocConsumer<HarvestBloc, HarvestState>(
        listener: (context, state) {
          if (state is HarvestCreateSuccess) {
            _showSuccessDialog(state.harvestId);
          } else if (state is HarvestError) {
            _showErrorDialog(state.message);
          }
        },
        builder: (context, state) {
          return SingleChildScrollView(
            padding: const EdgeInsets.all(16.0),
            child: Form(
              key: _formKey,
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  _buildLocationCard(),
                  const SizedBox(height: 16),
                  _buildEmployeeSection(state),
                  const SizedBox(height: 16),
                  _buildBlockSection(state),
                  const SizedBox(height: 16),
                  _buildHarvestDetailsSection(),
                  const SizedBox(height: 16),
                  _buildPhotoSection(),
                  const SizedBox(height: 24),
                  _buildSubmitButton(state),
                ],
              ),
            ),
          );
        },
      ),
    );
  }

  Widget _buildLocationCard() {
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(16.0),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                Icon(
                  Icons.location_on,
                  color: _currentLocation != null 
                      ? Colors.green 
                      : Colors.orange,
                ),
                const SizedBox(width: 8),
                Text(
                  'Lokasi Saat Ini',
                  style: Theme.of(context).textTheme.titleMedium,
                ),
                const Spacer(),
                if (_isCapturingLocation)
                  const SizedBox(
                    width: 16,
                    height: 16,
                    child: CircularProgressIndicator(strokeWidth: 2),
                  ),
              ],
            ),
            const SizedBox(height: 8),
            Text(
              _currentLocation != null
                  ? 'Lat: ${_currentLocation!.latitude.toStringAsFixed(6)}, '
                    'Long: ${_currentLocation!.longitude.toStringAsFixed(6)}'
                  : 'Lokasi belum dideteksi',
              style: Theme.of(context).textTheme.bodySmall,
            ),
            if (_currentLocation != null) ...[
              const SizedBox(height: 4),
              Text(
                'Akurasi: ${_currentLocation!.accuracy.toStringAsFixed(1)}m',
                style: Theme.of(context).textTheme.bodySmall?.copyWith(
                  color: Colors.grey,
                ),
              ),
            ],
          ],
        ),
      ),
    );
  }

  Widget _buildEmployeeSection(HarvestState state) {
    final employees = state is HarvestLoaded ? state.employees : <Employee>[];
    
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(16.0),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              'Pilih Karyawan',
              style: Theme.of(context).textTheme.titleMedium,
            ),
            const SizedBox(height: 12),
            EmployeeSelector(
              employees: employees,
              selectedEmployee: _selectedEmployee,
              onEmployeeSelected: (employee) {
                setState(() {
                  _selectedEmployee = employee;
                });
              },
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildBlockSection(HarvestState state) {
    final blocks = state is HarvestLoaded ? state.blocks : <Block>[];
    
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(16.0),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              'Pilih Blok',
              style: Theme.of(context).textTheme.titleMedium,
            ),
            const SizedBox(height: 12),
            BlockSelector(
              blocks: blocks,
              selectedBlock: _selectedBlock,
              onBlockSelected: (block) {
                setState(() {
                  _selectedBlock = block;
                });
              },
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildHarvestDetailsSection() {
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(16.0),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              'Detail Panen',
              style: Theme.of(context).textTheme.titleMedium,
            ),
            const SizedBox(height: 16),
            HarvestForm(
              tbsQuantityController: _tbsQuantityController,
              tbsQualityController: _tbsQualityController,
              notesController: _notesController,
              selectedQualityGrade: _qualityGrade,
              onQualityGradeChanged: (grade) {
                setState(() {
                  _qualityGrade = grade;
                });
              },
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildPhotoSection() {
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(16.0),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              'Foto Panen (Opsional)',
              style: Theme.of(context).textTheme.titleMedium,
            ),
            const SizedBox(height: 12),
            HarvestPhotoWidget(
              imagePath: _capturedImagePath,
              onPhotoTaken: (imagePath) {
                setState(() {
                  _capturedImagePath = imagePath;
                });
              },
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildSubmitButton(HarvestState state) {
    final isLoading = state is HarvestLoading || _isLoading;
    
    return ElevatedButton.icon(
      onPressed: isLoading ? null : _submitHarvest,
      icon: isLoading
          ? const SizedBox(
              width: 16,
              height: 16,
              child: CircularProgressIndicator(
                strokeWidth: 2,
                valueColor: AlwaysStoppedAnimation<Color>(Colors.white),
              ),
            )
          : const Icon(Icons.save),
      label: Text(isLoading ? 'Menyimpan...' : 'Simpan Panen'),
      style: ElevatedButton.styleFrom(
        padding: const EdgeInsets.symmetric(vertical: 16),
        backgroundColor: Theme.of(context).colorScheme.primary,
        foregroundColor: Colors.white,
      ),
    );
  }

  Future<void> _getCurrentLocation() async {
    if (_isCapturingLocation) return;

    setState(() {
      _isCapturingLocation = true;
    });

    try {
      // Check permissions
      LocationPermission permission = await Geolocator.checkPermission();
      if (permission == LocationPermission.denied) {
        permission = await Geolocator.requestPermission();
        if (permission == LocationPermission.denied) {
          throw Exception('Izin lokasi ditolak');
        }
      }

      if (permission == LocationPermission.deniedForever) {
        throw Exception('Izin lokasi ditolak secara permanen');
      }

      // Get current position
      final position = await Geolocator.getCurrentPosition(
        desiredAccuracy: LocationAccuracy.high,
      );

      setState(() {
        _currentLocation = position;
      });

      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('Lokasi berhasil diperbarui'),
          backgroundColor: Colors.green,
          duration: Duration(seconds: 2),
        ),
      );
    } catch (e) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text('Gagal mendapatkan lokasi: $e'),
          backgroundColor: Colors.red,
        ),
      );
    } finally {
      setState(() {
        _isCapturingLocation = false;
      });
    }
  }

  void _submitHarvest() {
    if (!_validateForm()) return;

    setState(() {
      _isLoading = true;
    });

    // Get user info from secure storage or context
    final user = context.read<HarvestBloc>().getCurrentUser();
    
    final harvest = Harvest(
      id: '', // Will be generated by repository
      employeeId: _selectedEmployee!.id,
      employeeName: _selectedEmployee!.name,
      blockId: _selectedBlock!.id,
      blockName: _selectedBlock!.name,
      divisionId: _selectedBlock!.divisionId,
      divisionName: _selectedBlock!.divisionName,
      estateId: _selectedBlock!.estateId,
      estateName: _selectedBlock!.estateName,
      tbsQuantity: double.parse(_tbsQuantityController.text),
      tbsQuality: double.parse(_tbsQualityController.text),
      qualityGrade: _qualityGrade,
      harvestDate: DateTime.now(),
      createdAt: DateTime.now(),
      status: 'PENDING',
      notes: _notesController.text.trim().isEmpty 
          ? null 
          : _notesController.text.trim(),
      latitude: _currentLocation?.latitude,
      longitude: _currentLocation?.longitude,
      imageUrl: _capturedImagePath,
      mandorId: user?.id ?? 'unknown',
      mandorName: user?.fullName ?? user?.username ?? 'Unknown',
    );

    context.read<HarvestBloc>().add(HarvestCreateRequested(harvest));
  }

  bool _validateForm() {
    if (!_formKey.currentState!.validate()) {
      return false;
    }

    if (_selectedEmployee == null) {
      _showErrorDialog('Silakan pilih karyawan');
      return false;
    }

    if (_selectedBlock == null) {
      _showErrorDialog('Silakan pilih blok');
      return false;
    }

    if (_currentLocation == null) {
      _showErrorDialog('Lokasi diperlukan untuk input panen');
      return false;
    }

    return true;
  }

  void _showSuccessDialog(String harvestId) {
    setState(() {
      _isLoading = false;
    });

    showDialog(
      context: context,
      barrierDismissible: false,
      builder: (context) => AlertDialog(
        icon: const Icon(
          Icons.check_circle,
          color: Colors.green,
          size: 64,
        ),
        title: const Text('Berhasil!'),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            const Text('Data panen berhasil disimpan.'),
            const SizedBox(height: 8),
            Text(
              'ID: $harvestId',
              style: Theme.of(context).textTheme.bodySmall?.copyWith(
                color: Colors.grey,
              ),
            ),
          ],
        ),
        actions: [
          TextButton(
            onPressed: () {
              Navigator.of(context).pop(); // Close dialog
              Navigator.of(context).pop(); // Go back to previous screen
            },
            child: const Text('OK'),
          ),
          TextButton(
            onPressed: () {
              Navigator.of(context).pop(); // Close dialog
              _resetForm();
            },
            child: const Text('Input Lagi'),
          ),
        ],
      ),
    );
  }

  void _showErrorDialog(String message) {
    setState(() {
      _isLoading = false;
    });

    showDialog(
      context: context,
      builder: (context) => AlertDialog(
        icon: const Icon(
          Icons.error,
          color: Colors.red,
          size: 64,
        ),
        title: const Text('Error'),
        content: Text(message),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(context).pop(),
            child: const Text('OK'),
          ),
        ],
      ),
    );
  }

  void _resetForm() {
    _formKey.currentState?.reset();
    _tbsQuantityController.clear();
    _tbsQualityController.clear();
    _notesController.clear();
    setState(() {
      _selectedEmployee = null;
      _selectedBlock = null;
      _qualityGrade = 'A';
      _capturedImagePath = null;
      _isLoading = false;
    });
    _getCurrentLocation();
  }
}

// Extension to add getCurrentUser method to HarvestBloc if needed
extension HarvestBlocExtension on HarvestBloc {
  dynamic getCurrentUser() {
    // This would typically get the current user from secure storage
    // For now, returning null - should be implemented based on your auth system
    return null;
  }
}