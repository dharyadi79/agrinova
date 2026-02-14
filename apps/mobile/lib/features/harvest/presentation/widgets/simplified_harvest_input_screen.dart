import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:geolocator/geolocator.dart';

import '../../../../core/services/role_service.dart';
import '../../domain/entities/harvest_entity.dart';
import '../blocs/harvest_bloc.dart';
import 'simplified_harvest_form.dart';

class SimplifiedHarvestInputScreen extends StatefulWidget {
  const SimplifiedHarvestInputScreen({Key? key}) : super(key: key);

  @override
  State<SimplifiedHarvestInputScreen> createState() => _SimplifiedHarvestInputScreenState();
}

class _SimplifiedHarvestInputScreenState extends State<SimplifiedHarvestInputScreen> {
  Employee? _selectedEmployee;
  Block? _selectedBlock;
  Position? _currentLocation;
  String? _capturedImagePath;
  bool _isLoading = false;

  @override
  void initState() {
    super.initState();
    _initializeData();
  }

  void _initializeData() {
    // Load employees and blocks
    context.read<HarvestBloc>().add(HarvestEmployeesLoadRequested());
    context.read<HarvestBloc>().add(HarvestBlocksLoadRequested());

    // Try to get current location
    _getCurrentLocation();
  }

  Future<void> _getCurrentLocation() async {
    try {
      LocationPermission permission = await Geolocator.checkPermission();
      if (permission == LocationPermission.denied) {
        permission = await Geolocator.requestPermission();
      }

      if (permission != LocationPermission.denied &&
          permission != LocationPermission.deniedForever) {
        final position = await Geolocator.getCurrentPosition(
          desiredAccuracy: LocationAccuracy.high,
        );
        setState(() {
          _currentLocation = position;
        });
      }
    } catch (e) {
      // Location not available, but don't block the form
      print('Location not available: $e');
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: Colors.grey.shade50,
      appBar: AppBar(
        title: const Text('Input Panen'),
        backgroundColor: Theme.of(context).colorScheme.primary,
        foregroundColor: Colors.white,
        elevation: 0,
        centerTitle: true,
        leading: IconButton(
          icon: const Icon(Icons.close),
          onPressed: () => Navigator.of(context).pop(),
        ),
      ),
      body: BlocConsumer<HarvestBloc, HarvestState>(
        listener: (context, state) {
          if (state is HarvestOperationSuccess) {
            _showSuccessMessage();
          } else if (state is HarvestError) {
            _showErrorMessage(state.message);
          }
        },
        builder: (context, state) {
          List<Block> blocks = [];
          List<Employee> employees = [];
          if (state is HarvestDataLoaded) {
            blocks = state.blocks;
            employees = state.employees;
          }

          return SafeArea(
            child: Column(
              children: [
                // Header with progress indicator
                _buildHeader(),

                // Form content
                Expanded(
                  child: SingleChildScrollView(
                    padding: const EdgeInsets.all(16.0),
                    child: SimplifiedHarvestForm(
                      blocks: blocks,
                      employees: employees,
                      selectedEmployee: _selectedEmployee,
                      selectedBlock: _selectedBlock,
                      currentLocation: _currentLocation,
                      capturedImagePath: _capturedImagePath,
                      onEmployeeSelected: (employee) {
                        setState(() {
                          _selectedEmployee = employee;
                        });
                      },
                      onBlockSelected: (block) {
                        setState(() {
                          _selectedBlock = block;
                        });
                      },
                      onLocationUpdated: (position) {
                        setState(() {
                          _currentLocation = position;
                        });
                      },
                      onPhotoTaken: _capturePhoto,
                    ),
                  ),
                ),
              ],
            ),
          );
        },
      ),
    );
  }

  Widget _buildHeader() {
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(16.0),
      decoration: BoxDecoration(
        color: Theme.of(context).colorScheme.primary,
        borderRadius: const BorderRadius.only(
          bottomLeft: Radius.circular(20),
          bottomRight: Radius.circular(20),
        ),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Container(
                padding: const EdgeInsets.all(8),
                decoration: BoxDecoration(
                  color: Colors.white.withOpacity(0.2),
                  borderRadius: BorderRadius.circular(8),
                ),
                child: Icon(
                  Icons.agriculture,
                  color: Colors.white,
                  size: 24,
                ),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      'Input Data Panen',
                      style: Theme.of(context).textTheme.titleLarge?.copyWith(
                        color: Colors.white,
                        fontWeight: FontWeight.bold,
                      ),
                    ),
                    Text(
                      'Masukkan hasil panen TBS kelapa sawit',
                      style: Theme.of(context).textTheme.bodyMedium?.copyWith(
                        color: Colors.white.withOpacity(0.9),
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),

          const SizedBox(height: 16),

          // Quick status indicators
          Row(
            children: [
              _buildStatusIndicator(
                icon: Icons.person,
                label: 'Karyawan',
                value: _selectedEmployee?.name ?? 'Belum dipilih',
                isActive: _selectedEmployee != null,
              ),
              const SizedBox(width: 16),
              _buildStatusIndicator(
                icon: Icons.location_city,
                label: 'Blok',
                value: _selectedBlock?.name ?? 'Belum dipilih',
                isActive: _selectedBlock != null,
              ),
            ],
          ),
        ],
      ),
    );
  }

  Widget _buildStatusIndicator({
    required IconData icon,
    required String label,
    required String value,
    required bool isActive,
  }) {
    return Expanded(
      child: Container(
        padding: const EdgeInsets.all(12),
        decoration: BoxDecoration(
          color: Colors.white.withOpacity(0.15),
          borderRadius: BorderRadius.circular(12),
          border: Border.all(
            color: isActive ? Colors.white.withOpacity(0.5) : Colors.transparent,
          ),
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                Icon(
                  icon,
                  color: Colors.white,
                  size: 16,
                ),
                const SizedBox(width: 4),
                Text(
                  label,
                  style: Theme.of(context).textTheme.bodySmall?.copyWith(
                    color: Colors.white.withOpacity(0.9),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 4),
            Text(
              value,
              style: Theme.of(context).textTheme.bodySmall?.copyWith(
                color: Colors.white,
                fontWeight: isActive ? FontWeight.w600 : FontWeight.normal,
              ),
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
            ),
          ],
        ),
      ),
    );
  }

  Future<void> _capturePhoto() async {
    // This would integrate with camera service
    // For now, just show a placeholder
    setState(() {
      _capturedImagePath = 'mock_photo_path_${DateTime.now().millisecondsSinceEpoch}';
    });
  }

  void _showSuccessMessage() {
    ScaffoldMessenger.of(context).showSnackBar(
      const SnackBar(
        content: Text('Data panen berhasil disimpan!'),
        backgroundColor: Colors.green,
        duration: Duration(seconds: 3),
        behavior: SnackBarBehavior.floating,
      ),
    );

    // Navigate back after a short delay
    Future.delayed(const Duration(seconds: 2), () {
      if (mounted) {
        Navigator.of(context).pop();
      }
    });
  }

  void _showErrorMessage(String message) {
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Text(message),
        backgroundColor: Colors.red,
        duration: const Duration(seconds: 4),
        behavior: SnackBarBehavior.floating,
        action: SnackBarAction(
          label: 'OK',
          onPressed: () {
            ScaffoldMessenger.of(context).hideCurrentSnackBar();
          },
          textColor: Colors.white,
        ),
      ),
    );
  }
}

// Extension to add helper methods to SimplifiedHarvestForm
extension SimplifiedHarvestFormExtension on SimplifiedHarvestForm {
  void submitHarvest(BuildContext context, {
    required Employee? selectedEmployee,
    required Block? selectedBlock,
    required Position? currentLocation,
    required String? capturedImagePath,
  }) {
    if (validateForm()) {
      final formData = getFormData();

      // Get current user (this should come from auth service)
      final user = null; // TODO: Get from auth service

      final harvest = Harvest(
        id: '', // Will be generated
        employeeId: selectedEmployee!.id,
        employeeName: selectedEmployee.name,
        blockId: selectedBlock!.id,
        blockName: selectedBlock.name,
        divisionId: selectedBlock.divisionId,
        divisionName: selectedBlock.divisionName,
        estateId: selectedBlock.estateId,
        estateName: selectedBlock.estateName,
        tbsQuantity: formData['tbsQuantity'],
        tbsQuality: formData['tbsQuality'],
        qualityGrade: formData['qualityGrade'],
        harvestDate: DateTime.now(),
        createdAt: DateTime.now(),
        status: 'PENDING',
        notes: formData['notes'],
        latitude: currentLocation?.latitude,
        longitude: currentLocation?.longitude,
        imageUrl: capturedImagePath,
        mandorId: user?.id ?? 'unknown',
        mandorName: user?.fullName ?? user?.username ?? 'Unknown',
      );

      context.read<HarvestBloc>().add(HarvestCreateRequested(harvest));
    }
  }
}