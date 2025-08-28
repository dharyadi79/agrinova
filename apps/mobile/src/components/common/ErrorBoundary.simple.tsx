import React from 'react';
import { View, Text } from 'react-native';

interface Props {
  children: React.ReactNode;
}

export const ErrorBoundary: React.FC<Props> = ({ children }) => {
  return <>{children}</>;
};