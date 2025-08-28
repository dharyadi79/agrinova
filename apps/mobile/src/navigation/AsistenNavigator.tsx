import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import Icon from 'react-native-vector-icons/MaterialIcons';

import { AsistenHomeScreen } from '../screens/asisten/AsistenHomeScreen';
import { ApprovalPanenScreen } from '../screens/asisten/ApprovalPanenScreen';
import { MonitoringScreen } from '../screens/asisten/MonitoringScreen';
import { ProfileScreen } from '../screens/common/ProfileScreen';
import { NotificationScreen } from '../screens/common/NotificationScreen';

const Tab = createBottomTabNavigator();
const Stack = createNativeStackNavigator();

const HomeStack = () => (
  <Stack.Navigator>
    <Stack.Screen 
      name="AsistenHome" 
      component={AsistenHomeScreen}
      options={{ title: 'Dashboard Asisten' }}
    />
    <Stack.Screen 
      name="Notification" 
      component={NotificationScreen}
      options={{ title: 'Notifikasi' }}
    />
  </Stack.Navigator>
);

const ApprovalStack = () => (
  <Stack.Navigator>
    <Stack.Screen 
      name="ApprovalPanen" 
      component={ApprovalPanenScreen}
      options={{ title: 'Approval Panen' }}
    />
  </Stack.Navigator>
);

const MonitoringStack = () => (
  <Stack.Navigator>
    <Stack.Screen 
      name="Monitoring" 
      component={MonitoringScreen}
      options={{ title: 'Monitoring' }}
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

export const AsistenNavigator = () => (
  <Tab.Navigator
    screenOptions={({ route }) => ({
      tabBarIcon: ({ focused, color, size }) => {
        let iconName: string;

        if (route.name === 'HomeTab') {
          iconName = 'home';
        } else if (route.name === 'ApprovalTab') {
          iconName = 'check-circle';
        } else if (route.name === 'MonitoringTab') {
          iconName = 'monitor';
        } else if (route.name === 'ProfileTab') {
          iconName = 'person';
        } else {
          iconName = 'circle';
        }

        return <Icon name={iconName} size={size} color={color} />;
      },
      tabBarActiveTintColor: '#1976d2',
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
      name="ApprovalTab" 
      component={ApprovalStack}
      options={{ tabBarLabel: 'Approval' }}
    />
    <Tab.Screen 
      name="MonitoringTab" 
      component={MonitoringStack}
      options={{ tabBarLabel: 'Monitor' }}
    />
    <Tab.Screen 
      name="ProfileTab" 
      component={ProfileStack}
      options={{ tabBarLabel: 'Profil' }}
    />
  </Tab.Navigator>
);