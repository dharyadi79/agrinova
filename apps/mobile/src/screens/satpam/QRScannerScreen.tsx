/**
 * QR Scanner Screen
 * Screen for scanning QR codes for truck and DO data
 */

import React, { useState, useEffect } from 'react';
import {
  View,
  StyleSheet,
  Alert,
  Vibration,
  Dimensions,
  TouchableOpacity,
} from 'react-native';
import {
  Text,
  Card,
  Button,
  IconButton,
  Surface,
  useTheme,
  Portal,
  Modal,
  Title,
  Paragraph,
} from 'react-native-paper';
import { Camera, useCameraDevices, useCodeScanner } from 'react-native-vision-camera';
import Icon from 'react-native-vector-icons/MaterialIcons';

import { QRScannerService } from '../../services/scanner/qrScannerService';
import { ScreenProps } from '../../types';

const { width, height } = Dimensions.get('window');

interface QRScannerScreenProps extends ScreenProps<'QRScanner'> {
  route: {
    params?: {
      scanMode?: 'TRUCK' | 'DO' | 'GENERAL';
      onScanSuccess?: (data: any) => void;
    };
  };
}

interface ScannedData {
  type: 'TRUCK' | 'DO' | 'UNKNOWN';
  data: any;
  rawValue: string;
}

export const QRScannerScreen: React.FC<QRScannerScreenProps> = ({ navigation, route }) => {
  const theme = useTheme();
  const { scanMode = 'GENERAL', onScanSuccess } = route.params || {};

  const [hasPermission, setHasPermission] = useState<boolean | null>(null);
  const [isActive, setIsActive] = useState(true);
  const [flashOn, setFlashOn] = useState(false);
  const [scannedData, setScannedData] = useState<ScannedData | null>(null);
  const [showResultModal, setShowResultModal] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);

  // Services
  const qrScannerService = new QRScannerService();

  const devices = useCameraDevices();
  const device = devices.back;

  // Request camera permission
  useEffect(() => {
    const requestPermission = async () => {
      const status = await Camera.requestCameraPermission();
      setHasPermission(status === 'authorized');
    };

    requestPermission();
  }, []);

  // Handle screen focus
  useEffect(() => {
    const unsubscribe = navigation.addListener('focus', () => {
      setIsActive(true);
    });

    const unsubscribeBlur = navigation.addListener('blur', () => {
      setIsActive(false);
    });

    return () => {
      unsubscribe();
      unsubscribeBlur();
    };
  }, [navigation]);

  const codeScanner = useCodeScanner({
    codeTypes: ['qr', 'ean-13'],
    onCodeScanned: (codes) => {
      if (codes.length > 0 && !isProcessing) {
        const code = codes[0];
        handleCodeScanned(code.value || '');
      }
    },
  });

  const handleCodeScanned = async (value: string) => {
    if (!value || isProcessing) return;

    setIsProcessing(true);
    Vibration.vibrate(100);

    try {
      // Parse the scanned QR code
      const parsedData = await qrScannerService.parseQRCode(value);
      
      if (parsedData) {
        const scannedResult: ScannedData = {
          type: parsedData.type,
          data: parsedData.data,
          rawValue: value,
        };

        setScannedData(scannedResult);
        setShowResultModal(true);
      } else {
        // Try to handle as plain text
        const manualData = tryManualParse(value);
        if (manualData) {
          const scannedResult: ScannedData = {
            type: manualData.type,
            data: manualData.data,
            rawValue: value,
          };

          setScannedData(scannedResult);
          setShowResultModal(true);
        } else {
          Alert.alert(
            'QR Code Tidak Dikenali',
            `Format QR code tidak sesuai:\n${value}\n\nPastikan Anda scan QR code yang benar.`,
            [
              { text: 'OK', onPress: () => setIsProcessing(false) }
            ]
          );
        }
      }
    } catch (error) {
      console.error('Failed to parse QR code:', error);
      Alert.alert(
        'Error',
        'Gagal memproses QR code. Silakan coba lagi.',
        [{ text: 'OK', onPress: () => setIsProcessing(false) }]
      );
    }
  };

  // Manual parsing for simple formats
  const tryManualParse = (value: string): { type: 'TRUCK' | 'DO'; data: any } | null => {
    // Try to parse as truck plate (simple format: TRUCK:B1234AB)
    if (value.startsWith('TRUCK:')) {
      const plateNumber = value.replace('TRUCK:', '');
      return {
        type: 'TRUCK',
        data: {
          nomorPolisi: plateNumber,
          source: 'QR_SCAN',
        }
      };
    }

    // Try to parse as DO number (simple format: DO:DO123456)
    if (value.startsWith('DO:')) {
      const doNumber = value.replace('DO:', '');
      return {
        type: 'DO',
        data: {
          nomorDO: doNumber,
          source: 'QR_SCAN',
        }
      };
    }

    // Try to detect truck plate pattern (Indonesia format)
    const platePattern = /^[A-Z]{1,2}\s?\d{1,4}\s?[A-Z]{1,3}$/;
    if (platePattern.test(value)) {
      return {
        type: 'TRUCK',
        data: {
          nomorPolisi: value.replace(/\s/g, ''),
          source: 'QR_SCAN',
        }
      };
    }

    return null;
  };

  const handleUseScannedData = () => {
    if (!scannedData) return;

    setShowResultModal(false);
    setIsProcessing(false);

    if (onScanSuccess) {
      onScanSuccess(scannedData.data);
      navigation.goBack();
    } else {
      // Navigate to appropriate screen based on scan type
      if (scannedData.type === 'TRUCK') {
        navigation.navigate('GateCheck', { truckData: scannedData.data });
      } else if (scannedData.type === 'DO') {
        navigation.navigate('GateCheck', { doData: scannedData.data });
      } else {
        Alert.alert(
          'Data Terscan',
          `Data: ${JSON.stringify(scannedData.data, null, 2)}`,
          [{ text: 'OK' }]
        );
      }
    }
  };

  const handleRescan = () => {
    setShowResultModal(false);
    setScannedData(null);
    setIsProcessing(false);
    setIsActive(true);
  };

  const getScanModeTitle = () => {
    switch (scanMode) {
      case 'TRUCK': return 'Scan QR Truck';
      case 'DO': return 'Scan QR Delivery Order';
      default: return 'QR Scanner';
    }
  };

  const getScanModeDescription = () => {
    switch (scanMode) {
      case 'TRUCK': return 'Arahkan kamera ke QR code pada truck';
      case 'DO': return 'Arahkan kamera ke QR code pada dokumen DO';
      default: return 'Arahkan kamera ke QR code';
    }
  };

  if (hasPermission === null) {
    return (
      <View style={[styles.container, styles.centered]}>
        <Text>Requesting camera permission...</Text>
      </View>
    );
  }

  if (hasPermission === false) {
    return (
      <View style={[styles.container, styles.centered]}>
        <Card style={styles.permissionCard}>
          <Card.Content>
            <Title>Izin Kamera Diperlukan</Title>
            <Paragraph>
              Aplikasi memerlukan akses kamera untuk dapat memindai QR code.
              Silakan berikan izin melalui pengaturan aplikasi.
            </Paragraph>
            <Button
              mode="contained"
              onPress={() => Camera.requestCameraPermission()}
              style={styles.permissionButton}
            >
              Berikan Izin
            </Button>
          </Card.Content>
        </Card>
      </View>
    );
  }

  if (!device) {
    return (
      <View style={[styles.container, styles.centered]}>
        <Text>No camera device found</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Camera View */}
      <Camera
        style={StyleSheet.absoluteFill}
        device={device}
        isActive={isActive}
        codeScanner={codeScanner}
        torch={flashOn ? 'on' : 'off'}
      />

      {/* Overlay */}
      <View style={styles.overlay}>
        {/* Header */}
        <Surface style={styles.header}>
          <View style={styles.headerContent}>
            <IconButton
              icon="arrow-back"
              size={24}
              iconColor="white"
              onPress={() => navigation.goBack()}
            />
            <View style={styles.headerText}>
              <Text style={styles.headerTitle}>{getScanModeTitle()}</Text>
              <Text style={styles.headerSubtitle}>{getScanModeDescription()}</Text>
            </View>
            <IconButton
              icon={flashOn ? 'flash-on' : 'flash-off'}
              size={24}
              iconColor="white"
              onPress={() => setFlashOn(!flashOn)}
            />
          </View>
        </Surface>

        {/* Scanning Frame */}
        <View style={styles.scanningArea}>
          <View style={styles.scanFrame}>
            <View style={[styles.corner, styles.topLeft]} />
            <View style={[styles.corner, styles.topRight]} />
            <View style={[styles.corner, styles.bottomLeft]} />
            <View style={[styles.corner, styles.bottomRight]} />
            
            {isProcessing && (
              <View style={styles.processingOverlay}>
                <Text style={styles.processingText}>Memproses...</Text>
              </View>
            )}
          </View>
          
          <Text style={styles.instructionText}>
            Posisikan QR code di dalam frame
          </Text>
        </View>

        {/* Bottom Controls */}
        <Surface style={styles.bottomControls}>
          <Button
            mode="outlined"
            icon="keyboard"
            onPress={() => {
              Alert.prompt(
                'Input Manual',
                'Masukkan data secara manual:',
                (text) => {
                  if (text) {
                    handleCodeScanned(text);
                  }
                }
              );
            }}
            style={styles.manualButton}
            textColor="white"
          >
            Input Manual
          </Button>
        </Surface>
      </View>

      {/* Scan Result Modal */}
      <Portal>
        <Modal
          visible={showResultModal}
          onDismiss={() => setShowResultModal(false)}
          contentContainerStyle={styles.modalContainer}
        >
          <Card>
            <Card.Content>
              <View style={styles.modalHeader}>
                <Icon 
                  name={scannedData?.type === 'TRUCK' ? 'local-shipping' : 'description'} 
                  size={32} 
                  color={theme.colors.primary} 
                />
                <Title style={styles.modalTitle}>
                  {scannedData?.type === 'TRUCK' ? 'Data Truck' : 
                   scannedData?.type === 'DO' ? 'Data Delivery Order' : 'Data Terscan'}
                </Title>
              </View>

              {scannedData && (
                <View style={styles.scannedDataContainer}>
                  {scannedData.type === 'TRUCK' && (
                    <>
                      <Text style={styles.dataLabel}>Nomor Polisi:</Text>
                      <Text style={styles.dataValue}>{scannedData.data.nomorPolisi}</Text>
                      {scannedData.data.supirNama && (
                        <>
                          <Text style={styles.dataLabel}>Nama Supir:</Text>
                          <Text style={styles.dataValue}>{scannedData.data.supirNama}</Text>
                        </>
                      )}
                    </>
                  )}

                  {scannedData.type === 'DO' && (
                    <>
                      <Text style={styles.dataLabel}>Nomor DO:</Text>
                      <Text style={styles.dataValue}>{scannedData.data.nomorDO}</Text>
                      {scannedData.data.blokTujuan && (
                        <>
                          <Text style={styles.dataLabel}>Blok Tujuan:</Text>
                          <Text style={styles.dataValue}>{scannedData.data.blokTujuan}</Text>
                        </>
                      )}
                      {scannedData.data.estimasiMuatan && (
                        <>
                          <Text style={styles.dataLabel}>Estimasi Muatan:</Text>
                          <Text style={styles.dataValue}>{scannedData.data.estimasiMuatan} ton</Text>
                        </>
                      )}
                    </>
                  )}

                  {scannedData.type === 'UNKNOWN' && (
                    <>
                      <Text style={styles.dataLabel}>Raw Data:</Text>
                      <Text style={styles.dataValue}>{scannedData.rawValue}</Text>
                    </>
                  )}
                </View>
              )}

              <View style={styles.modalActions}>
                <Button
                  mode="outlined"
                  onPress={handleRescan}
                  style={styles.modalButton}
                >
                  Scan Ulang
                </Button>
                <Button
                  mode="contained"
                  onPress={handleUseScannedData}
                  style={styles.modalButton}
                >
                  Gunakan Data
                </Button>
              </View>
            </Card.Content>
          </Card>
        </Modal>
      </Portal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: 'black',
  },
  centered: {
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f5f5f5',
  },
  permissionCard: {
    margin: 20,
    padding: 20,
  },
  permissionButton: {
    marginTop: 16,
  },
  overlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'transparent',
  },
  header: {
    paddingTop: 40,
    paddingBottom: 16,
    backgroundColor: 'rgba(0,0,0,0.7)',
  },
  headerContent: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
  },
  headerText: {
    flex: 1,
    marginHorizontal: 16,
  },
  headerTitle: {
    color: 'white',
    fontSize: 18,
    fontWeight: 'bold',
  },
  headerSubtitle: {
    color: 'white',
    fontSize: 14,
    opacity: 0.8,
    marginTop: 2,
  },
  scanningArea: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  scanFrame: {
    width: 250,
    height: 250,
    position: 'relative',
  },
  corner: {
    position: 'absolute',
    width: 40,
    height: 40,
    borderColor: '#4CAF50',
    borderWidth: 3,
  },
  topLeft: {
    top: 0,
    left: 0,
    borderBottomColor: 'transparent',
    borderRightColor: 'transparent',
  },
  topRight: {
    top: 0,
    right: 0,
    borderBottomColor: 'transparent',
    borderLeftColor: 'transparent',
  },
  bottomLeft: {
    bottom: 0,
    left: 0,
    borderTopColor: 'transparent',
    borderRightColor: 'transparent',
  },
  bottomRight: {
    bottom: 0,
    right: 0,
    borderTopColor: 'transparent',
    borderLeftColor: 'transparent',
  },
  processingOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.7)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  processingText: {
    color: 'white',
    fontSize: 16,
    fontWeight: 'bold',
  },
  instructionText: {
    color: 'white',
    fontSize: 16,
    textAlign: 'center',
    marginTop: 32,
    paddingHorizontal: 32,
    textShadowColor: 'rgba(0,0,0,0.8)',
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 2,
  },
  bottomControls: {
    padding: 16,
    backgroundColor: 'rgba(0,0,0,0.7)',
    alignItems: 'center',
  },
  manualButton: {
    borderColor: 'white',
  },
  modalContainer: {
    margin: 20,
    backgroundColor: 'white',
    borderRadius: 8,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  modalTitle: {
    marginLeft: 12,
    fontSize: 18,
  },
  scannedDataContainer: {
    backgroundColor: '#f5f5f5',
    padding: 16,
    borderRadius: 8,
    marginBottom: 16,
  },
  dataLabel: {
    fontSize: 14,
    color: '#666',
    marginTop: 8,
  },
  dataValue: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#333',
    marginTop: 2,
  },
  modalActions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
  },
  modalButton: {
    flex: 1,
  },
});