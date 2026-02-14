import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:geolocator/geolocator.dart';

import '../../../../core/services/role_service.dart';
import '../../domain/entities/harvest_entity.dart';
import '../widgets/employee_selector.dart';
import '../widgets/block_selector.dart';
import '../widgets/harvest_photo_widget.dart';

class SimplifiedHarvestForm extends StatefulWidget {

  final List<Employee> employees;

  final List<Block> blocks;

  final Employee? selectedEmployee;

  final Block? selectedBlock;

  final Position? currentLocation;

  final String? capturedImagePath;

  final ValueChanged<Employee?> onEmployeeSelected;

  final ValueChanged<Block?> onBlockSelected;

  final VoidCallback onPhotoTaken;

  final ValueChanged<Position?> onLocationUpdated;



  const SimplifiedHarvestForm({

    Key? key,

    required this.employees,

    required this.blocks,

    this.selectedEmployee,

    this.selectedBlock,

    this.currentLocation,

    this.capturedImagePath,

    required this.onEmployeeSelected,

    required this.onBlockSelected,

    required this.onPhotoTaken,

    required this.onLocationUpdated,

  }) : super(key: key);



  @override

  State<SimplifiedHarvestForm> createState() => _SimplifiedHarvestFormState();

}



class _SimplifiedHarvestFormState extends State<SimplifiedHarvestForm> {

  final _tbsQuantityController = TextEditingController();

  final _tbsQualityController = TextEditingController();

  final _notesController = TextEditingController();

  String _qualityGrade = 'A';



  bool _showAdvancedOptions = false;

  bool _isCapturingLocation = false;



  @override

  void initState() {

    super.initState();

    _setSmartDefaults();

  }



  void _setSmartDefaults() {

    // Auto-populate quality with smart defaults based on typical values

    _tbsQualityController.text = '85.0'; // Default good quality

    _qualityGrade = 'A'; // Default to good grade



    // Auto-capture location if not available

    if (widget.currentLocation == null) {

      WidgetsBinding.instance.addPostFrameCallback((_) {

        _getCurrentLocation();

      });

    }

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

    return Column(

      children: [

        // Main Quick Input Section

        _buildQuickInputSection(),



        const SizedBox(height: 16),



        // Advanced Options Toggle

        _buildAdvancedOptionsToggle(),



        // Advanced Options (Collapsible)

        if (_showAdvancedOptions) ...[

          const SizedBox(height: 16),

          _buildAdvancedOptionsSection(),

        ],



        const SizedBox(height: 24),



        // Action Buttons

        _buildActionButtons(),

      ],

    );

  }



  Widget _buildQuickInputSection() {

    return Card(

      elevation: 2,

      child: Padding(

        padding: const EdgeInsets.all(16.0),

        child: Column(

          crossAxisAlignment: CrossAxisAlignment.start,

          children: [

            // Header with location status

            Row(

              children: [

                Icon(

                  Icons.speed,

                  color: Theme.of(context).colorScheme.primary,

                  size: 24,

                ),

                const SizedBox(width: 8),

                Text(

                  'Input Cepat Panen',

                  style: Theme.of(context).textTheme.titleLarge?.copyWith(

                    fontWeight: FontWeight.bold,

                  ),

                ),

                const Spacer(),

                _buildLocationStatus(),

              ],

            ),



            const SizedBox(height: 20),



            // Employee & Block Row (Side by side for efficiency)

            _buildEmployeeBlockRow(),



            const SizedBox(height: 16),



            // TBS Quantity (Most important field)

            _buildTbsQuantityField(),

          ],

        ),

      ),

    );

  }



  Widget _buildLocationStatus() {

    return GestureDetector(

      onTap: _isCapturingLocation ? null : _getCurrentLocation,

      child: Container(

        padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),

        decoration: BoxDecoration(

          color: widget.currentLocation != null

              ? Colors.green.withOpacity(0.1)

              : Colors.orange.withOpacity(0.1),

          borderRadius: BorderRadius.circular(12),

          border: Border.all(

            color: widget.currentLocation != null

                ? Colors.green

                : Colors.orange,

            width: 1,

          ),

        ),

        child: Row(

          mainAxisSize: MainAxisSize.min,

          children: [

            Icon(

              Icons.location_on,

              size: 16,

              color: widget.currentLocation != null

                  ? Colors.green

                  : Colors.orange,

            ),

            const SizedBox(width: 4),

            _isCapturingLocation

                ? const SizedBox(

                    width: 12,

                    height: 12,

                    child: CircularProgressIndicator(strokeWidth: 2),

                  )

                : Text(

                    widget.currentLocation != null ? 'Lokasi OK' : 'Ambil Lokasi',

                    style: Theme.of(context).textTheme.bodySmall?.copyWith(

                      color: widget.currentLocation != null

                          ? Colors.green

                          : Colors.orange,

                      fontWeight: FontWeight.w500,

                    ),

                  ),

          ],

        ),

      ),

    );

  }



  Widget _buildEmployeeBlockRow() {

    return Row(

      children: [

        // Employee Selection (Compact)

        Expanded(

          child: Container(

            decoration: BoxDecoration(

              border: Border.all(color: Colors.grey.shade300),

              borderRadius: BorderRadius.circular(8),

            ),

            child: Column(

              crossAxisAlignment: CrossAxisAlignment.start,

              children: [

                Container(

                  padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),

                  decoration: BoxDecoration(

                    color: Colors.grey.shade50,

                    borderRadius: const BorderRadius.only(

                      topLeft: Radius.circular(8),

                      topRight: Radius.circular(8),

                    ),

                  ),

                  child: Row(

                    children: [

                      Icon(Icons.person, size: 16, color: Colors.grey.shade600),

                      const SizedBox(width: 4),

                      Text(

                        'Karyawan',

                        style: Theme.of(context).textTheme.labelSmall?.copyWith(

                          color: Colors.grey.shade600,

                          fontWeight: FontWeight.w500,

                        ),

                      ),

                    ],

                  ),

                ),

                Container(

                  height: 50,

                  padding: const EdgeInsets.symmetric(horizontal: 12),

                  child: DropdownButtonHideUnderline(

                    child: DropdownButton<Employee>(

                      value: widget.selectedEmployee,

                      isExpanded: true,

                      hint: const Text('Pilih Karyawan'),

                      items: _buildEmployeeDropdownItems(),

                      onChanged: widget.onEmployeeSelected,

                    ),

                  ),

                ),

              ],

            ),

          ),

        ),



        const SizedBox(width: 12),



        // Block Selection (Compact)

        Expanded(

          child: Container(

            decoration: BoxDecoration(

              border: Border.all(color: Colors.grey.shade300),

              borderRadius: BorderRadius.circular(8),

            ),

            child: Column(

              crossAxisAlignment: CrossAxisAlignment.start,

              children: [

                Container(

                  padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),

                  decoration: BoxDecoration(

                    color: Colors.grey.shade50,

                    borderRadius: const BorderRadius.only(

                      topLeft: Radius.circular(8),

                      topRight: Radius.circular(8),

                    ),

                  ),

                  child: Row(

                    children: [

                      Icon(Icons.location_city, size: 16, color: Colors.grey.shade600),

                      const SizedBox(width: 4),

                      Text(

                        'Blok',

                        style: Theme.of(context).textTheme.labelSmall?.copyWith(

                          color: Colors.grey.shade600,

                          fontWeight: FontWeight.w500,

                        ),

                      ),

                    ],

                  ),

                ),

                Container(

                  height: 50,

                  padding: const EdgeInsets.symmetric(horizontal: 12),

                  child: DropdownButtonHideUnderline(

                    child: DropdownButton<Block>(

                      value: widget.selectedBlock,

                      isExpanded: true,

                      hint: const Text('Pilih Blok'),

                      items: _buildBlockDropdownItems(),

                      onChanged: widget.onBlockSelected,

                    ),

                  ),

                ),

              ],

            ),

          ),

        ),

      ],

    );

  }



  Widget _buildTbsQuantityField() {

    return TextFormField(

      controller: _tbsQuantityController,

      decoration: InputDecoration(

        labelText: 'Jumlah TBS (Kg) *',

        hintText: 'Berat TBS dalam kilogram',

        prefixIcon: const Icon(Icons.scale),

        suffixText: 'Kg',

        border: const OutlineInputBorder(),

        filled: true,

        fillColor: Colors.grey.shade50,

      ),

      keyboardType: const TextInputType.numberWithOptions(

        decimal: true,

        signed: false,

      ),

      inputFormatters: [

        FilteringTextInputFormatter.allow(RegExp(r'^\d*\.?\d*')),

      ],

      style: const TextStyle(

        fontSize: 18,

        fontWeight: FontWeight.w500,

      ),

      validator: (value) {

        if (value == null || value.trim().isEmpty) {

          return 'Jumlah TBS wajib diisi';

        }



        final quantity = double.tryParse(value);

        if (quantity == null) {

          return 'Format angka tidak valid';

        }



        if (quantity <= 0) {

          return 'Jumlah TBS harus lebih dari 0';

        }



        if (quantity > 10000) {

          return 'Jumlah TBS terlalu besar (maksimal 10,000 kg)';

        }



        return null;

      },

    );

  }



  Widget _buildAdvancedOptionsToggle() {

    return Container(

      width: double.infinity,

      child: OutlinedButton.icon(

        onPressed: () {

          setState(() {

            _showAdvancedOptions = !_showAdvancedOptions;

          });

        },

        icon: Icon(

          _showAdvancedOptions ? Icons.expand_less : Icons.expand_more,

        ),

        label: Text(_showAdvancedOptions ? 'Sembunyikan Opsi Lengkap' : 'Opsi Lengkap'),

        style: OutlinedButton.styleFrom(

          padding: const EdgeInsets.symmetric(vertical: 12),

        ),

      ),

    );

  }



  Widget _buildAdvancedOptionsSection() {

    return Card(

      elevation: 1,

      child: Padding(

        padding: const EdgeInsets.all(16.0),

        child: Column(

          crossAxisAlignment: CrossAxisAlignment.start,

          children: [

            Row(

              children: [

                Icon(Icons.tune, color: Colors.grey.shade600),

                const SizedBox(width: 8),

                Text(

                  'Opsi Lengkap',

                  style: Theme.of(context).textTheme.titleMedium?.copyWith(

                    color: Colors.grey.shade700,

                  ),

                ),

              ],

            ),



            const SizedBox(height: 16),



            // Quality Field (with smart default)

            TextFormField(

              controller: _tbsQualityController,

              decoration: InputDecoration(

                labelText: 'Kualitas TBS (%)',

                hintText: '85 (default baik)',

                prefixIcon: const Icon(Icons.star),

                suffixText: '%',

                border: const OutlineInputBorder(),

                filled: true,

                fillColor: Colors.grey.shade50,

              ),

              keyboardType: const TextInputType.numberWithOptions(

                decimal: true,

                signed: false,

              ),

              inputFormatters: [

                FilteringTextInputFormatter.allow(RegExp(r'^\d*\.?\d*')),

              ],

            ),



            const SizedBox(height: 16),



            // Quality Grade (Simplified)

            _buildSimplifiedQualitySelector(),



            const SizedBox(height: 16),



            // Notes (Optional)

            TextFormField(

              controller: _notesController,

              decoration: InputDecoration(

                labelText: 'Catatan (Opsional)',

                hintText: 'Tambahkan catatan...',

                prefixIcon: const Icon(Icons.note),

                border: const OutlineInputBorder(),

                filled: true,

                fillColor: Colors.grey.shade50,

              ),

              maxLines: 2,

              maxLength: 200,

            ),



            const SizedBox(height: 16),



            // Photo Section (Compact)

            _buildCompactPhotoSection(),

          ],

        ),

      ),

    );

  }



  Widget _buildSimplifiedQualitySelector() {

    return Column(

      crossAxisAlignment: CrossAxisAlignment.start,

      children: [

        Text(

          'Grade Kualitas',

          style: Theme.of(context).textTheme.labelLarge,

        ),

        const SizedBox(height: 8),

        Row(

          children: [

            _buildGradeOption('A', 'Bagus', Colors.green),

            const SizedBox(width: 8),

            _buildGradeOption('B', 'Cukup', Colors.orange),

            const SizedBox(width: 8),

            _buildGradeOption('C', 'Jelek', Colors.red),

          ],

        ),

      ],

    );

  }



  Widget _buildGradeOption(String grade, String label, Color color) {

    final isSelected = _qualityGrade == grade;



    return Expanded(

      child: GestureDetector(

        onTap: () {

          setState(() {

            _qualityGrade = grade;

          });

        },

        child: Container(

          padding: const EdgeInsets.symmetric(vertical: 12),

          decoration: BoxDecoration(

            color: isSelected ? color.withOpacity(0.1) : Colors.transparent,

            border: Border.all(

              color: isSelected ? color : Colors.grey.shade300,

              width: isSelected ? 2 : 1,

            ),

            borderRadius: BorderRadius.circular(8),

          ),

          child: Text(

            label,

            textAlign: TextAlign.center,

            style: Theme.of(context).textTheme.bodyMedium?.copyWith(

              fontWeight: isSelected ? FontWeight.bold : FontWeight.normal,

              color: isSelected ? color : null,

            ),

          ),

        ),

      ),

    );

  }



  Widget _buildCompactPhotoSection() {

    return Container(

      decoration: BoxDecoration(

        border: Border.all(color: Colors.grey.shade300),

        borderRadius: BorderRadius.circular(8),

      ),

      child: Column(

        crossAxisAlignment: CrossAxisAlignment.start,

        children: [

          Container(

            width: double.infinity,

            padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),

            decoration: BoxDecoration(

              color: Colors.grey.shade50,

              borderRadius: const BorderRadius.only(

                topLeft: Radius.circular(8),

                topRight: Radius.circular(8),

              ),

            ),

            child: Row(

              children: [

                Icon(Icons.photo_camera, size: 16, color: Colors.grey.shade600),

                const SizedBox(width: 4),

                Text(

                  'Foto Panen (Opsional)',

                  style: Theme.of(context).textTheme.labelSmall?.copyWith(

                    color: Colors.grey.shade600,

                  ),

                ),

                const Spacer(),

                if (widget.capturedImagePath != null)

                  Icon(Icons.check_circle, size: 16, color: Colors.green),

              ],

            ),

          ),

          Container(

            width: double.infinity,

            height: 80,

            margin: const EdgeInsets.all(8),

            decoration: BoxDecoration(

              color: Colors.grey.shade100,

              borderRadius: BorderRadius.circular(6),

            ),

            child: widget.capturedImagePath != null

                ? ClipRRect(

                    borderRadius: BorderRadius.circular(6),

                    child: Image.asset(

                      widget.capturedImagePath!,

                      fit: BoxFit.cover,

                      errorBuilder: (context, error, stackTrace) {

                        return const Center(

                          child: Icon(Icons.broken_image, color: Colors.grey),

                        );

                      },

                    ),

                  )

                : const Center(

                    child: Column(

                      mainAxisAlignment: MainAxisAlignment.center,

                      children: [

                        Icon(Icons.add_photo_alternate, color: Colors.grey),

                        Text(

                          'Tambah Foto',

                          style: TextStyle(color: Colors.grey, fontSize: 12),

                        ),

                      ],

                    ),

                  ),

          ),

          if (widget.capturedImagePath == null)

            Container(

              width: double.infinity,

              padding: const EdgeInsets.only(bottom: 8),

              child: TextButton.icon(

                onPressed: widget.onPhotoTaken,

                icon: const Icon(Icons.camera_alt),

                label: const Text('Ambil Foto'),

                style: TextButton.styleFrom(

                  padding: const EdgeInsets.symmetric(vertical: 8),

                ),

              ),

            ),

        ],

      ),

    );

  }



  Widget _buildActionButtons() {

    return Row(

      children: [

        // Clear Button

        Expanded(

          child: OutlinedButton.icon(

            onPressed: _clearForm,

            icon: const Icon(Icons.clear),

            label: const Text('Clear'),

            style: OutlinedButton.styleFrom(

              padding: const EdgeInsets.symmetric(vertical: 16),

            ),

          ),

        ),



        const SizedBox(width: 12),



        // Save Button

        Expanded(

          flex: 2,

          child: ElevatedButton.icon(

            onPressed: _validateAndSubmit,

            icon: const Icon(Icons.save),

            label: const Text('Simpan Panen'),

            style: ElevatedButton.styleFrom(

              padding: const EdgeInsets.symmetric(vertical: 16),

              backgroundColor: Theme.of(context).colorScheme.primary,

              foregroundColor: Colors.white,

            ),

          ),

        ),

      ],

    );

  }



  // Helper methods

  List<DropdownMenuItem<Employee>> _buildEmployeeDropdownItems() {

    return widget.employees.map((employee) {

      return DropdownMenuItem<Employee>(

        value: employee,

        child: Text(employee.name),

      );

    }).toList();

  }



  List<DropdownMenuItem<Block>> _buildBlockDropdownItems() {

    return widget.blocks.map((block) {

      return DropdownMenuItem<Block>(

        value: block,

        child: Text(block.name),

      );

    }).toList();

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

        desiredAccuracy: LocationAccuracy.high,

      );



      if (widget.onLocationUpdated != null) {

        widget.onLocationUpdated(position);

      }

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



  void _clearForm() {

    _tbsQuantityController.clear();

    _tbsQualityController.text = '85.0'; // Reset to default

    _notesController.clear();

    setState(() {

      _qualityGrade = 'A';

      _showAdvancedOptions = false;

    });



    // Reset selected employee and block through callbacks

    if (widget.onEmployeeSelected != null) {

      widget.onEmployeeSelected(null);

    }

    if (widget.onBlockSelected != null) {

      widget.onBlockSelected(null);

    }

  }



  bool validateForm() {

    if (_tbsQuantityController.text.trim().isEmpty) {

      ScaffoldMessenger.of(context).showSnackBar(

        const SnackBar(

          content: Text('Jumlah TBS wajib diisi'),

          backgroundColor: Colors.red,

        ),

      );

      return false;

    }



    if (widget.selectedEmployee == null) {

      ScaffoldMessenger.of(context).showSnackBar(

        const SnackBar(

          content: Text('Silakan pilih karyawan'),

          backgroundColor: Colors.red,

        ),

      );

      return false;

    }



    if (widget.selectedBlock == null) {

      ScaffoldMessenger.of(context).showSnackBar(

        const SnackBar(

          content: Text('Silakan pilih blok'),

          backgroundColor: Colors.red,

        ),

      );

      return false;

    }



    if (widget.currentLocation == null) {

      ScaffoldMessenger.of(context).showSnackBar(

        const SnackBar(

          content: Text('Lokasi diperlukan untuk input panen'),

          backgroundColor: Colors.red,

        ),

      );

      return false;

    }



    return true;

  }



  Map<String, dynamic> getFormData() {

    return {

      'tbsQuantity': double.tryParse(_tbsQuantityController.text) ?? 0.0,

      'tbsQuality': double.tryParse(_tbsQualityController.text) ?? 85.0,

      'qualityGrade': _qualityGrade,

      'notes': _notesController.text.trim().isEmpty ? null : _notesController.text.trim(),

    };

  }



  void _validateAndSubmit() {

    if (validateForm()) {

      // Return data to parent widget

      Navigator.of(context).pop(getFormData());

    }

  }

}
