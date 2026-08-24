// import type { CapacitorConfig } from '@capacitor/cli';

// const config: CapacitorConfig = {
//   appId: 'com.example.app',
//   appName: 'image_editor',
//   webDir: 'build',
//   server: {
//     androidScheme: 'http',
//     cleartext: true
//   },
//   plugins: {
//     Camera: {
//       presentationStyle: 'fullscreen', // ✅ Important for gallery to work on Android
//       photoAlbumSave: false           // ✅ Avoids needing write permissions
//     },
//     Cordova: {
//       preferences: {}
//     },
//     Filesystem: {
//       requestPermissions: true
//     }
//   }
// };

// export default config;



import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.asterix.kumuduimage',
  appName: 'Jewel Pic',
  webDir: 'build',
  server: {
    androidScheme: 'http',
    cleartext: true
  },
  plugins: {
    Camera: {
      presentationStyle: 'fullscreen', // ✅ Important for gallery to work on Android
      photoAlbumSave: false            // ✅ Avoids needing write permissions
    },
    Cordova: {
      preferences: {}
    },
    Filesystem: {
      requestPermissions: true,
      // ✅ Enable multiple directory access
      androidExtraDirectories: ['external', 'external_sd', 'documents']
    },
    Share: {
      // ✅ Enable file sharing
      android: {
        shareFileProvider: true
      }
    },
    // StatusBar: {
    //   style: 'default',
    //   backgroundColor: '#ffffff',
    //   overlay: false
    // },
    // Keyboard: {
    //   resize: 'body',
    //   resizeOnFullScreen: true
    // }
     "BluetoothSerial": {
      "enabled": true
    },
    SplashScreen: {
    launchShowDuration: 1000,
    launchAutoHide: true,
    backgroundColor: "#ffffff",
    androidSplashResourceName: "splash",
  }
  },
  android: {
    allowMixedContent: true,
    captureInput: true
  },
  

};

export default config;
