import { Platform } from 'react-native';

export const firebaseConfig = {
  // These should be replaced with actual Firebase project config
  // For development, you can use the example values below
  apiKey: Platform.select({
    ios: "AIzaSyExample-iOS-Key-Replace-With-Actual",
    android: "AIzaSyExample-Android-Key-Replace-With-Actual",
    default: "AIzaSyExample-Default-Key-Replace-With-Actual"
  }),
  authDomain: "agrinova-project.firebaseapp.com",
  projectId: "agrinova-project", 
  storageBucket: "agrinova-project.appspot.com",
  messagingSenderId: "123456789000",
  appId: Platform.select({
    ios: "1:123456789000:ios:example-replace-with-actual",
    android: "1:123456789000:android:example-replace-with-actual",
    default: "1:123456789000:web:example-replace-with-actual"
  }),
  measurementId: "G-EXAMPLE123"
};

// Notification topics for different user roles
export const NOTIFICATION_TOPICS = {
  MANDOR: 'mandor-notifications',
  ASISTEN: 'asisten-notifications', 
  SATPAM: 'satpam-notifications',
  MANAGER: 'manager-notifications',
  AREA_MANAGER: 'area-manager-notifications',
  ALL_USERS: 'all-users-notifications'
};

// Notification types for different actions
export const NOTIFICATION_TYPES = {
  PANEN_SUBMITTED: 'PANEN_SUBMITTED',
  PANEN_APPROVED: 'PANEN_APPROVED',
  PANEN_REJECTED: 'PANEN_REJECTED',
  GATE_CHECK_ENTERED: 'GATE_CHECK_ENTERED',
  GATE_CHECK_EXITED: 'GATE_CHECK_EXITED',
  GATE_CHECK_ALERT: 'GATE_CHECK_ALERT',
  SYNC_COMPLETE: 'SYNC_COMPLETE',
  SYNC_ERROR: 'SYNC_ERROR',
  SYSTEM_MAINTENANCE: 'SYSTEM_MAINTENANCE'
};

// Deep linking URL schemes
export const DEEP_LINK_SCHEMES = {
  PANEN_DETAIL: 'agrinova://panen/',
  APPROVAL_DETAIL: 'agrinova://approval/',
  GATE_CHECK_DETAIL: 'agrinova://gatecheck/',
  PROFILE: 'agrinova://profile',
  SETTINGS: 'agrinova://settings'
};