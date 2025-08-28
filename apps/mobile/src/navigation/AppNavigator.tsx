import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import Icon from 'react-native-vector-icons/MaterialIcons';

import { useAuthStore } from '../store/authStore';
import { LoginScreen } from '../screens/auth/LoginScreen';
import { MandorNavigator } from './MandorNavigator';
import { AsistenNavigator } from './AsistenNavigator';
import { SatpamNavigator } from './SatpamNavigator';
import { ManagerNavigator } from './ManagerNavigator';

const Stack = createNativeStackNavigator();
const Tab = createBottomTabNavigator();

const MainTabNavigator = () => {
  const { user } = useAuthStore();

  if (!user) return null;

  switch (user.role) {
    case 'MANDOR':
      return <MandorNavigator />;
    case 'ASISTEN':
      return <AsistenNavigator />;
    case 'SATPAM':
      return <SatpamNavigator />;
    case 'MANAGER':
    case 'AREA_MANAGER':
      return <ManagerNavigator />;
    default:
      return null;
  }
};

export const AppNavigator = () => {
  const { isAuthenticated, isLoading } = useAuthStore();

  if (isLoading) {
    return null; // You can add a loading screen here
  }

  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      {isAuthenticated ? (
        <Stack.Screen name="Main" component={MainTabNavigator} />
      ) : (
        <Stack.Screen name="Login" component={LoginScreen} />
      )}
    </Stack.Navigator>
  );
};