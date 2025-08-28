import React, { useState, useEffect } from 'react';
import {
  SafeAreaView,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { PaperProvider, DefaultTheme } from 'react-native-paper';
import AsyncStorage from '@react-native-async-storage/async-storage';

const Tab = createBottomTabNavigator();

// Agrinova Theme
const agrinovaTheme = {
  ...DefaultTheme,
  colors: {
    ...DefaultTheme.colors,
    primary: '#4CAF50',
    secondary: '#2196F3',
    surface: '#ffffff',
    background: '#f5f5f5',
  },
};

// Home Screen
const HomeScreen = () => {
  const [userRole, setUserRole] = useState<string | null>(null);

  useEffect(() => {
    loadUserRole();
  }, []);

  const loadUserRole = async () => {
    try {
      const role = await AsyncStorage.getItem('userRole');
      setUserRole(role || 'guest');
    } catch (error) {
      console.log('Failed to load user role:', error);
      setUserRole('guest');
    }
  };

  const selectRole = async (role: string) => {
    try {
      await AsyncStorage.setItem('userRole', role);
      setUserRole(role);
      Alert.alert('Role Selected', `Welcome ${role}! You can now access ${role} features.`);
    } catch (error) {
      Alert.alert('Error', 'Failed to save role selection');
    }
  };

  if (!userRole) {
    return (
      <View style={[styles.container, styles.centered]}>
        <ActivityIndicator size="large" color="#4CAF50" />
        <Text style={styles.loadingText}>Loading Agrinova...</Text>
      </View>
    );
  }

  return (
    <ScrollView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>🌾 Agrinova Mobile</Text>
        <Text style={styles.subtitle}>Palm Oil Plantation Management</Text>
        {userRole !== 'guest' && (
          <Text style={styles.roleText}>Current Role: {userRole.toUpperCase()}</Text>
        )}
      </View>

      {userRole === 'guest' ? (
        <View style={styles.roleSelection}>
          <Text style={styles.sectionTitle}>Select Your Role:</Text>
          
          <TouchableOpacity 
            style={[styles.roleButton, styles.mandorButton]}
            onPress={() => selectRole('mandor')}
          >
            <Text style={styles.roleButtonText}>👨‍🌾 Mandor</Text>
            <Text style={styles.roleDescription}>Field Supervisor - Input harvest data</Text>
          </TouchableOpacity>

          <TouchableOpacity 
            style={[styles.roleButton, styles.asistenButton]}
            onPress={() => selectRole('asisten')}
          >
            <Text style={styles.roleButtonText}>✅ Asisten</Text>
            <Text style={styles.roleDescription}>Field Assistant - Approval workflow</Text>
          </TouchableOpacity>

          <TouchableOpacity 
            style={[styles.roleButton, styles.satpamButton]}
            onPress={() => selectRole('satpam')}
          >
            <Text style={styles.roleButtonText}>🚛 Satpam</Text>
            <Text style={styles.roleDescription}>Security Guard - Gate check</Text>
          </TouchableOpacity>

          <TouchableOpacity 
            style={[styles.roleButton, styles.managerButton]}
            onPress={() => selectRole('manager')}
          >
            <Text style={styles.roleButtonText}>📊 Manager</Text>
            <Text style={styles.roleDescription}>Manager - Monitoring dashboard</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <View style={styles.dashboard}>
          <Text style={styles.sectionTitle}>{userRole.toUpperCase()} Dashboard</Text>
          
          <View style={styles.featureGrid}>
            <TouchableOpacity 
              style={styles.featureCard}
              onPress={() => Alert.alert('Feature', `${userRole} main feature coming soon!`)}
            >
              <Text style={styles.featureIcon}>🎯</Text>
              <Text style={styles.featureTitle}>Main Task</Text>
            </TouchableOpacity>

            <TouchableOpacity 
              style={styles.featureCard}
              onPress={() => Alert.alert('History', `${userRole} history coming soon!`)}
            >
              <Text style={styles.featureIcon}>📝</Text>
              <Text style={styles.featureTitle}>History</Text>
            </TouchableOpacity>

            <TouchableOpacity 
              style={styles.featureCard}
              onPress={() => Alert.alert('Reports', `${userRole} reports coming soon!`)}
            >
              <Text style={styles.featureIcon}>📊</Text>
              <Text style={styles.featureTitle}>Reports</Text>
            </TouchableOpacity>

            <TouchableOpacity 
              style={styles.featureCard}
              onPress={() => Alert.alert('Settings', 'Settings coming soon!')}
            >
              <Text style={styles.featureIcon}>⚙️</Text>
              <Text style={styles.featureTitle}>Settings</Text>
            </TouchableOpacity>
          </View>

          <TouchableOpacity 
            style={styles.logoutButton}
            onPress={() => selectRole('guest')}
          >
            <Text style={styles.logoutText}>Switch Role</Text>
          </TouchableOpacity>
        </View>
      )}

      <View style={styles.footer}>
        <Text style={styles.footerTitle}>Key Features:</Text>
        <Text style={styles.footerText}>• 📱 Offline-first SQLite architecture</Text>
        <Text style={styles.footerText}>• 🔄 Auto-sync when online</Text>
        <Text style={styles.footerText}>• 🔔 Real-time notifications</Text>
        <Text style={styles.footerText}>• 🎯 Role-based access control</Text>
        <Text style={styles.footerText}>• 📊 Domain-driven design</Text>
      </View>
    </ScrollView>
  );
};

// Profile Screen
const ProfileScreen = () => {
  const [userRole, setUserRole] = useState<string>('guest');

  useEffect(() => {
    loadUserRole();
  }, []);

  const loadUserRole = async () => {
    try {
      const role = await AsyncStorage.getItem('userRole');
      setUserRole(role || 'guest');
    } catch (error) {
      console.log('Failed to load user role:', error);
    }
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>👤 Profile</Text>
      <View style={styles.profileCard}>
        <Text style={styles.profileLabel}>Current Role:</Text>
        <Text style={styles.profileValue}>{userRole.toUpperCase()}</Text>
        
        <Text style={styles.profileLabel}>App Version:</Text>
        <Text style={styles.profileValue}>1.0.0</Text>
        
        <Text style={styles.profileLabel}>Status:</Text>
        <Text style={[styles.profileValue, { color: '#4CAF50' }]}>Online</Text>
      </View>
    </View>
  );
};

// About Screen
const AboutScreen = () => {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>ℹ️ About Agrinova</Text>
      <View style={styles.aboutCard}>
        <Text style={styles.aboutText}>
          Agrinova is a comprehensive palm oil plantation management system 
          designed for offline-first operations with automatic synchronization.
        </Text>
        <Text style={styles.aboutText}>
          Built with React Native and following Domain-Driven Design principles 
          for scalable and maintainable architecture.
        </Text>
      </View>
    </View>
  );
};

// Main App Component
const App: React.FC = () => {
  return (
    <PaperProvider theme={agrinovaTheme}>
      <NavigationContainer>
        <StatusBar barStyle="light-content" backgroundColor="#4CAF50" />
        <Tab.Navigator
          screenOptions={{
            tabBarActiveTintColor: '#4CAF50',
            tabBarInactiveTintColor: '#666',
            headerStyle: { backgroundColor: '#4CAF50' },
            headerTintColor: '#fff',
          }}
        >
          <Tab.Screen 
            name="Home" 
            component={HomeScreen}
            options={{
              title: 'Home',
              tabBarIcon: () => <Text style={{ fontSize: 20 }}>🏠</Text>,
            }}
          />
          <Tab.Screen 
            name="Profile" 
            component={ProfileScreen}
            options={{
              title: 'Profile',
              tabBarIcon: () => <Text style={{ fontSize: 20 }}>👤</Text>,
            }}
          />
          <Tab.Screen 
            name="About" 
            component={AboutScreen}
            options={{
              title: 'About',
              tabBarIcon: () => <Text style={{ fontSize: 20 }}>ℹ️</Text>,
            }}
          />
        </Tab.Navigator>
      </NavigationContainer>
    </PaperProvider>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  centered: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  header: {
    padding: 20,
    alignItems: 'center',
    backgroundColor: '#fff',
    marginBottom: 20,
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 5,
  },
  subtitle: {
    fontSize: 14,
    color: '#666',
    marginBottom: 10,
  },
  roleText: {
    fontSize: 16,
    color: '#4CAF50',
    fontWeight: 'bold',
  },
  loadingText: {
    marginTop: 10,
    fontSize: 16,
    color: '#666',
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 15,
    textAlign: 'center',
    color: '#333',
  },
  roleSelection: {
    padding: 20,
  },
  roleButton: {
    padding: 15,
    borderRadius: 10,
    marginBottom: 15,
    alignItems: 'center',
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
  },
  mandorButton: { backgroundColor: '#4CAF50' },
  asistenButton: { backgroundColor: '#2196F3' },
  satpamButton: { backgroundColor: '#FF9800' },
  managerButton: { backgroundColor: '#9C27B0' },
  roleButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: 'bold',
    marginBottom: 5,
  },
  roleDescription: {
    color: 'white',
    fontSize: 12,
    opacity: 0.9,
    textAlign: 'center',
  },
  dashboard: {
    padding: 20,
  },
  featureGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    marginBottom: 20,
  },
  featureCard: {
    width: '47%',
    backgroundColor: '#fff',
    padding: 20,
    borderRadius: 10,
    alignItems: 'center',
    marginBottom: 15,
    elevation: 2,
  },
  featureIcon: {
    fontSize: 30,
    marginBottom: 10,
  },
  featureTitle: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#333',
  },
  logoutButton: {
    backgroundColor: '#666',
    padding: 15,
    borderRadius: 10,
    alignItems: 'center',
  },
  logoutText: {
    color: 'white',
    fontSize: 16,
    fontWeight: 'bold',
  },
  footer: {
    padding: 20,
    backgroundColor: '#fff',
    marginTop: 20,
  },
  footerTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    marginBottom: 10,
    color: '#333',
  },
  footerText: {
    fontSize: 14,
    color: '#666',
    marginBottom: 5,
    lineHeight: 20,
  },
  profileCard: {
    backgroundColor: '#fff',
    margin: 20,
    padding: 20,
    borderRadius: 10,
    elevation: 2,
  },
  profileLabel: {
    fontSize: 14,
    color: '#666',
    marginBottom: 5,
  },
  profileValue: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 15,
  },
  aboutCard: {
    backgroundColor: '#fff',
    margin: 20,
    padding: 20,
    borderRadius: 10,
    elevation: 2,
  },
  aboutText: {
    fontSize: 14,
    color: '#666',
    lineHeight: 20,
    marginBottom: 15,
  },
});

export default App;