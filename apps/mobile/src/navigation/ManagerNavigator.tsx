import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import Icon from 'react-native-vector-icons/MaterialIcons';

import { ManagerHomeScreen } from '../screens/manager/ManagerHomeScreen';
import { ReportingScreen } from '../screens/manager/ReportingScreen';
import { MonitoringScreen } from '../screens/manager/MonitoringScreen';
import { ProfileScreen } from '../screens/common/ProfileScreen';
import { NotificationScreen } from '../screens/common/NotificationScreen';

const Tab = createBottomTabNavigator();
const Stack = createNativeStackNavigator();

const HomeStack = () => (
  <Stack.Navigator>
    <Stack.Screen 
      name="ManagerHome" 
      component={ManagerHomeScreen}
      options={{ title: 'Dashboard Manager' }}
    />
    <Stack.Screen 
      name="Notification" 
      component={NotificationScreen}
      options={{ title: 'Notifikasi' }}
    />
  </Stack.Navigator>
);

const ReportingStack = () => (
  <Stack.Navigator>
    <Stack.Screen 
      name="Reporting" 
      component={ReportingScreen}
      options={{ title: 'Laporan' }}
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

export const ManagerNavigator = () => (
  <Tab.Navigator
    screenOptions={({ route }) => ({
      tabBarIcon: ({ focused, color, size }) => {
        let iconName: string;

        if (route.name === 'HomeTab') {
          iconName = 'home';
        } else if (route.name === 'ReportingTab') {
          iconName = 'assessment';
        } else if (route.name === 'MonitoringTab') {
          iconName = 'monitor';
        } else if (route.name === 'ProfileTab') {
          iconName = 'person';
        } else {
          iconName = 'circle';
        }

        return <Icon name={iconName} size={size} color={color} />;
      },
      tabBarActiveTintColor: '#7b1fa2',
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
      name="ReportingTab" 
      component={ReportingStack}
      options={{ tabBarLabel: 'Laporan' }}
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