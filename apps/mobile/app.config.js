const IS_DEV = process.env.EXPO_PUBLIC_ENV !== 'production';

export default {
  name: IS_DEV ? "Agrinova Mobile Dev" : "Agrinova Mobile",
  slug: "agrinova-mobile",
  version: "1.0.0",
  orientation: "portrait",
  icon: "./assets/icon.png",
  userInterfaceStyle: "light",
  splash: {
    image: "./assets/splash.png",
    resizeMode: "contain",
    backgroundColor: "#ffffff"
  },
  assetBundlePatterns: [
    "**/*"
  ],
  ios: {
    supportsTablet: true,
    bundleIdentifier: IS_DEV ? "com.agrinova.mobile.dev" : "com.agrinova.mobile"
  },
  android: {
    adaptiveIcon: {
      foregroundImage: "./assets/adaptive-icon.png",
      backgroundColor: "#ffffff"
    },
    package: IS_DEV ? "com.agrinova.mobile.dev" : "com.agrinova.mobile",
    permissions: [
      "CAMERA",
      "ACCESS_NETWORK_STATE",
      "WRITE_EXTERNAL_STORAGE"
    ]
  },
  web: {
    favicon: "./assets/favicon.png"
  },
  plugins: [
    [
      "expo-barcode-scanner",
      {
        cameraPermission: "Allow $(PRODUCT_NAME) to access camera for QR code scanning."
      }
    ]
  ]
};