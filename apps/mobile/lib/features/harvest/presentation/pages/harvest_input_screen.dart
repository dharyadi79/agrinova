import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:geolocator/geolocator.dart';

import '../../../auth/presentation/blocs/auth_bloc.dart';
import '../../domain/entities/harvest_entity.dart';
import '../blocs/harvest_bloc.dart';
import '../widgets/block_selector.dart';
import '../widgets/employee_selector.dart';
import '../widgets/harvest_date_picker.dart';
import '../widgets/harvest_photo_widget.dart';
import '../widgets/harvest_quantity_input.dart';

class HarvestInputScreen extends StatefulWidget {
  const HarvestInputScreen({Key? key}) : super(key: key);

  @override
  State<HarvestInputScreen> createState() => _HarvestInputScreenState();
}

class _HarvestInputScreenState extends State<HarvestInputScreen> {
  final _formKey = GlobalKey<FormState>();
  final _notesController = TextEditingController();

  // Hidden fields for compatibility/validity
  final _tbsQualityController = TextEditingController(text: '90'); // Default good quality
  final String _qualityGrade = 'A';

  Employee? _selectedEmployee;
  Block? _selectedBlock;
  Position? _currentLocation;
  String? _capturedImagePath;
  bool _isLoading = false;
  bool _isCapturingLocation = false;
  
  // New state for quantity
  int _quantity = 0;
  DateTime _selectedDate = DateTime.now();

  // Local data lists
  List<Employee> _employees = [];
  List<Block> _blocks = [];

  @override
  void initState() {
    super.initState();
    _getCurrentLocation();
    context.read<HarvestBloc>().add(const HarvestEmployeesLoadRequested());
    context.read<HarvestBloc>().add(const HarvestBlocksLoadRequested());
  }

  @override
  void dispose() {
    _tbsQualityController.dispose();
    _notesController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: Container(
        decoration: const BoxDecoration(
          gradient: LinearGradient(
            begin: Alignment.topCenter,
            end: Alignment.bottomCenter,
            colors: [
              Color(0xFFE0F7FA), // Light Cyan
              Color(0xFFF3E5F5), // Light Purple
            ],
          ),
        ),
        child: SafeArea(
          child: Column(
            children: [
              _buildHeader(context),
              Expanded(
                child: BlocConsumer<HarvestBloc, HarvestState>(
                  listener: (context, state) {
                    if (state is HarvestOperationSuccess) {
                      _showSuccessDialog(state.message);
                    } else if (state is HarvestError) {
                      _showErrorDialog(state.message);
                    } else if (state is HarvestEmployeesLoaded) {
                      setState(() {
                        _employees = state.employees;
                      });
                    } else if (state is HarvestBlocksLoaded) {
                      setState(() {
                        _blocks = state.blocks;
                      });
                    }
                  },
                  builder: (context, state) {
                    return SingleChildScrollView(
                      padding: const EdgeInsets.all(24.0),
                      child: Form(
                        key: _formKey,
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.stretch,
                          children: [
                            HarvestDatePicker(
                              selectedDate: _selectedDate,
                              onDateSelected: (date) {
                                setState(() {
                                  _selectedDate = date;
                                });
                              },
                            ),
                            const SizedBox(height: 20),
                            _buildBlockSection(),
                            const SizedBox(height: 20),
                            _buildEmployeeSection(),
                            const SizedBox(height: 20),
                            HarvestQuantityInput(
                              quantity: _quantity,
                              onChanged: (value) {
                                setState(() {
                                  _quantity = value;
                                });
                              },
                            ),
                            const SizedBox(height: 32),
                            _buildSubmitButton(state),
                            
                            // Hidden/Optional Section could go here
                            const SizedBox(height: 20),
                            _buildOptionalSection(),
                          ],
                        ),
                      ),
                    );
                  },
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildHeader(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 16.0, vertical: 12.0),
      child: Row(
        children: [
          IconButton(
            icon: const Icon(Icons.arrow_back, color: Colors.black87),
            onPressed: () => Navigator.of(context).pop(),
          ),
          const SizedBox(width: 8),
          Text(
            'Input Data Panen',
            style: Theme.of(context).textTheme.headlineSmall?.copyWith(
              fontWeight: FontWeight.bold,
              color: Colors.black87,
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildBlockSection() {
    return BlockSelector(
      blocks: _blocks,
      selectedBlock: _selectedBlock,
      onBlockSelected: (block) {
        setState(() {
          _selectedBlock = block;
        });
      },
    );
  }

  Widget _buildEmployeeSection() {
    return EmployeeSelector(
      employees: _employees,
      selectedEmployee: _selectedEmployee,
      onEmployeeSelected: (employee) {
        setState(() {
          _selectedEmployee = employee;
        });
      },
    );
  }

  Widget _buildOptionalSection() {
    return ExpansionTile(
      title: const Text('Opsi Tambahan (Foto & Catatan)'),
      children: [
        Padding(
          padding: const EdgeInsets.all(16.0),
          child: Column(
            children: [
              HarvestPhotoWidget(
                imagePath: _capturedImagePath,
                onPhotoTaken: (imagePath) {
                  setState(() {
                    _capturedImagePath = imagePath;
                  });
                },
              ),
              const SizedBox(height: 16),
              TextFormField(
                controller: _notesController,
                decoration: const InputDecoration(
                  labelText: 'Catatan',
                  border: OutlineInputBorder(),
                ),
                maxLines: 2,
              ),
            ],
          ),
        ),
      ],
    );
  }

  Widget _buildSubmitButton(HarvestState state) {
    final isLoading = state is HarvestOperationLoading || _isLoading;
    
    return Container(
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(30),
        gradient: const LinearGradient(
          colors: [Color(0xFF00E676), Color(0xFF1DE9B6)], // Green to Teal
          begin: Alignment.centerLeft,
          end: Alignment.centerRight,
        ),
        boxShadow: [
          BoxShadow(
            color: const Color(0xFF1DE9B6).withValues(alpha: 0.4),
            blurRadius: 10,
            offset: const Offset(0, 4),
          ),
        ],
      ),
      child: ElevatedButton(
        onPressed: isLoading ? null : _submitHarvest,
        style: ElevatedButton.styleFrom(
          backgroundColor: Colors.transparent,
          shadowColor: Colors.transparent,
          padding: const EdgeInsets.symmetric(vertical: 16),
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(30),
          ),
        ),
        child: Row(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            if (isLoading)
              const SizedBox(
                width: 20,
                height: 20,
                child: CircularProgressIndicator(
                  strokeWidth: 2,
                  valueColor: AlwaysStoppedAnimation<Color>(Colors.white),
                ),
              )
            else ...[
              const Text(
                'Simpan Data Panen',
                style: TextStyle(
                  fontSize: 16,
                  fontWeight: FontWeight.bold,
                  color: Colors.white,
                ),
              ),
              const SizedBox(width: 8),
              const Icon(Icons.arrow_forward_ios, size: 16, color: Colors.white),
            ],
          ],
        ),
      ),
    );
  }

  Future<void> _getCurrentLocation() async {
    if (_isCapturingLocation) return;

    setState(() {
      _isCapturingLocation = true;
    });

    try {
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

      final position = await Geolocator.getCurrentPosition(
        locationSettings: const LocationSettings(accuracy: LocationAccuracy.high),
      );

      setState(() {
        _currentLocation = position;
      });
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Gagal mendapatkan lokasi: $e')),
        );
      }
    } finally {
      if (mounted) {
        setState(() {
          _isCapturingLocation = false;
        });
      }
    }
  }

  void _submitHarvest() {
    if (!_validateForm()) return;

    setState(() {
      _isLoading = true;
    });

    final authState = context.read<AuthBloc>().state;
    final user = authState is AuthAuthenticated ? authState.user : null;
    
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
      tbsQuantity: _quantity.toDouble(), // Mapping Janjang to tbsQuantity
      tbsQuality: double.tryParse(_tbsQualityController.text) ?? 90.0,
      qualityGrade: _qualityGrade,
      harvestDate: _selectedDate,
      createdAt: DateTime.now(),
      status: 'PENDING',
      notes: _notesController.text.trim().isEmpty ? null : _notesController.text.trim(),
      latitude: _currentLocation?.latitude,
      longitude: _currentLocation?.longitude,
      imageUrl: _capturedImagePath,
      mandorId: user?.id ?? 'unknown',
      mandorName: user?.fullName ?? user?.username ?? 'Unknown',
    );

    context.read<HarvestBloc>().add(HarvestCreateRequested(harvest));
  }

  bool _validateForm() {
    if (_selectedEmployee == null) {
      _showErrorDialog('Silakan pilih karyawan');
      return false;
    }

    if (_selectedBlock == null) {
      _showErrorDialog('Silakan pilih blok');
      return false;
    }

    if (_quantity <= 0) {
      _showErrorDialog('Jumlah janjang harus lebih dari 0');
      return false;
    }

    if (_currentLocation == null) {
       _showErrorDialog('Lokasi belum dideteksi. Pastikan GPS aktif.');
       return false;
    }

    return true;
  }

  void _showSuccessDialog(String message) {
    setState(() {
      _isLoading = false;
    });

    showDialog(
      context: context,
      barrierDismissible: false,
      builder: (context) => AlertDialog(
        icon: const Icon(Icons.check_circle, color: Colors.green, size: 64),
        title: const Text('Berhasil!'),
        content: Text(message),
        actions: [
          TextButton(
            onPressed: () {
              Navigator.of(context).pop();
              Navigator.of(context).pop();
            },
            child: const Text('OK'),
          ),
          TextButton(
            onPressed: () {
              Navigator.of(context).pop();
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
        icon: const Icon(Icons.error, color: Colors.red, size: 64),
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
    setState(() {
      _selectedEmployee = null;
      _selectedBlock = null;
      _quantity = 0;
      _capturedImagePath = null;
      _notesController.clear();
      _selectedDate = DateTime.now();
      _isLoading = false;
    });
    _getCurrentLocation();
  }
}