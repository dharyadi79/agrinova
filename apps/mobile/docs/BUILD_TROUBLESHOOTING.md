# Agrinova Mobile Build & Deployment Troubleshooting Guide

This guide covers common issues and solutions for building and deploying the Agrinova mobile application.

## Table of Contents

1. [Environment Setup Issues](#environment-setup-issues)
2. [Build Failures](#build-failures)
3. [Device Connection Problems](#device-connection-problems)
4. [Installation Issues](#installation-issues)
5. [Runtime Problems](#runtime-problems)
6. [Offline-First Architecture Issues](#offline-first-architecture-issues)
7. [Performance Problems](#performance-problems)
8. [OTA Update Issues](#ota-update-issues)
9. [Security and Signing Issues](#security-and-signing-issues)
10. [Platform-Specific Issues](#platform-specific-issues)

## Environment Setup Issues

### Node.js and npm Issues

**Problem**: Node version mismatch or npm installation failures
```bash
Error: Node.js version 14.x is not supported
```

**Solution**:
1. Install Node.js 18.x or higher:
   ```bash
   # Using nvm (recommended)
   nvm install 18
   nvm use 18
   
   # Or download from nodejs.org
   ```

2. Clear npm cache:
   ```bash
   npm cache clean --force
   rm -rf node_modules package-lock.json
   npm install
   ```

### Android SDK Issues

**Problem**: ANDROID_HOME not set or SDK not found
```bash
Error: Android SDK not found
```

**Solution**:
1. Install Android Studio
2. Set environment variables:
   ```bash
   # Add to ~/.bashrc or ~/.zshrc
   export ANDROID_HOME=$HOME/Android/Sdk
   export PATH=$PATH:$ANDROID_HOME/emulator
   export PATH=$PATH:$ANDROID_HOME/tools
   export PATH=$PATH:$ANDROID_HOME/tools/bin
   export PATH=$PATH:$ANDROID_HOME/platform-tools
   ```

3. Restart terminal and verify:
   ```bash
   echo $ANDROID_HOME
   adb --version
   ```

### Expo/EAS CLI Issues

**Problem**: EAS CLI not authenticated or outdated
```bash
Error: Not logged in to Expo
```

**Solution**:
1. Install/update EAS CLI:
   ```bash
   npm install -g @expo/eas-cli
   ```

2. Login to Expo:
   ```bash
   eas login
   ```

3. Verify project configuration:
   ```bash
   eas build:configure
   ```

## Build Failures

### Metro Bundle Errors

**Problem**: Metro bundler fails or runs out of memory
```bash
Error: JavaScript heap out of memory
```

**Solution**:
1. Increase Node.js heap size:
   ```bash
   export NODE_OPTIONS="--max_old_space_size=8192"
   ```

2. Clear Metro cache:
   ```bash
   npx expo r -c
   # or
   npm run clean:cache
   ```

3. Reset Metro completely:
   ```bash
   npm run clean:all
   ```

### TypeScript Compilation Errors

**Problem**: Type checking failures
```bash
Error: Cannot find module '@types/react-native'
```

**Solution**:
1. Install missing type definitions:
   ```bash
   npm install --save-dev @types/react-native @types/react
   ```

2. Update tsconfig.json:
   ```json
   {
     "compilerOptions": {
       "skipLibCheck": true,
       "strict": false
     }
   }
   ```

3. Run type check separately:
   ```bash
   npm run type-check
   ```

### Gradle Build Failures (Android)

**Problem**: Gradle build fails
```bash
Error: Could not resolve all files for configuration ':app:debugRuntimeClasspath'
```

**Solution**:
1. Clean Gradle cache:
   ```bash
   cd android
   ./gradlew clean
   cd ..
   ```

2. Update Gradle wrapper:
   ```bash
   cd android
   ./gradlew wrapper --gradle-version=8.0
   ```

3. Sync project dependencies:
   ```bash
   npx expo install --fix
   ```

### Xcode Build Failures (iOS)

**Problem**: Xcode build fails
```bash
Error: Command PhaseScriptExecution failed with a nonzero exit code
```

**Solution**:
1. Clean iOS build:
   ```bash
   cd ios
   rm -rf build/
   pod deintegrate
   pod install
   cd ..
   ```

2. Update Xcode command line tools:
   ```bash
   sudo xcode-select --install
   ```

3. Fix CocoaPods issues:
   ```bash
   sudo gem install cocoapods
   pod repo update
   ```

## Device Connection Problems

### ADB Device Not Detected

**Problem**: Device not showing in `adb devices`
```bash
$ adb devices
List of devices attached
# No devices listed
```

**Solution**:
1. Enable USB Debugging:
   - Go to Settings > About Phone
   - Tap Build Number 7 times
   - Go to Developer Options
   - Enable USB Debugging

2. Check USB connection:
   ```bash
   # Try different USB ports
   # Use data cable, not charge-only cable
   # Enable File Transfer mode on device
   ```

3. Restart ADB server:
   ```bash
   adb kill-server
   adb start-server
   adb devices
   ```

### Device Unauthorized

**Problem**: Device shows as "unauthorized"
```bash
$ adb devices
List of devices attached
ABCD1234    unauthorized
```

**Solution**:
1. Check device screen for authorization dialog
2. Accept "Allow USB debugging" and check "Always allow"
3. If dialog doesn't appear:
   ```bash
   adb kill-server
   adb start-server
   ```

### WiFi ADB Connection Issues

**Problem**: Cannot connect via WiFi
```bash
Error: cannot connect to 192.168.1.100:5555
```

**Solution**:
1. Ensure device and computer are on same network
2. Enable TCP/IP mode first via USB:
   ```bash
   adb tcpip 5555
   adb connect <device_ip>:5555
   ```

3. Check firewall settings:
   ```bash
   # Allow port 5555 in firewall
   ```

## Installation Issues

### APK Installation Failures

**Problem**: APK won't install
```bash
Error: INSTALL_FAILED_INSUFFICIENT_STORAGE
```

**Solution**:
1. Free up device storage
2. Enable "Install unknown apps" in device settings
3. Uninstall previous version:
   ```bash
   adb uninstall com.agrinova.mobile.dev
   ```

### Permission Denied Errors

**Problem**: App crashes due to missing permissions
```bash
Error: Permission denied: camera
```

**Solution**:
1. Grant permissions manually in device settings
2. Or use deployment script:
   ```bash
   npm run device:setup
   ```

3. Check app.json permissions configuration

### Version Conflicts

**Problem**: Cannot install due to version conflicts
```bash
Error: INSTALL_FAILED_VERSION_DOWNGRADE
```

**Solution**:
1. Uninstall existing app:
   ```bash
   adb uninstall com.agrinova.mobile
   ```

2. Or increment version in app.json:
   ```json
   {
     "expo": {
       "version": "1.0.1",
       "android": {
         "versionCode": 2
       }
     }
   }
   ```

## Runtime Problems

### App Crashes on Launch

**Problem**: App crashes immediately after launch

**Solution**:
1. Check device logs:
   ```bash
   adb logcat | grep -i agrinova
   ```

2. Common fixes:
   ```bash
   # Clear app data
   adb shell pm clear com.agrinova.mobile.dev
   
   # Restart app
   adb shell am start -n com.agrinova.mobile.dev/.MainActivity
   ```

### JavaScript Bundle Loading Issues

**Problem**: Red screen with bundle loading errors

**Solution**:
1. Ensure Metro server is running:
   ```bash
   npm start
   ```

2. Check device can reach Metro server:
   ```bash
   adb reverse tcp:8081 tcp:8081
   ```

3. Reset Metro cache:
   ```bash
   npm run clean:cache
   ```

### Network Connection Issues

**Problem**: API calls failing in development

**Solution**:
1. Check development server is running
2. Use device's IP address instead of localhost
3. Add network security config (Android):
   ```xml
   <!-- android/app/src/main/res/xml/network_security_config.xml -->
   <network-security-config>
     <domain-config cleartextTrafficPermitted="true">
       <domain includeSubdomains="true">10.0.2.2</domain>
       <domain includeSubdomains="true">localhost</domain>
     </domain-config>
   </network-security-config>
   ```

## Offline-First Architecture Issues

### SQLite Database Errors

**Problem**: Database operations failing
```bash
Error: no such table: panen
```

**Solution**:
1. Check database initialization:
   ```javascript
   // Verify database schema creation
   await db.execAsync('PRAGMA table_info(panen);');
   ```

2. Reset database:
   ```bash
   adb shell run-as com.agrinova.mobile.dev
   rm databases/agrinova.db
   ```

3. Check migration scripts in `src/services/storage/`

### Sync Service Issues

**Problem**: Data not syncing properly

**Solution**:
1. Check network connectivity:
   ```javascript
   // Test network status
   import NetInfo from '@react-native-community/netinfo';
   NetInfo.fetch().then(state => {
     console.log('Network state:', state);
   });
   ```

2. Clear sync queue:
   ```bash
   # App settings > Clear sync queue
   # Or programmatically reset
   ```

3. Check server API endpoints are accessible

### Storage Permissions

**Problem**: Cannot write to local storage

**Solution**:
1. Check storage permissions are granted
2. Use app-specific storage:
   ```javascript
   // Use expo-file-system for file operations
   import * as FileSystem from 'expo-file-system';
   const documentDirectory = FileSystem.documentDirectory;
   ```

## Performance Problems

### Slow App Launch

**Problem**: App takes too long to launch

**Solution**:
1. Optimize bundle size:
   ```bash
   npm run build:android:prod
   # Check bundle size in builds/
   ```

2. Enable Hermes engine (already configured)
3. Reduce initial bundle size:
   ```javascript
   // Use dynamic imports
   const LazyComponent = React.lazy(() => import('./Component'));
   ```

### High Memory Usage

**Problem**: App uses too much memory

**Solution**:
1. Profile memory usage:
   ```bash
   adb shell dumpsys meminfo com.agrinova.mobile.dev
   ```

2. Common optimizations:
   - Optimize image sizes
   - Use FlatList for large lists
   - Clean up event listeners
   - Use React.memo for expensive components

### Poor Scroll Performance

**Problem**: List scrolling is laggy

**Solution**:
1. Use FlatList with optimizations:
   ```javascript
   <FlatList
     data={data}
     getItemLayout={getItemLayout}
     removeClippedSubviews
     maxToRenderPerBatch={10}
     windowSize={10}
   />
   ```

2. Enable native driver for animations
3. Reduce overdraw in views

## OTA Update Issues

### Update Publishing Failures

**Problem**: Cannot publish OTA update
```bash
Error: Not authorized to publish to this project
```

**Solution**:
1. Check EAS authentication:
   ```bash
   eas whoami
   eas login
   ```

2. Verify project ownership in Expo dashboard
3. Check build configuration in eas.json

### Update Not Downloading

**Problem**: Users not receiving updates

**Solution**:
1. Check update configuration:
   ```javascript
   // App should check for updates on launch
   import * as Updates from 'expo-updates';
   await Updates.checkForUpdateAsync();
   ```

2. Verify network connectivity
3. Check update channel configuration

### Rollback Issues

**Problem**: Cannot rollback to previous version

**Solution**:
1. Use EAS CLI to rollback:
   ```bash
   npm run ota:rollback production
   ```

2. Or publish previous version as new update

## Security and Signing Issues

### Android Keystore Problems

**Problem**: Cannot sign Android build
```bash
Error: Keystore file not found
```

**Solution**:
1. Generate new keystore:
   ```bash
   keytool -genkeypair -v -storetype PKCS12 -keystore agrinova-upload-key.keystore -alias agrinova-upload -keyalg RSA -keysize 2048 -validity 10000
   ```

2. Configure signing in android/gradle.properties:
   ```properties
   AGRINOVA_UPLOAD_STORE_FILE=agrinova-upload-key.keystore
   AGRINOVA_UPLOAD_KEY_ALIAS=agrinova-upload
   AGRINOVA_UPLOAD_STORE_PASSWORD=***
   AGRINOVA_UPLOAD_KEY_PASSWORD=***
   ```

### iOS Code Signing

**Problem**: iOS build fails due to signing issues

**Solution**:
1. Check Apple Developer account
2. Update provisioning profiles
3. Configure in eas.json:
   ```json
   {
     "build": {
       "production": {
         "ios": {
           "distribution": "store",
           "autoIncrement": true
         }
       }
     }
   }
   ```

## Platform-Specific Issues

### Android-Specific

**Multi-APK Issues**:
```bash
Error: Multiple APKs with same version code
```

**Solution**: Configure version codes in android/app/build.gradle

**ProGuard Issues**:
```bash
Error: Missing classes after obfuscation
```

**Solution**: Update proguard-rules.pro with keep rules

### iOS-Specific

**CocoaPods Issues**:
```bash
Error: Pod install failed
```

**Solution**:
```bash
cd ios
pod deintegrate
pod clean
pod install --repo-update
```

**App Store Submission Issues**:
- Check Info.plist permissions
- Ensure app follows Apple guidelines
- Test on physical device

## Getting Help

### Log Collection

1. **Device logs**:
   ```bash
   adb logcat > device.log
   ```

2. **Metro logs**:
   ```bash
   npm start 2>&1 | tee metro.log
   ```

3. **Build logs**: Check `logs/` directory after running build scripts

### Debug Mode

1. **Enable debug logging**:
   ```bash
   EXPO_PUBLIC_ENV=development npm run android
   ```

2. **Use validation scripts**:
   ```bash
   npm run validate
   npm run test
   ```

### Contact Support

If issues persist:
1. Check project documentation
2. Run diagnostic scripts: `npm run device:setup`
3. Create issue with:
   - Error message
   - Steps to reproduce
   - Environment details
   - Log files

---

*This troubleshooting guide is regularly updated. For the latest version, check the project documentation.*
