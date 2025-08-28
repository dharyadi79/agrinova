import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import Icon from 'react-native-vector-icons/MaterialIcons';

import { SatpamHomeScreen } from '../screens/satpam/SatpamHomeScreen';
import { GateCheckScreen } from '../screens/satpam/GateCheckScreen';
import { QRScannerScreen } from '../screens/satpam/QRScannerScreen';
import { HistoryGateScreen } from '../screens/satpam/HistoryGateScreen';
import { ProfileScreen } from '../screens/common/ProfileScreen';
import { NotificationScreen } from '../screens/common/NotificationScreen';

const Tab = createBottomTabNavigator();
const Stack = createNativeStackNavigator();

const HomeStack = () => (
  <Stack.Navigator>
    <Stack.Screen 
      name="SatpamHome" 
      component={SatpamHomeScreen}
      options={{ title: 'Dashboard Satpam' }}
    />
    <Stack.Screen 
      name="GateCheck" 
      component={GateCheckScreen}
      options={{ title: 'Gate Check' }}
    />
    <Stack.Screen 
      name="QRScanner" 
      component={QRScannerScreen}
      options={{ title: 'Scan QR Code' }}
    />
    <Stack.Screen 
      name="Notification" 
      component={NotificationScreen}
      options={{ title: 'Notifikasi' }}
    />
  </Stack.Navigator>
);

const HistoryStack = () => (
  <Stack.Navigator>
    <Stack.Screen 
      name="HistoryGate" 
      component={HistoryGateScreen}
      options={{ title: 'Riwayat Gate Check' }}
    />
  </Stack.Navigator>
);

const ProfileStack = () => (
  <Stack.Navigator>
    <Stack.Screen 
      name="Profile" 
      component={ProfileScreen}
      options={{ title: 'Profil' }}
    />
  </Stack.Navigator>
);

export const SatpamNavigator = () => (
  <Tab.Navigator
    screenOptions={({ route }) => ({
      tabBarIcon: ({ focused, color, size }) => {
        let iconName: string;

        if (route.name === 'HomeTab') {
          iconName = 'home';
        } else if (route.name === 'HistoryTab') {
          iconName = 'history';
        } else if (route.name === 'ProfileTab') {
          iconName = 'person';
        } else {
          iconName = 'circle';
        }

        return <Icon name={iconName} size={size} color={color} />;
      },
      tabBarActiveTintColor: '#f57c00',
      tabBarInactiveTintColor: 'gray',
      headerShown: false,
    })}
  >
    <Tab.Screen 
      name="HomeTab" 
      component={HomeStack}
      options={{ tabBarLabel: 'Home' }}
    />
    <Tab.Screen 
      name="HistoryTab" 
      component={HistoryStack}
      options={{ tabBarLabel: 'Riwayat' }}
    />
    <Tab.Screen 
      name="ProfileTab" 
      component={ProfileStack}
      options={{ tabBarLabel: 'Profil' }}
    />
  </Tab.Navigator>
);