import React from 'react';
import {
  SafeAreaView,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  useColorScheme,
  View,
  TouchableOpacity,
  Alert,
} from 'react-native';

const App = () => {
  const isDarkMode = useColorScheme() === 'dark';

  const backgroundStyle = {
    backgroundColor: isDarkMode ? '#1a1a1a' : '#f0f0f0',
    flex: 1,
  };

  const showAlert = (title: string) => {
    Alert.alert('Agrinova Mobile', `${title} feature will be implemented soon!`);
  };

  return (
    <SafeAreaView style={backgroundStyle}>
      <StatusBar
        barStyle={isDarkMode ? 'light-content' : 'dark-content'}
        backgroundColor={backgroundStyle.backgroundColor}
      />
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        style={backgroundStyle}>
        <View style={styles.container}>
          <Text style={[styles.title, {color: isDarkMode ? '#fff' : '#333'}]}>
            🌾 Agrinova Mobile
          </Text>
          <Text style={[styles.subtitle, {color: isDarkMode ? '#ccc' : '#666'}]}>
            Palm Oil Plantation Management System
          </Text>

          <View style={styles.buttonContainer}>
            <TouchableOpacity 
              style={[styles.button, styles.mandorButton]}
              onPress={() => showAlert('Mandor')}
            >
              <Text style={styles.buttonText}>👨‍🌾 Mandor</Text>
              <Text style={styles.buttonSubtext}>Input Harvest Data</Text>
            </TouchableOpacity>

            <TouchableOpacity 
              style={[styles.button, styles.asistenButton]}
              onPress={() => showAlert('Asisten')}
            >
              <Text style={styles.buttonText}>✅ Asisten</Text>
              <Text style={styles.buttonSubtext}>Approval Workflow</Text>
            </TouchableOpacity>

            <TouchableOpacity 
              style={[styles.button, styles.satpamButton]}
              onPress={() => showAlert('Satpam')}
            >
              <Text style={styles.buttonText}>🚛 Satpam</Text>
              <Text style={styles.buttonSubtext}>Gate Check</Text>
            </TouchableOpacity>

            <TouchableOpacity 
              style={[styles.button, styles.managerButton]}
              onPress={() => showAlert('Manager')}
            >
              <Text style={styles.buttonText}>📊 Manager</Text>
              <Text style={styles.buttonSubtext}>Monitoring Dashboard</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.featuresContainer}>
            <Text style={[styles.featuresTitle, {color: isDarkMode ? '#fff' : '#333'}]}>
              Key Features:
            </Text>
            <Text style={[styles.featureItem, {color: isDarkMode ? '#ccc' : '#666'}]}>
              • 📱 Offline-first architecture with SQLite
            </Text>
            <Text style={[styles.featureItem, {color: isDarkMode ? '#ccc' : '#666'}]}>
              • 🔄 Auto-sync when online
            </Text>
            <Text style={[styles.featureItem, {color: isDarkMode ? '#ccc' : '#666'}]}>
              • 🔔 Real-time notifications
            </Text>
            <Text style={[styles.featureItem, {color: isDarkMode ? '#ccc' : '#666'}]}>
              • 📊 Domain-driven architecture
            </Text>
            <Text style={[styles.featureItem, {color: isDarkMode ? '#ccc' : '#666'}]}>
              • 🎯 Role-based access control
            </Text>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 20,
    alignItems: 'center',
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    marginTop: 20,
    marginBottom: 8,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 16,
    marginBottom: 30,
    textAlign: 'center',
  },
  buttonContainer: {
    width: '100%',
    marginBottom: 30,
  },
  button: {
    padding: 15,
    borderRadius: 10,
    marginBottom: 15,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
    elevation: 5,
  },
  mandorButton: {
    backgroundColor: '#4CAF50',
  },
  asistenButton: {
    backgroundColor: '#2196F3',
  },
  satpamButton: {
    backgroundColor: '#FF9800',
  },
  managerButton: {
    backgroundColor: '#9C27B0',
  },
  buttonText: {
    color: 'white',
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 5,
  },
  buttonSubtext: {
    color: 'white',
    fontSize: 14,
    opacity: 0.9,
  },
  featuresContainer: {
    width: '100%',
    backgroundColor: 'rgba(0,0,0,0.05)',
    borderRadius: 10,
    padding: 15,
  },
  featuresTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 10,
  },
  featureItem: {
    fontSize: 14,
    marginBottom: 5,
    lineHeight: 20,
  },
});

export default App;