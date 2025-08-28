import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Dimensions,
  TouchableOpacity,
  Modal,
  Alert,
} from 'react-native';
import { RNCamera } from 'react-native-camera';
import { useTheme, Button, Card, Title, Paragraph } from 'react-native-paper';
import Icon from 'react-native-vector-icons/MaterialIcons';
import {
  QRScannerService,
  QRScanResult,
  TruckQRData,
  DOQRData,
} from '../../services/scanner/qrScannerService';

const { width: screenWidth, height: screenHeight } = Dimensions.get('window');
const scanAreaSize = Math.min(screenWidth, screenHeight) * 0.7;

interface QRScannerComponentProps {
  visible: boolean;
  onClose: () => void;
  onScanSuccess: (result: QRScanResult, parsedData: TruckQRData | DOQRData) => void;
  scanMode: 'TRUCK' | 'DO' | 'ANY';
  title?: string;
}

export const QRScannerComponent: React.FC<QRScannerComponentProps> = ({
  visible,
  onClose,
  onScanSuccess,
  scanMode,
  title = 'Scan QR Code',
}) => {
  const theme = useTheme();
  const [hasPermission, setHasPermission] = useState<boolean | null>(null);
  const [scanning, setScanning] = useState(true);
  const [flashOn, setFlashOn] = useState(false);

  useEffect(() => {
    if (visible) {
      checkCameraPermission();
    }
  }, [visible]);

  const checkCameraPermission = async () => {
    const granted = await QRScannerService.requestCameraPermission();
    setHasPermission(granted);
  };

  const onBarCodeRead = async (scanResult: any) => {
    if (!scanning) return;
    
    setScanning(false);

    try {
      const qrResult: QRScanResult = {
        data: scanResult.data,
        type: scanResult.type === 'QR_CODE' ? 'QR_CODE' : 'BARCODE',
        timestamp: new Date(),
      };

      const detectedType = QRScannerService.detectQRType(scanResult.data);

      // Validate scan mode
      if (scanMode !== 'ANY' && scanMode !== detectedType) {
        Alert.alert(
          'Wrong QR Type',
          `Expected ${scanMode} QR code but scanned ${detectedType} QR code.`,
          [
            { text: 'Try Again', onPress: () => setScanning(true) },
            { text: 'Cancel', onPress: onClose }
          ]
        );
        return;
      }

      let parsedData: TruckQRData | DOQRData | null = null;

      // Parse based on detected type
      if (detectedType === 'TRUCK') {
        parsedData = await QRScannerService.validateTruckQR(scanResult.data);
      } else if (detectedType === 'DO') {
        parsedData = await QRScannerService.validateDOQR(scanResult.data);
      } else {
        Alert.alert(
          'Unknown QR Code',
          'The scanned QR code is not recognized as a valid truck or DO QR code.',
          [
            { text: 'Try Again', onPress: () => setScanning(true) },
            { text: 'Cancel', onPress: onClose }
          ]
        );
        return;
      }

      if (parsedData) {
        onScanSuccess(qrResult, parsedData);
      } else {
        // Error handling is done in the service
        setScanning(true);
      }
    } catch (error) {
      console.error('QR scan error:', error);
      Alert.alert(
        'Scan Error',
        'Failed to process the scanned QR code. Please try again.',
        [
          { text: 'Try Again', onPress: () => setScanning(true) },
          { text: 'Cancel', onPress: onClose }
        ]
      );
    }
  };

  const toggleFlash = () => {
    setFlashOn(!flashOn);
  };

  if (hasPermission === null) {
    return (
      <Modal visible={visible} animationType="slide">
        <View style={styles.loadingContainer}>
          <Text>Requesting camera permission...</Text>
        </View>
      </Modal>
    );
  }

  if (hasPermission === false) {
    return (
      <Modal visible={visible} animationType="slide">
        <View style={styles.noPermissionContainer}>
          <Icon name="camera-alt" size={64} color={theme.colors.error} />
          <Text style={styles.noPermissionText}>
            Camera permission is required to scan QR codes
          </Text>
          <Button mode="contained" onPress={checkCameraPermission}>
            Request Permission
          </Button>
          <Button mode="outlined" onPress={onClose} style={styles.cancelButton}>
            Cancel
          </Button>
        </View>
      </Modal>
    );
  }

  return (
    <Modal visible={visible} animationType="slide" statusBarTranslucent>
      <View style={styles.container}>
        {/* Header */}
        <View style={[styles.header, { backgroundColor: theme.colors.primary }]}>
          <TouchableOpacity onPress={onClose} style={styles.closeButton}>
            <Icon name="close" size={28} color="white" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>{title}</Text>
          <TouchableOpacity onPress={toggleFlash} style={styles.flashButton}>
            <Icon 
              name={flashOn ? "flash-on" : "flash-off"} 
              size={28} 
              color="white" 
            />
          </TouchableOpacity>
        </View>

        {/* Camera View */}
        <View style={styles.cameraContainer}>
          <RNCamera
            style={styles.camera}
            onBarCodeRead={onBarCodeRead}
            barCodeTypes={[RNCamera.Constants.BarCodeType.qr]}
            flashMode={
              flashOn 
                ? RNCamera.Constants.FlashMode.torch 
                : RNCamera.Constants.FlashMode.off
            }
            captureAudio={false}
          >
            {/* Scan Area Overlay */}
            <View style={styles.overlay}>
              <View style={styles.unfocusedContainer}>
                <View style={[
                  styles.scanArea,
                  {
                    width: scanAreaSize,
                    height: scanAreaSize,
                    borderColor: scanning ? theme.colors.primary : theme.colors.error,
                  }
                ]}>
                  {/* Corner indicators */}
                  <View style={[styles.corner, styles.topLeft]} />
                  <View style={[styles.corner, styles.topRight]} />
                  <View style={[styles.corner, styles.bottomLeft]} />
                  <View style={[styles.corner, styles.bottomRight]} />
                  
                  {/* Scanning indicator */}
                  {scanning && (
                    <View style={styles.scanLine} />
                  )}
                </View>
              </View>
            </View>
          </RNCamera>
        </View>

        {/* Instructions */}
        <View style={[styles.instructions, { backgroundColor: theme.colors.surface }]}>
          <Card style={styles.instructionCard}>
            <Card.Content>
              <Title style={styles.instructionTitle}>
                {scanMode === 'TRUCK' && '🚛 Scan Truck QR Code'}
                {scanMode === 'DO' && '📄 Scan Delivery Order QR'}
                {scanMode === 'ANY' && '📱 Scan QR Code'}
              </Title>
              <Paragraph style={styles.instructionText}>
                {scanMode === 'TRUCK' && 
                  'Position the truck QR code within the scanning area above.'}
                {scanMode === 'DO' && 
                  'Position the Delivery Order QR code within the scanning area above.'}
                {scanMode === 'ANY' && 
                  'Position any valid QR code within the scanning area above.'}
              </Paragraph>
              <Paragraph style={styles.tipsText}>
                💡 Make sure the QR code is well-lit and not damaged for best results.
              </Paragraph>
            </Card.Content>
          </Card>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 50,
    paddingBottom: 16,
  },
  closeButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: 'white',
    flex: 1,
    textAlign: 'center',
  },
  flashButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cameraContainer: {
    flex: 1,
  },
  camera: {
    flex: 1,
  },
  overlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.5)',
  },
  unfocusedContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scanArea: {
    borderWidth: 2,
    borderRadius: 12,
    backgroundColor: 'transparent',
    position: 'relative',
  },
  corner: {
    position: 'absolute',
    width: 20,
    height: 20,
    borderWidth: 4,
    borderColor: '#fff',
  },
  topLeft: {
    top: -2,
    left: -2,
    borderRightWidth: 0,
    borderBottomWidth: 0,
    borderTopLeftRadius: 12,
  },
  topRight: {
    top: -2,
    right: -2,
    borderLeftWidth: 0,
    borderBottomWidth: 0,
    borderTopRightRadius: 12,
  },
  bottomLeft: {
    bottom: -2,
    left: -2,
    borderRightWidth: 0,
    borderTopWidth: 0,
    borderBottomLeftRadius: 12,
  },
  bottomRight: {
    bottom: -2,
    right: -2,
    borderLeftWidth: 0,
    borderTopWidth: 0,
    borderBottomRightRadius: 12,
  },
  scanLine: {
    position: 'absolute',
    top: '50%',
    left: 20,
    right: 20,
    height: 2,
    backgroundColor: '#fff',
  },
  instructions: {
    padding: 16,
  },
  instructionCard: {
    elevation: 2,
  },
  instructionTitle: {
    fontSize: 16,
    marginBottom: 8,
    textAlign: 'center',
  },
  instructionText: {
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 8,
  },
  tipsText: {
    fontSize: 12,
    fontStyle: 'italic',
    textAlign: 'center',
    opacity: 0.8,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#fff',
  },
  noPermissionContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#fff',
    padding: 32,
  },
  noPermissionText: {
    fontSize: 16,
    textAlign: 'center',
    marginVertical: 24,
    lineHeight: 24,
  },
  cancelButton: {
    marginTop: 16,
  },
});