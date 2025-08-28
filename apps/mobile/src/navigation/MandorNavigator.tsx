import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import Icon from 'react-native-vector-icons/MaterialIcons';

import { MandorHomeScreen } from '../screens/mandor/MandorHomeScreen';
import { InputPanenScreen } from '../screens/mandor/InputPanenScreen';
import { HistoryPanenScreen } from '../screens/mandor/HistoryPanenScreen';
import { ProfileScreen } from '../screens/common/ProfileScreen';
import { NotificationScreen } from '../screens/common/NotificationScreen';

const Tab = createBottomTabNavigator();
const Stack = createNativeStackNavigator();

const HomeStack = () => (
  <Stack.Navigator>
    <Stack.Screen 
      name="MandorHome" 
      component={MandorHomeScreen}
      options={{ title: 'Dashboard Mandor' }}
    />
    <Stack.Screen 
      name="InputPanen" 
      component={InputPanenScreen}
      options={{ title: 'Input Panen' }}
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
      name="HistoryPanen" 
      component={HistoryPanenScreen}
      options={{ title: 'Riwayat Panen' }}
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

export const MandorNavigator = () => (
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
      tabBarActiveTintColor: '#2e7d32',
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