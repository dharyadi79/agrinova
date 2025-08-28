import React from 'react';
import {
  View,
  StyleSheet,
  ActivityIndicator,
  Text,
  TouchableOpacity,
} from 'react-native';
import { useTheme, Button } from 'react-native-paper';
import Icon from 'react-native-vector-icons/MaterialIcons';

interface LoadingScreenProps {
  message?: string;
  error?: string;
  onRetry?: () => void;
}

export const LoadingScreen: React.FC<LoadingScreenProps> = ({
  message = 'Loading...',
  error,
  onRetry,
}) => {
  const theme = useTheme();

  return (
    <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
      <View style={styles.content}>
        {error ? (
          <>
            <Icon
              name="error-outline"
              size={64}
              color={theme.colors.error}
              style={styles.icon}
            />
            <Text style={[styles.errorTitle, { color: theme.colors.error }]}>
              Oops! Something went wrong
            </Text>
            <Text style={[styles.errorMessage, { color: theme.colors.onSurface }]}>
              {error}
            </Text>
            {onRetry && (
              <Button
                mode="contained"
                onPress={onRetry}
                style={styles.retryButton}
                icon="refresh"
              >
                Retry
              </Button>
            )}
          </>
        ) : (
          <>
            <ActivityIndicator
              size="large"
              color={theme.colors.primary}
              style={styles.spinner}
            />
            <Text style={[styles.message, { color: theme.colors.onSurface }]}>
              {message}
            </Text>
          </>
        )}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  content: {
    alignItems: 'center',
    paddingHorizontal: 32,
  },
  spinner: {
    marginBottom: 16,
  },
  icon: {
    marginBottom: 16,
  },
  message: {
    fontSize: 16,
    textAlign: 'center',
    lineHeight: 24,
  },
  errorTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    marginBottom: 8,
    textAlign: 'center',
  },
  errorMessage: {
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 24,
  },
  retryButton: {
    marginTop: 8,
  },
});