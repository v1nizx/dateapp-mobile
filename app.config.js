// app.config.js — configuração para Expo SDK 54 & EAS Update

/** @type {import('@expo/config').ExpoConfig} */
module.exports = {
  expo: {
    name: 'Date App',
    slug: 'date-app-mobile',
    scheme: 'dateapp',
    version: '1.0.0',
    orientation: 'portrait',
    icon: './assets/icon-512x512.png',
    userInterfaceStyle: 'light',
    splash: {
      image: './assets/icon-512x512.png',
      resizeMode: 'contain',
      backgroundColor: '#FFE4EE',
    },
    ios: {
      supportsTablet: true,
      bundleIdentifier: 'br.com.dateapp.mobile',
      // googleServicesFile: './GoogleService-Info.plist', // habilitar quando tiver iOS
    },
    android: {
      package: 'br.com.dateapp.mobile',
      versionCode: 2,
      permissions: [
        'ACCESS_COARSE_LOCATION',
        'ACCESS_FINE_LOCATION',
      ],
      adaptiveIcon: {
        foregroundImage: './assets/icon-512x512.png',
        backgroundColor: '#FFE4EE',
      },
      // Necessário para Google Sign-In nativo no Android
      googleServicesFile: './google-services.json',
    },
    web: {
      favicon: './assets/icon-512x512.png',
    },
    runtimeVersion: {
      policy: 'appVersion',
    },
    updates: {
      url: 'https://u.expo.dev/bcf1a441-e6e9-4a60-8aa6-9c4e655269aa',
    },
    extra: {
      eas: {
        projectId: 'bcf1a441-e6e9-4a60-8aa6-9c4e655269aa',
      },
    },
    plugins: [
      'expo-font',
      // expo-web-browser não é mais necessário para login Google nativo
      // mas mantido caso use linking em outros fluxos
      'expo-web-browser',
      '@react-native-google-signin/google-signin',
      [
        'expo-build-properties',
        {
          android: {
            kotlinVersion: '2.1.21',
            compileSdkVersion: 35,
            targetSdkVersion: 35,
          },
          ios: {
            deploymentTarget: '15.1',
          },
        },
      ],
      [
        'expo-location',
        {
          locationWhenInUsePermission:
            'O DateApp precisa da sua localização para encontrar lugares românticos próximos a você.',
        },
      ],
      // react-native-google-mobile-ads removido temporariamente — incompatível com Kotlin 2.0.21 do SDK 54 (play-services-ads 25.4.0 Kotlin 2.3)
      // Reativar após Expo suportar Kotlin 2.3 ou com downgrade pinado
    ],
  },
};
