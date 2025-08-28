import { Platform, Alert, Linking } from 'react-native';
import { request, PERMISSIONS, RESULTS, Permission } from 'react-native-permissions';

export interface QRScanResult {
  data: string;
  type: 'QR_CODE' | 'BARCODE';
  timestamp: Date;
}

export interface TruckQRData {
  truckId: string;
  plateNumber: string;
  driverId: string;
  driverName: string;
  capacity: number;
  company?: string;
  validUntil?: string;
}

export interface DOQRData {
  doNumber: string;
  estateId: string;
  estateName: string;
  blokId: string;
  blokName: string;
  estimatedWeight: number;
  harvestDate: string;
  mandorId: string;
  validUntil: string;
}

export class QRScannerService {
  private static cameraPermissionGranted = false;

  static async requestCameraPermission(): Promise<boolean> {
    if (this.cameraPermissionGranted) {
      return true;
    }

    try {
      const permission: Permission = Platform.select({
        ios: PERMISSIONS.IOS.CAMERA,
        android: PERMISSIONS.ANDROID.CAMERA,
        default: PERMISSIONS.ANDROID.CAMERA,
      });

      const result = await request(permission);

      switch (result) {
        case RESULTS.GRANTED:
          this.cameraPermissionGranted = true;
          return true;
        case RESULTS.DENIED:
          Alert.alert(
            'Camera Permission Required',
            'Camera access is needed to scan QR codes. Please grant camera permission.',
            [
              { text: 'Cancel', style: 'cancel' },
              { text: 'Open Settings', onPress: () => Linking.openSettings() }
            ]
          );
          return false;
        case RESULTS.BLOCKED:
        case RESULTS.UNAVAILABLE:
          Alert.alert(
            'Camera Not Available',
            'Camera is not available or permission has been permanently denied. Please check your device settings.',
            [{ text: 'OK' }]
          );
          return false;
        default:
          return false;
      }
    } catch (error) {
      console.error('Error requesting camera permission:', error);
      return false;
    }
  }

  static async validateTruckQR(qrData: string): Promise<TruckQRData | null> {
    try {
      // Parse QR data - expected format: JSON string with truck information
      const data = JSON.parse(qrData);
      
      // Validate required fields
      const requiredFields = ['truckId', 'plateNumber', 'driverId', 'driverName', 'capacity'];
      const missingFields = requiredFields.filter(field => !data[field]);
      
      if (missingFields.length > 0) {
        console.error('Missing required fields in truck QR:', missingFields);
        return null;
      }

      // Validate data types and ranges
      if (typeof data.capacity !== 'number' || data.capacity <= 0) {
        console.error('Invalid truck capacity:', data.capacity);
        return null;
      }

      // Check if QR code is still valid
      if (data.validUntil) {
        const validUntil = new Date(data.validUntil);
        if (validUntil < new Date()) {
          console.error('Truck QR code has expired');
          Alert.alert(
            'QR Code Expired',
            'This truck QR code has expired. Please use a current QR code.',
            [{ text: 'OK' }]
          );
          return null;
        }
      }

      return {
        truckId: data.truckId,
        plateNumber: data.plateNumber.toUpperCase(),
        driverId: data.driverId,
        driverName: data.driverName,
        capacity: data.capacity,
        company: data.company,
        validUntil: data.validUntil
      };
    } catch (error) {
      console.error('Error parsing truck QR data:', error);
      Alert.alert(
        'Invalid QR Code',
        'The scanned QR code is not a valid truck QR code.',
        [{ text: 'OK' }]
      );
      return null;
    }
  }

  static async validateDOQR(qrData: string): Promise<DOQRData | null> {
    try {
      // Parse QR data - expected format: JSON string with DO information
      const data = JSON.parse(qrData);
      
      // Validate required fields
      const requiredFields = [
        'doNumber', 'estateId', 'estateName', 'blokId', 'blokName',
        'estimatedWeight', 'harvestDate', 'mandorId', 'validUntil'
      ];
      const missingFields = requiredFields.filter(field => !data[field]);
      
      if (missingFields.length > 0) {
        console.error('Missing required fields in DO QR:', missingFields);
        return null;
      }

      // Validate data types
      if (typeof data.estimatedWeight !== 'number' || data.estimatedWeight <= 0) {
        console.error('Invalid estimated weight:', data.estimatedWeight);
        return null;
      }

      // Check if DO is still valid
      const validUntil = new Date(data.validUntil);
      if (validUntil < new Date()) {
        console.error('DO QR code has expired');
        Alert.alert(
          'DO Expired',
          'This Delivery Order has expired. Please use a current DO.',
          [{ text: 'OK' }]
        );
        return null;
      }

      // Check if harvest date is not too old (e.g., within 3 days)
      const harvestDate = new Date(data.harvestDate);
      const daysDiff = Math.floor((new Date().getTime() - harvestDate.getTime()) / (1000 * 60 * 60 * 24));
      
      if (daysDiff > 3) {
        Alert.alert(
          'Old Harvest Data',
          `This harvest data is ${daysDiff} days old. Please verify the freshness of the palm oil fruits.`,
          [{ text: 'Continue Anyway' }, { text: 'Cancel', style: 'cancel' }]
        );
      }

      return {
        doNumber: data.doNumber,
        estateId: data.estateId,
        estateName: data.estateName,
        blokId: data.blokId,
        blokName: data.blokName,
        estimatedWeight: data.estimatedWeight,
        harvestDate: data.harvestDate,
        mandorId: data.mandorId,
        validUntil: data.validUntil
      };
    } catch (error) {
      console.error('Error parsing DO QR data:', error);
      Alert.alert(
        'Invalid QR Code',
        'The scanned QR code is not a valid Delivery Order QR code.',
        [{ text: 'OK' }]
      );
      return null;
    }
  }

  static detectQRType(qrData: string): 'TRUCK' | 'DO' | 'UNKNOWN' {
    try {
      const data = JSON.parse(qrData);
      
      // Check for truck QR indicators
      if (data.truckId && data.plateNumber && data.driverId) {
        return 'TRUCK';
      }
      
      // Check for DO QR indicators
      if (data.doNumber && data.estateId && data.blokId && data.harvestDate) {
        return 'DO';
      }
      
      return 'UNKNOWN';
    } catch (error) {
      return 'UNKNOWN';
    }
  }

  // Generate QR codes for testing (would typically be done on backend)
  static generateTruckQR(truckData: TruckQRData): string {
    return JSON.stringify(truckData);
  }

  static generateDOQR(doData: DOQRData): string {
    return JSON.stringify(doData);
  }

  // Format scan result for display
  static formatScanResult(scanResult: QRScanResult, parsedData: any): string {
    const type = this.detectQRType(scanResult.data);
    
    switch (type) {
      case 'TRUCK':
        const truckData = parsedData as TruckQRData;
        return `🚛 TRUCK QR\nPlate: ${truckData.plateNumber}\nDriver: ${truckData.driverName}\nCapacity: ${truckData.capacity}kg`;
      
      case 'DO':
        const doData = parsedData as DOQRData;
        return `📄 DELIVERY ORDER\nDO: ${doData.doNumber}\nEstate: ${doData.estateName}\nBlock: ${doData.blokName}\nWeight: ${doData.estimatedWeight}kg`;
      
      default:
        return `❓ UNKNOWN QR\nData: ${scanResult.data.substring(0, 50)}...`;
    }
  }

  // Validate QR against approved panen data
  static async validateAgainstApprovedData(
    doData: DOQRData,
    approvedPanenData: any[]
  ): Promise<{ isValid: boolean; message: string }> {
    try {
      // Find matching approved panen data
      const matchingPanen = approvedPanenData.find(panen => 
        panen.blok_id === doData.blokId && 
        panen.mandor_id === doData.mandorId &&
        panen.status === 'APPROVED' &&
        // Check if harvest date matches (within same day)
        new Date(panen.tanggal).toDateString() === new Date(doData.harvestDate).toDateString()
      );

      if (!matchingPanen) {
        return {
          isValid: false,
          message: 'No matching approved harvest data found for this DO. Please verify with Asisten or Manager.'
        };
      }

      // Check weight difference (allow 10% variance)
      const weightDifference = Math.abs(matchingPanen.total_tonase * 1000 - doData.estimatedWeight);
      const allowedVariance = (matchingPanen.total_tonase * 1000) * 0.1;

      if (weightDifference > allowedVariance) {
        return {
          isValid: false,
          message: `Weight mismatch detected. Approved: ${matchingPanen.total_tonase * 1000}kg, DO: ${doData.estimatedWeight}kg. Variance exceeds 10%.`
        };
      }

      return {
        isValid: true,
        message: 'DO validated successfully against approved harvest data.'
      };
    } catch (error) {
      console.error('Error validating DO against approved data:', error);
      return {
        isValid: false,
        message: 'Error validating DO. Please try again or contact system administrator.'
      };
    }
  }
}