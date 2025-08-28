import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  Animated,
  TouchableOpacity,
} from 'react-native';
import { useTheme } from 'react-native-paper';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { useSyncStore } from '../../store/syncStore';

export const SyncStatusIndicator: React.FC = () => {
  const theme = useTheme();
  const { isSyncing, pendingUploadCount, lastSyncTime, syncError } = useSyncStore();
  const [spinValue] = React.useState(new Animated.Value(0));
  const [slideAnim] = React.useState(new Animated.Value(100));

  // Rotate animation for sync spinner
  React.useEffect(() => {
    if (isSyncing) {
      const startRotation = () => {
        spinValue.setValue(0);
        Animated.timing(spinValue, {
          toValue: 1,
          duration: 1000,
          useNativeDriver: true,
        }).start(() => {
          if (isSyncing) {
            startRotation();
          }
        });
      };
      startRotation();
    }
  }, [isSyncing, spinValue]);

  // Show/hide animation
  React.useEffect(() => {
    const shouldShow = isSyncing || pendingUploadCount > 0 || syncError;
    
    Animated.spring(slideAnim, {
      toValue: shouldShow ? 0 : 100,
      useNativeDriver: true,
      tension: 100,
      friction: 8,
    }).start();
  }, [isSyncing, pendingUploadCount, syncError, slideAnim]);

  const spin = spinValue.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg'],
  });

  const getStatusColor = () => {
    if (syncError) return theme.colors.error;
    if (isSyncing) return theme.colors.primary;
    if (pendingUploadCount > 0) return theme.colors.secondary;
    return theme.colors.outline;
  };

  const getStatusText = () => {
    if (syncError) return 'Sync failed';
    if (isSyncing) return 'Syncing...';
    if (pendingUploadCount > 0) return `${pendingUploadCount} pending`;
    return 'All synced';
  };

  const getStatusIcon = () => {
    if (syncError) return 'error';
    if (isSyncing) return 'sync';
    if (pendingUploadCount > 0) return 'upload';
    return 'check-circle';
  };

  return (
    <Animated.View
      style={[
        styles.container,
        {
          backgroundColor: theme.colors.surface,
          borderColor: theme.colors.outline,
          transform: [{ translateY: slideAnim }],
        },
      ]}
    >
      <TouchableOpacity
        style={styles.content}
        onPress={() => {
          // Handle sync status tap - could show sync details modal
          console.log('Sync status tapped');
        }}
        activeOpacity={0.7}
      >
        <Animated.View
          style={[
            styles.iconContainer,
            isSyncing && { transform: [{ rotate: spin }] },
          ]}
        >
          <Icon
            name={getStatusIcon()}
            size={16}
            color={getStatusColor()}
          />
        </Animated.View>
        
        <Text style={[styles.statusText, { color: getStatusColor() }]}>
          {getStatusText()}
        </Text>
        
        {lastSyncTime && !isSyncing && (
          <Text style={[styles.timeText, { color: theme.colors.outline }]}>
            {formatSyncTime(lastSyncTime)}
          </Text>
        )}
      </TouchableOpacity>
    </Animated.View>
  );
};

const formatSyncTime = (time: Date): string => {
  const now = new Date();
  const diffInMinutes = Math.floor((now.getTime() - time.getTime()) / (1000 * 60));
  
  if (diffInMinutes < 1) return 'Just now';
  if (diffInMinutes === 1) return '1 min ago';
  if (diffInMinutes < 60) return `${diffInMinutes} mins ago`;
  
  const diffInHours = Math.floor(diffInMinutes / 60);
  if (diffInHours === 1) return '1 hour ago';
  if (diffInHours < 24) return `${diffInHours} hours ago`;
  
  return time.toLocaleDateString();
};

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    bottom: 16,
    right: 16,
    borderRadius: 8,
    borderWidth: 1,
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 1,
    },
    shadowOpacity: 0.22,
    shadowRadius: 2.22,
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    minWidth: 120,
  },
  iconContainer: {
    marginRight: 8,
  },
  statusText: {
    fontSize: 12,
    fontWeight: '500',
    flex: 1,
  },
  timeText: {
    fontSize: 10,
    marginLeft: 8,
  },
});