import 'package:flutter/material.dart';
import 'package:intl/intl.dart';

class ApprovalFilterWidget extends StatefulWidget {
  final String selectedStatus;
  final String selectedDivision;
  final DateTime? selectedDate;
  final Function(String status, String division, DateTime? date) onFiltersChanged;

  const ApprovalFilterWidget({
    Key? key,
    required this.selectedStatus,
    required this.selectedDivision,
    required this.selectedDate,
    required this.onFiltersChanged,
  }) : super(key: key);

  @override
  State<ApprovalFilterWidget> createState() => _ApprovalFilterWidgetState();
}

class _ApprovalFilterWidgetState extends State<ApprovalFilterWidget> {
  late String _status;
  late String _division;
  DateTime? _date;

  final List<Map<String, String>> _statusOptions = [
    {'value': 'ALL', 'label': 'Semua Status'},
    {'value': 'PENDING', 'label': 'Pending'},
    {'value': 'APPROVED', 'label': 'Disetujui'},
    {'value': 'REJECTED', 'label': 'Ditolak'},
  ];

  final List<Map<String, String>> _divisionOptions = [
    {'value': 'ALL', 'label': 'Semua Divisi'},
    {'value': 'DIV001', 'label': 'Divisi 1'},
    {'value': 'DIV002', 'label': 'Divisi 2'},
    {'value': 'DIV003', 'label': 'Divisi 3'},
  ];

  @override
  void initState() {
    super.initState();
    _status = widget.selectedStatus;
    _division = widget.selectedDivision;
    _date = widget.selectedDate;
  }

  @override
  Widget build(BuildContext context) {
    return DraggableScrollableSheet(
      initialChildSize: 0.6,
      maxChildSize: 0.8,
      minChildSize: 0.4,
      expand: false,
      builder: (context, scrollController) {
        return Container(
          decoration: const BoxDecoration(
            color: Colors.white,
            borderRadius: BorderRadius.vertical(
              top: Radius.circular(20),
            ),
          ),
          child: Column(
            children: [
              // Handle
              Container(
                margin: const EdgeInsets.only(top: 8),
                width: 40,
                height: 4,
                decoration: BoxDecoration(
                  color: Colors.grey[300],
                  borderRadius: BorderRadius.circular(2),
                ),
              ),
              
              // Header
              Padding(
                padding: const EdgeInsets.all(16),
                child: Row(
                  children: [
                    Expanded(
                      child: Text(
                        'Filter Persetujuan',
                        style: Theme.of(context).textTheme.titleLarge?.copyWith(
                          fontWeight: FontWeight.bold,
                        ),
                      ),
                    ),
                    IconButton(
                      onPressed: () => Navigator.of(context).pop(),
                      icon: const Icon(Icons.close),
                    ),
                  ],
                ),
              ),
              
              // Filters
              Expanded(
                child: SingleChildScrollView(
                  controller: scrollController,
                  padding: const EdgeInsets.symmetric(horizontal: 16),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      _buildStatusFilter(),
                      const SizedBox(height: 24),
                      _buildDivisionFilter(),
                      const SizedBox(height: 24),
                      _buildDateFilter(),
                      const SizedBox(height: 24),
                      _buildActionButtons(),
                    ],
                  ),
                ),
              ),
            ],
          ),
        );
      },
    );
  }

  Widget _buildStatusFilter() {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          'Status',
          style: Theme.of(context).textTheme.titleMedium?.copyWith(
            fontWeight: FontWeight.w600,
          ),
        ),
        const SizedBox(height: 12),
        Wrap(
          spacing: 8,
          runSpacing: 8,
          children: _statusOptions.map((option) {
            final isSelected = _status == option['value'];
            return GestureDetector(
              onTap: () {
                setState(() {
                  _status = option['value']!;
                });
              },
              child: Container(
                padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
                decoration: BoxDecoration(
                  color: isSelected 
                      ? Theme.of(context).colorScheme.primary
                      : Colors.grey[100],
                  borderRadius: BorderRadius.circular(20),
                  border: isSelected 
                      ? null 
                      : Border.all(color: Colors.grey[300]!),
                ),
                child: Text(
                  option['label']!,
                  style: TextStyle(
                    color: isSelected ? Colors.white : Colors.black87,
                    fontWeight: isSelected ? FontWeight.w600 : FontWeight.normal,
                  ),
                ),
              ),
            );
          }).toList(),
        ),
      ],
    );
  }

  Widget _buildDivisionFilter() {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          'Divisi',
          style: Theme.of(context).textTheme.titleMedium?.copyWith(
            fontWeight: FontWeight.w600,
          ),
        ),
        const SizedBox(height: 12),
        Container(
          width: double.infinity,
          padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 4),
          decoration: BoxDecoration(
            border: Border.all(color: Colors.grey[300]!),
            borderRadius: BorderRadius.circular(8),
          ),
          child: DropdownButtonHideUnderline(
            child: DropdownButton<String>(
              value: _division,
              isExpanded: true,
              items: _divisionOptions.map((option) {
                return DropdownMenuItem<String>(
                  value: option['value'],
                  child: Text(option['label']!),
                );
              }).toList(),
              onChanged: (value) {
                if (value != null) {
                  setState(() {
                    _division = value;
                  });
                }
              },
            ),
          ),
        ),
      ],
    );
  }

  Widget _buildDateFilter() {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          'Tanggal',
          style: Theme.of(context).textTheme.titleMedium?.copyWith(
            fontWeight: FontWeight.w600,
          ),
        ),
        const SizedBox(height: 12),
        InkWell(
          onTap: _selectDate,
          child: Container(
            width: double.infinity,
            padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 16),
            decoration: BoxDecoration(
              border: Border.all(color: Colors.grey[300]!),
              borderRadius: BorderRadius.circular(8),
            ),
            child: Row(
              children: [
                Icon(
                  Icons.calendar_today,
                  color: Colors.grey[600],
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: Text(
                    _date != null 
                        ? DateFormat('dd MMMM yyyy').format(_date!)
                        : 'Pilih tanggal',
                    style: TextStyle(
                      color: _date != null ? Colors.black87 : Colors.grey[600],
                    ),
                  ),
                ),
                if (_date != null)
                  GestureDetector(
                    onTap: () {
                      setState(() {
                        _date = null;
                      });
                    },
                    child: Icon(
                      Icons.clear,
                      color: Colors.grey[600],
                      size: 20,
                    ),
                  ),
              ],
            ),
          ),
        ),
      ],
    );
  }

  Widget _buildActionButtons() {
    return Column(
      children: [
        Row(
          children: [
            Expanded(
              child: OutlinedButton(
                onPressed: _resetFilters,
                child: const Text('Reset'),
              ),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: ElevatedButton(
                onPressed: _applyFilters,
                style: ElevatedButton.styleFrom(
                  backgroundColor: Theme.of(context).colorScheme.primary,
                  foregroundColor: Colors.white,
                ),
                child: const Text('Terapkan'),
              ),
            ),
          ],
        ),
        const SizedBox(height: 24),
      ],
    );
  }

  Future<void> _selectDate() async {
    final picked = await showDatePicker(
      context: context,
      initialDate: _date ?? DateTime.now(),
      firstDate: DateTime.now().subtract(const Duration(days: 365)),
      lastDate: DateTime.now().add(const Duration(days: 30)),
      locale: const Locale('id', 'ID'),
    );
    
    if (picked != null && picked != _date) {
      setState(() {
        _date = picked;
      });
    }
  }

  void _resetFilters() {
    setState(() {
      _status = 'ALL';
      _division = 'ALL';
      _date = null;
    });
  }

  void _applyFilters() {
    widget.onFiltersChanged(_status, _division, _date);
  }
}